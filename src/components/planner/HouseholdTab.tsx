import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { availabilityQuery, profileQuery } from "./data";

const ROOMS = ["Kitchen", "Living room", "Bathroom", "Bedroom", "Kids' room", "Office", "Laundry", "Hallway", "Balcony", "Garden", "Garage"];
const PETS = ["Dog", "Cat", "Fish", "Bird", "Rabbit", "Other"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const STATUS = { home: "At home", work: "At work/school", away: "Away" } as const;

const asStrings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export function HouseholdTab() {
  const qc = useQueryClient();
  const profile = useQuery(profileQuery);
  const avail = useQuery(availabilityQuery);
  const [p, setP] = useState({ home_type: "apartment", rooms: [] as string[], people_count: 1, kids: "", pets: [] as string[], notes: "" });

  useEffect(() => {
    const d = profile.data;
    if (d) setP({ home_type: d.home_type, rooms: asStrings(d.rooms), people_count: d.people_count, kids: asStrings(d.kids).join(", "), pets: asStrings(d.pets), notes: d.notes ?? "" });
  }, [profile.data]);

  const save = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("household_profiles").upsert({
        user_id: u.user!.id,
        home_type: p.home_type,
        rooms: p.rooms,
        people_count: p.people_count,
        kids: p.kids.split(",").map((s) => s.trim()).filter(Boolean),
        pets: p.pets,
        notes: p.notes || null,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["profile"] }); toast.success("Household saved"); },
    onError: (e) => toast.error(e.message),
  });

  const [slot, setSlot] = useState({ weekday: 1, start: "08:00", end: "17:00", status: "work" });
  const addSlot = useMutation({
    mutationFn: async (days: number[]) => {
      const { data: u } = await supabase.auth.getUser();
      if (slot.end <= slot.start) throw new Error("End time must be after start time");
      const { error } = await supabase.from("availability").insert(days.map((weekday) => ({ weekday, start_time: slot.start, end_time: slot.end, status: slot.status, user_id: u.user!.id })));
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["availability"] }),
    onError: (e) => toast.error(e.message),
  });
  const delSlot = useMutation({
    mutationFn: async (id: string) => { await supabase.from("availability").delete().eq("id", id); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["availability"] }),
  });

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const chip = (on: boolean) => `h-10 rounded-full border px-4 text-sm ${on ? "border-primary bg-primary text-primary-foreground" : "bg-background"}`;
  const sel = "h-10 rounded-md border bg-background px-3 text-sm";

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Your home</h2>
        <div className="flex gap-2">
          {["apartment", "house"].map((t) => (
            <button key={t} className={chip(p.home_type === t)} onClick={() => setP({ ...p, home_type: t })}>{t === "apartment" ? "Apartment" : "House"}</button>
          ))}
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Rooms</p>
          <div className="flex flex-wrap gap-2">
            {ROOMS.map((r) => <button key={r} className={chip(p.rooms.includes(r))} onClick={() => setP({ ...p, rooms: toggle(p.rooms, r) })}>{r}</button>)}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="people">People living here</Label>
            <Input id="people" type="number" min={1} value={p.people_count} onChange={(e) => setP({ ...p, people_count: Math.max(1, Number(e.target.value)) })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="kids">Kids' ages (comma separated)</Label>
            <Input id="kids" value={p.kids} onChange={(e) => setP({ ...p, kids: e.target.value })} placeholder="e.g. 6, 10" />
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Pets</p>
          <div className="flex flex-wrap gap-2">
            {PETS.map((r) => <button key={r} className={chip(p.pets.includes(r))} onClick={() => setP({ ...p, pets: toggle(p.pets, r) })}>{r}</button>)}
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="notes">Anything else? (optional)</Label>
          <Textarea id="notes" value={p.notes} onChange={(e) => setP({ ...p, notes: e.target.value })} placeholder="e.g. We have a dishwasher, no car" />
        </div>
        <Button className="h-11" onClick={() => save.mutate()} disabled={save.isPending}>Save household</Button>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Weekly schedule</h2>
        <p className="text-sm text-muted-foreground">Add times you're at work, school or away. Any time not listed counts as at home — that's when the AI suggests chores.</p>
        <div className="flex flex-wrap items-end gap-2 rounded-xl border p-4">
          <select aria-label="Day" className={sel} value={slot.weekday} onChange={(e) => setSlot({ ...slot, weekday: Number(e.target.value) })}>
            {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
          </select>
          <Input aria-label="From" type="time" className="w-32" value={slot.start} onChange={(e) => setSlot({ ...slot, start: e.target.value })} />
          <Input aria-label="To" type="time" className="w-32" value={slot.end} onChange={(e) => setSlot({ ...slot, end: e.target.value })} />
          <select aria-label="Status" className={sel} value={slot.status} onChange={(e) => setSlot({ ...slot, status: e.target.value })}>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <Button onClick={() => addSlot.mutate([slot.weekday])}><Plus /> Add</Button>
          <Button variant="outline" onClick={() => addSlot.mutate([1, 2, 3, 4, 5])}>Add for Mon–Fri</Button>
        </div>
        <ul className="space-y-1">
          {avail.data?.length === 0 && <li className="text-sm text-muted-foreground">No times added — you count as at home all week.</li>}
          {avail.data?.map((a) => (
            <li key={a.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
              <span>{DAYS[a.weekday]} · {a.start_time.slice(0, 5)}–{a.end_time.slice(0, 5)} · {STATUS[a.status as keyof typeof STATUS] ?? a.status}</span>
              <Button variant="ghost" size="icon" aria-label="Remove time" onClick={() => delSlot.mutate(a.id)}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
