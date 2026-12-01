import { useLanguage } from "@/lib/language";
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
import { addRoom, roomDetailsFor, roomDisplayName, roomResultSchema, STANDARD_ROOMS } from "@/lib/rooms";
import { useAsk } from "./useAsk";
import { householdCounts, validHouseholdCounts } from "@/lib/household";

const ROOMS = STANDARD_ROOMS;
const PETS = ["Dog", "Cat", "Fish", "Bird", "Rabbit", "Other"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const STATUS = { home: "At home", work: "At work/school", away: "Away" } as const;

const asStrings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export function HouseholdTab() {
  const { t, language } = useLanguage();
  const qc = useQueryClient();
  const profile = useQuery(profileQuery);
  const avail = useQuery(availabilityQuery);
  const [p, setP] = useState({ home_type: "apartment", rooms: [] as string[], adult_count: 1, child_count: 0, kids: "", pets: [] as string[], notes: "" });
  const [roomName, setRoomName] = useState("");
  const roomOptions = [...new Set([...ROOMS, ...p.rooms])];
  const roomAI = useAsk<unknown>("rooms");
  const savedDetails = roomDetailsFor(p.rooms, profile.data?.room_details);
  const missingRooms = p.rooms.filter((name) => !ROOMS.includes(name) && !savedDetails[name]);
  const analysis = useQuery({
    queryKey: ["room-analysis", profile.data?.user_id, missingRooms],
    enabled: Boolean(profile.data) && missingRooms.length > 0,
    retry: false,
    staleTime: Infinity,
    queryFn: async () => {
      const result = roomResultSchema.parse(await roomAI.mutateAsync({ room_names: missingRooms }));
      const details = { ...savedDetails };
      for (const name of missingRooms) {
        const room = result.rooms.find((item) => item.original === name);
        if (!room) throw new Error("The assistant couldn't answer right now. Please try again.");
        details[name] = room;
      }
      if (profile.data) {
        const { error } = await supabase.from("household_profiles").update({ room_details: details }).eq("user_id", profile.data.user_id);
        if (error) throw error;
      }
      return details;
    },
  });
  const details = { ...savedDetails, ...analysis.data };

  useEffect(() => {
    const d = profile.data;
    if (d) setP({ home_type: d.home_type, rooms: asStrings(d.rooms), ...householdCounts(d), kids: asStrings(d.kids).join(", "), pets: asStrings(d.pets), notes: d.notes ?? "" });
  }, [profile.data]);

  const save = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sign in to save your household");
      if (!validHouseholdCounts(p.adult_count, p.child_count)) throw new Error(t("Choose whole numbers with at least one person"));
      const { error } = await supabase.from("household_profiles").upsert({
        user_id: profile.data?.user_id ?? u.user.id,
        home_type: p.home_type,
        rooms: p.rooms,
        room_details: details,
        adult_count: p.adult_count,
        child_count: p.child_count,
        people_count: p.adult_count + p.child_count,
        kids: p.kids.split(",").map((s) => s.trim()).filter(Boolean),
        pets: p.pets,
        notes: p.notes || null,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["profile"] }); toast.success(t("Household saved")); },
    onError: (e) => toast.error(e.message),
  });

  const [slot, setSlot] = useState({ weekday: 1, start: "08:00", end: "17:00", status: "work" });
  const addSlot = useMutation({
    mutationFn: async (days: number[]) => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sign in to save your schedule");
      if (slot.end <= slot.start) throw new Error("End time must be after start time");
      const userId = profile.data?.user_id ?? u.user.id;
      const { error } = await supabase.from("availability").insert(days.map((weekday) => ({ weekday, start_time: slot.start, end_time: slot.end, status: slot.status, user_id: userId })));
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
        <h2 className="text-lg font-semibold">{t("Your home")}</h2>
        <div className="flex gap-2">
          {["apartment", "house"].map((homeType) => (
            <button key={homeType} className={chip(p.home_type === homeType)} onClick={() => setP({ ...p, home_type: homeType })}>{t(homeType === "apartment" ? "Apartment" : "House")}</button>
          ))}
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("Rooms")}</p>
          <div className="flex flex-wrap gap-2">
            {roomOptions.map((r) => <Button key={r} variant="outline" aria-pressed={p.rooms.includes(r)} title={details[r]?.kind} className={`${chip(p.rooms.includes(r))} h-auto min-h-10 max-w-full whitespace-normal break-words`} onClick={() => setP({ ...p, rooms: toggle(p.rooms, r) })}>{details[r] ? roomDisplayName(r, details, language) : t(r)}</Button>)}
          </div>
          <form className="flex max-w-md items-end gap-2" onSubmit={(e) => {
            e.preventDefault();
            setP({ ...p, rooms: addRoom(p.rooms, roomName) });
            setRoomName("");
          }}>
            <div className="min-w-0 flex-1 space-y-1">
              <Label htmlFor="room-name">{t("New room")}</Label>
              <Input id="room-name" value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder={t("e.g. Dining room")} maxLength={80} />
            </div>
            <Button type="submit" className="h-10" disabled={!roomName.trim()}><Plus />{t("Add room")}</Button>
          </form>
          {analysis.isFetching && <p className="text-sm text-muted-foreground">{t("Translating rooms…")}</p>}
          {analysis.isError && <Button variant="outline" onClick={() => analysis.refetch()}>{t("Retry room translation")}</Button>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="adults">{t("Adults")}</Label>
            <Input id="adults" type="number" min={0} step={1} value={p.adult_count} onChange={(e) => setP({ ...p, adult_count: Number(e.target.value) })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="children">{t("Children")}</Label>
            <Input id="children" type="number" min={0} step={1} value={p.child_count} onChange={(e) => setP({ ...p, child_count: Number(e.target.value) })} />
          </div>
        </div>
        {p.child_count > 0 && <div className="space-y-1">
          <Label htmlFor="kids">{t("Kids' ages (optional, comma separated)")}</Label>
          <Input id="kids" value={p.kids} onChange={(e) => setP({ ...p, kids: e.target.value })} placeholder="e.g. 6, 10" />
        </div>}
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("Pets")}</p>
          <div className="flex flex-wrap gap-2">
            {PETS.map((r) => <Button key={r} variant="outline" className={chip(p.pets.includes(r))} onClick={() => setP({ ...p, pets: toggle(p.pets, r) })}>{t(r)}</Button>)}
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="notes">{t("Anything else? (optional)")}</Label>
          <Textarea id="notes" value={p.notes} onChange={(e) => setP({ ...p, notes: e.target.value })} placeholder={t("e.g. We have a dishwasher, no car")} />
        </div>
        <Button className="h-11" onClick={() => save.mutate()} disabled={save.isPending || analysis.isFetching}>{t("Save household")}</Button>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">{t("Weekly schedule")}</h2>
        <p className="text-sm text-muted-foreground">{t("Add times you're at work, school or away. Any time not listed counts as at home — that's when the AI suggests chores.")}</p>
        <div className="flex flex-wrap items-end gap-2 rounded-xl border p-4">
          <select aria-label={t("Day")} className={sel} value={slot.weekday} onChange={(e) => setSlot({ ...slot, weekday: Number(e.target.value) })}>
            {DAYS.map((d, i) => <option key={d} value={i}>{t(d)}</option>)}
          </select>
          <Input aria-label={t("From")} type="time" className="w-32" value={slot.start} onChange={(e) => setSlot({ ...slot, start: e.target.value })} />
          <Input aria-label={t("To")} type="time" className="w-32" value={slot.end} onChange={(e) => setSlot({ ...slot, end: e.target.value })} />
          <select aria-label={t("Status")} className={sel} value={slot.status} onChange={(e) => setSlot({ ...slot, status: e.target.value })}>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
          </select>
          <Button onClick={() => addSlot.mutate([slot.weekday])}><Plus />{t("Add")}</Button>
          <Button variant="outline" onClick={() => addSlot.mutate([1, 2, 3, 4, 5])}>{t("Add for Mon–Fri")}</Button>
        </div>
        <ul className="space-y-1">
          {avail.data?.length === 0 && <li className="text-sm text-muted-foreground">{t("No times added — you count as at home all week.")}</li>}
          {avail.data?.map((a) => (
            <li key={a.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
              <span>{t(DAYS[a.weekday] ?? "")} · {a.start_time.slice(0, 5)}–{a.end_time.slice(0, 5)} · {t(STATUS[a.status as keyof typeof STATUS] ?? a.status)}</span>
              <Button variant="ghost" size="icon" aria-label={t("Remove time")} onClick={() => delSlot.mutate(a.id)}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
