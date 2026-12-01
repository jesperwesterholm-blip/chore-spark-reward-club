import { useState } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Plus, Sparkles, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { availabilityQuery, choresQuery, profileQuery, type Chore } from "./data";
import { frequencyLabel, isOverdue, statusAt } from "@/lib/schedule";
import { householdContext } from "./context";
import { useAsk } from "./useAsk";
import { HomePreview } from "./AssistantTab";

type Starter = { chores: { name: string; minutes: number; frequency_days: number; points: number; reason: string }[] };

function ago(iso: string | null) {
  if (!iso) return "Never done";
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return d === 0 ? "Done today" : d === 1 ? "Done yesterday" : `Done ${d} days ago`;
}

export function ChoresTab() {
  const qc = useQueryClient();
  const chores = useQuery(choresQuery);
  const profile = useQuery(profileQuery);
  const avail = useQuery(availabilityQuery);
  const now = new Date();
  const away = avail.data ? statusAt(avail.data, now) !== "home" : false;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["chores"] });
    qc.invalidateQueries({ queryKey: ["balance"] });
    qc.invalidateQueries({ queryKey: ["history"] });
  };

  const complete = useMutation({
    mutationFn: async (c: Chore) => {
      const { error } = await supabase.rpc("complete_chore", { _chore_id: c.id });
      if (error) throw error;
      return c;
    },
    onSuccess: (c) => {
      toast.success(`+${c.points} points for "${c.name}"`);
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("chores").update({ archived: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  const [form, setForm] = useState({ name: "", points: "10", minutes: "10", freq: "7" });
  const [showForm, setShowForm] = useState(false);
  const add = useMutation({
    mutationFn: async (rows: { name: string; points: number; minutes: number; frequency_days: number | null }[]) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("chores").insert(rows.map((r) => ({ ...r, user_id: u.user!.id })));
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      toast.success("Chore saved");
    },
    onError: (e) => toast.error(e.message),
  });

  const starter = useAsk<Starter>("starter");
  const [picked, setPicked] = useState<Set<number>>(new Set());

  const list = chores.data ?? [];
  const sorted = [...list].sort((a, b) => Number(isOverdue(b, now)) - Number(isOverdue(a, now)));

  return (
    <div className="space-y-5">
      {away && <HomePreview />}

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setShowForm(!showForm)} className="h-11">
          <Plus /> Add chore
        </Button>
        <Button
          variant="outline"
          className="h-11"
          disabled={starter.isPending}
          onClick={() => {
            setPicked(new Set());
            starter.mutate(householdContext(profile.data, avail.data ?? [], list));
          }}
        >
          <Sparkles /> {starter.isPending ? "Thinking…" : "Suggest chores for my home"}
        </Button>
      </div>

      {showForm && (
        <form
          className="grid gap-3 rounded-xl border p-4 sm:grid-cols-5"
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate([{ name: form.name, points: Number(form.points), minutes: Number(form.minutes), frequency_days: Number(form.freq) || null }]);
            setForm({ ...form, name: "" });
          }}
        >
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="cname">Chore</Label>
            <Input id="cname" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Water the plants" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cpoints">Points</Label>
            <Input id="cpoints" type="number" min={1} value={form.points} onChange={(e) => setForm({ ...form, points: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cmin">Minutes</Label>
            <Input id="cmin" type="number" min={1} value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cfreq">Every … days</Label>
            <Input id="cfreq" type="number" min={0} value={form.freq} onChange={(e) => setForm({ ...form, freq: e.target.value })} />
          </div>
          <Button type="submit" className="sm:col-span-5">Save chore</Button>
        </form>
      )}

      {starter.data && (
        <div className="space-y-3 rounded-xl border border-primary/40 bg-accent/50 p-4">
          <p className="font-medium">Suggested for your home — pick the ones to keep:</p>
          {starter.data.chores.map((c, i) => (
            <label key={i} className="flex items-start gap-3 rounded-lg bg-background p-3">
              <Checkbox
                checked={picked.has(i)}
                onCheckedChange={(v) => {
                  const n = new Set(picked);
                  if (v) n.add(i); else n.delete(i);
                  setPicked(n);
                }}
              />
              <div className="min-w-0">
                <div className="font-medium">{c.name}</div>
                <div className="text-sm text-muted-foreground">
                  {frequencyLabel(c.frequency_days)} · {c.minutes} min · {c.points} pts — {c.reason}
                </div>
              </div>
            </label>
          ))}
          <div className="flex gap-2">
            <Button
              disabled={picked.size === 0}
              onClick={() => {
                add.mutate(
                  [...picked].flatMap((i) => {
                    const c = starter.data.chores[i];
                    return c ? [{ name: c.name, points: c.points, minutes: c.minutes, frequency_days: c.frequency_days }] : [];
                  }),
                );
                starter.reset();
              }}
            >
              Add {picked.size} chores
            </Button>
            <Button variant="ghost" onClick={() => starter.reset()}>Dismiss</Button>
          </div>
        </div>
      )}

      <ul className="space-y-2">
        {chores.isLoading && <li className="text-muted-foreground">Loading chores…</li>}
        {!chores.isLoading && list.length === 0 && <li className="text-muted-foreground">No chores yet — add one above.</li>}
        {sorted.map((c) => (
          <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3 sm:p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{c.name}</span>
                {isOverdue(c, now) && <Badge variant="secondary" className="bg-warning text-warning-foreground">Time to do this</Badge>}
                {c.one_off && <Badge variant="outline">One-off{c.due_date ? ` · ${c.due_date}` : ""}</Badge>}
              </div>
              <div className="text-sm text-muted-foreground">
                ⭐ {c.points} pts · {c.minutes} min · {c.one_off ? "Once" : frequencyLabel(c.frequency_days)} · {ago(c.last_completed_at)}
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              <Button className="h-10" onClick={() => complete.mutate(c)} disabled={complete.isPending}>
                <Check /> Done
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Remove ${c.name}`} onClick={() => remove.mutate(c.id)}>
                <Trash2 />
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
