import { useLanguage } from "@/lib/language";
import { useState } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Plus, Sparkles, Trash2, Undo2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { availabilityQuery, choresQuery, profileQuery, rewardsQuery, assignmentsQuery, completionNamesQuery, useFamily, type Chore } from "./data";
import { validPrice, type PriceResult } from "@/lib/pricing";
import { frequencyLabel, isCompleted, isOverdue, showRecentlyCompleted } from "@/lib/schedule";
import { currentStatus, usePlannerClock } from "@/lib/presence";
import { supportsProgramCycle, validCycle } from "@/lib/reminders";
import { TaskCollaboration } from "./TaskCollaboration";
import { ChoreTimer } from "./ChoreTimer";
import { householdContext } from "./context";
import { useAsk } from "./useAsk";
import { HomePreview } from "./AssistantTab";
import { CHORE_CATEGORIES, choreCategory, choreRoom, sortChores, type ChoreSort } from "@/lib/chore-sorting";
import { roomDetailsFor, roomDisplayName } from "@/lib/rooms";
import { useChoreLabels } from "./useChoreLabels";

type Starter = { chores: { name: string; minutes: number; frequency_days: number; points: number; reason: string }[] };

function ago(iso: string | null) {
  if (!iso) return "Never done";
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return d === 0 ? "Done today" : d === 1 ? "Done yesterday" : `Done ${d} days ago`;
}

export function ChoresTab() {
  const { t, language } = useLanguage();
  const qc = useQueryClient();
  const family = useFamily();
  const assignments = useQuery(assignmentsQuery);
  const completionNames = useQuery(completionNamesQuery);
  const chores = useQuery(choresQuery);
  const profile = useQuery(profileQuery);
  const avail = useQuery(availabilityQuery);
  const rewards = useQuery(rewardsQuery);
  const pricing = useAsk<PriceResult>("price");
  const [autoPoints, setAutoPoints] = useState(true);
  const now = usePlannerClock();
  const [view, setView] = useState<"todo" | "completed" | "pending">("todo");
  const away = currentStatus(profile.data, avail.data ?? [], now) !== "home";
  const [sort, setSort] = useState<ChoreSort>("priority");
  const [roomFilter, setRoomFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [maxMinutes, setMaxMinutes] = useState("");
  const [search, setSearch] = useState("");

  const refresh = () => Promise.all(["chores", "balance", "history", "reminders", "completion-names", "assignments"].map((key) => qc.invalidateQueries({ queryKey: [key] })));

  const complete = useMutation({
    mutationFn: async (c: Chore) => {
      const { error } = await supabase.rpc("complete_chore", { _chore_id: c.id });
      if (error) throw error;
      return c;
    },
    onSuccess: async (c) => {
      await refresh();
      toast.success(t("+{points} points for \"{name}\"", { points: c.points, name: labels.label(c.name) }), { action: { label: t("Undo"), onClick: () => {
        const saved = qc.getQueryData(choresQuery.queryKey)?.find((item) => item.id === c.id);
        if (saved) undo.mutate(saved);
      } } });
    },
    onError: (e) => toast.error(e.message),
  });

  const undo = useMutation({
    mutationFn: async (c: Chore) => {
      if (!c.last_completed_at) throw new Error("This chore is not completed");
      const { error } = await supabase.rpc("undo_chore", { _chore_id: c.id, _completed_at: c.last_completed_at });
      if (error) throw error;
    },
    onSuccess: async () => { await refresh(); toast.success(t("Completion undone — points returned")); },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("chores").update({ archived: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  const [form, setForm] = useState({ name: "", points: "10", minutes: "10", freq: "7", timed: false, cycle: "60", followUp: "" });
  const [showForm, setShowForm] = useState(false);
  const add = useMutation({
    mutationFn: async ({ rows, automatic = false }: { rows: { name: string; points: number; minutes: number; frequency_days: number | null; cycle_minutes?: number; follow_up?: string }[]; automatic?: boolean }) => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sign in to add a chore");
      const userId = profile.data?.user_id ?? u.user.id;
      const priced = [];
      for (const row of rows) {
        const result = automatic ? await pricing.mutateAsync({ ...householdContext(profile.data, avail.data ?? [], chores.data ?? []), rewards: rewards.data ?? [], kind: "chore", new_item: row }) : null;
        priced.push({ ...row, points: result ? validPrice(result) : row.points, user_id: userId });
      }
      const { error } = await supabase.from("chores").insert(priced);
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      toast.success(t("Chore saved"));
      setForm((current) => ({ ...current, name: "" }));
    },
    onError: (e) => toast.error(e.message),
  });

  const starter = useAsk<Starter>("starter");
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const labels = useChoreLabels((starter.data?.chores ?? []).flatMap((chore) => [chore.name, chore.reason]));

  const list = (chores.data ?? []).filter((c) => family.canManage || assignments.data?.some((a) => a.chore_id === c.id && a.assigned_to === family.data?.userId));
  const pending = list.filter((c) => assignments.data?.some((a) => a.chore_id === c.id && a.status === "submitted"));
  const todo = list.filter((c) => !isCompleted(c, now) && !pending.includes(c));
  const completed = list.filter((c) => showRecentlyCompleted(c, now)).sort((a, b) => (b.last_completed_at ?? "").localeCompare(a.last_completed_at ?? ""));
  const rooms = Array.isArray(profile.data?.rooms) ? profile.data.rooms.filter((r): r is string => typeof r === "string") : [];
  const roomDetails = roomDetailsFor(rooms, profile.data?.room_details);
  const roomOf = (c: Chore) => choreRoom(c.name, rooms, roomDetails);
  const roomLabel = (room: string) => roomDetails[room] ? roomDisplayName(room, roomDetails, language) : t(room);
  const roomOptions = [...new Set(list.map(roomOf))].sort((a, b) => roomLabel(a).localeCompare(roomLabel(b), language));
  const source = view === "completed" ? completed : view === "pending" ? pending : todo;
  const filtered = source.filter((c) => (!roomFilter || roomOf(c) === roomFilter) && (!categoryFilter || choreCategory(c.name) === categoryFilter) && (!maxMinutes || c.minutes <= Number(maxMinutes)) && [c.name, labels.label(c.name)].some((name) => name.toLocaleLowerCase(language).includes(search.trim().toLocaleLowerCase(language))));
  const sorted = sort === "name" ? [...filtered].sort((a, b) => labels.label(a.name).localeCompare(labels.label(b.name), language)) : sort === "priority" && view === "completed" ? filtered : sortChores(filtered, sort, (c) => roomLabel(roomOf(c)), now);

  return (
    <div className="space-y-5">
      {away && family.canManage && <HomePreview />}

      {family.canManage && <div className="flex flex-wrap gap-2">
        <Button onClick={() => setShowForm(!showForm)} className="h-11">
          <Plus />{t("Add chore")}</Button>
        <Button
          variant="outline"
          className="h-11"
          disabled={starter.isPending}
          onClick={() => {
            setPicked(new Set());
            starter.mutate(householdContext(profile.data, avail.data ?? [], list));
          }}
        >
          <Sparkles /> {starter.isPending ? t("Thinking…") : t("Suggest chores for my home")}
        </Button>
      </div>}

      {family.canManage && showForm && (
        <form
          className="grid gap-3 rounded-xl border p-4 sm:grid-cols-5"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              const timer = form.timed && supportsProgramCycle(form.name) ? validCycle(Number(form.cycle), form.followUp) : {};
              add.mutate({ automatic: autoPoints, rows: [{ name: form.name.trim(), points: Number(form.points), minutes: Number(form.minutes), frequency_days: Number(form.freq) || null, ...timer }] });
            } catch (error) { toast.error(t(error instanceof Error ? error.message : "Choose a duration and follow-up action")); }
          }}
        >
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="cname">{t("Chore")}</Label>
            <Input id="cname" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t("e.g. Water the plants")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cpoints">{t("Points")}</Label>
            <Input id="cpoints" type="number" min={1} value={autoPoints ? "" : form.points} disabled={autoPoints} placeholder={autoPoints ? "AI" : ""} onChange={(e) => setForm({ ...form, points: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cmin">{t("Minutes")}</Label>
            <Input id="cmin" type="number" min={1} value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cfreq">{t("Every … days")}</Label>
            <Input id="cfreq" type="number" min={0} value={form.freq} onChange={(e) => setForm({ ...form, freq: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 sm:col-span-5"><Checkbox checked={autoPoints} onCheckedChange={(value) => setAutoPoints(value === true)} />{t("AI chooses points")}</label>
          {supportsProgramCycle(form.name) && <label className="flex items-center gap-2 sm:col-span-5"><Checkbox checked={form.timed} onCheckedChange={(value) => setForm({ ...form, timed: value === true })} />{t("Follow-up reminder")}</label>}
          {form.timed && supportsProgramCycle(form.name) && <div className="grid gap-3 sm:col-span-5 sm:grid-cols-2"><div className="space-y-1"><Label htmlFor="new-cycle">{t("Cycle duration (minutes)")}</Label><Input id="new-cycle" type="number" min={1} max={10080} required value={form.cycle} onChange={(event) => setForm({ ...form, cycle: event.target.value })} /></div><div className="space-y-1"><Label htmlFor="new-follow">{t("Remind me to")}</Label><Input id="new-follow" required placeholder={t("e.g. Hang the laundry")} value={form.followUp} onChange={(event) => setForm({ ...form, followUp: event.target.value })} /></div></div>}
          <Button type="submit" disabled={add.isPending} className="sm:col-span-5">{add.isPending ? t("Pricing…") : t("Save chore")}</Button>
        </form>
      )}

      {family.canManage && starter.data && (
        <div className="space-y-3 rounded-xl border border-primary/40 bg-accent/50 p-4">
          <p className="font-medium">{t("Suggested for your home — pick the ones to keep:")}</p>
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
                <div className="font-medium">{labels.label(c.name)}</div>
                <div className="text-sm text-muted-foreground">
                  {(c.frequency_days && ![1, 7, 14, 30].includes(c.frequency_days) ? t("Every {days} days", { days: c.frequency_days }) : t(frequencyLabel(c.frequency_days)))} · {c.minutes} {t("min")} · {c.points} {t("pts")} — {labels.label(c.reason)}
                </div>
              </div>
            </label>
          ))}
          <div className="flex gap-2">
            <Button
              disabled={picked.size === 0}
              onClick={() => {
                add.mutate({ rows:
                  [...picked].flatMap((i) => {
                    const c = starter.data?.chores[i];
                    return c ? [{ name: c.name, points: c.points, minutes: c.minutes, frequency_days: c.frequency_days }] : [];
                  }),
                });
                starter.reset();
              }}
            >
              {t("Add {count} chores", { count: picked.size })}
            </Button>
            <Button variant="ghost" onClick={() => starter.reset()}>{t("Dismiss")}</Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b pb-3" aria-label="Chore lists">
        <Button variant={view === "todo" ? "default" : "outline"} aria-pressed={view === "todo"} onClick={() => setView("todo")}>{t("To do ({count})", { count: todo.length })}</Button>
        <Button variant={view === "pending" ? "default" : "outline"} aria-pressed={view === "pending"} onClick={() => setView("pending")}>{t("Awaiting approval ({count})", { count: pending.length })}</Button>
        <Button variant={view === "completed" ? "default" : "outline"} aria-pressed={view === "completed"} onClick={() => setView("completed")}><Check /> {t("Completed ({count})", { count: completed.length })}</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="chore-search">{t("Search chores")}</Label><Input id="chore-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="space-y-1"><Label htmlFor="chore-sort">{t("Sort by")}</Label><select id="chore-sort" className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm" value={sort} onChange={(e) => setSort(e.target.value as ChoreSort)}>{([ ["priority", "Priority"], ["room", "Room"], ["category", "Task type"], ["time-asc", "Shortest time first"], ["time-desc", "Longest time first"], ["name", "Name"], ["points", "Most points first"] ]).map(([value, label]) => <option key={value} value={value}>{t(label ?? "")}</option>)}</select></div>
        <div className="space-y-1"><Label htmlFor="room-filter">{t("Room")}</Label><select id="room-filter" className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm" value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)}><option value="">{t("All rooms")}</option>{roomOptions.map((room) => <option key={room} value={room}>{roomLabel(room)}</option>)}</select></div>
        <div className="space-y-1"><Label htmlFor="category-filter">{t("Task type")}</Label><select id="category-filter" className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}><option value="">{t("All task types")}</option>{CHORE_CATEGORIES.map((category) => <option key={category} value={category}>{t(category)}</option>)}</select></div>
        <div className="space-y-1"><Label htmlFor="time-filter">{t("Time available")}</Label><select id="time-filter" className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm" value={maxMinutes} onChange={(e) => setMaxMinutes(e.target.value)}><option value="">{t("Any duration")}</option>{[5, 10, 20, 30, 45, 60].map((min) => <option key={min} value={min}>{t("Up to {minutes} min", { minutes: min })}</option>)}</select></div>
        {(search || roomFilter || categoryFilter || maxMinutes) && <Button variant="ghost" className="justify-self-start" onClick={() => { setSearch(""); setRoomFilter(""); setCategoryFilter(""); setMaxMinutes(""); }}>{t("Clear filters")}</Button>}
      </div>
      <ul className="space-y-2">
        {labels.isTranslating && <li role="status" className="text-sm text-muted-foreground">{t("Translating chore names…")}</li>}
        {labels.error && <li role="alert" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{t("Chore names could not be translated. Original names are shown.")}<Button variant="outline" size="sm" onClick={labels.retry}>{t("Retry")}</Button></li>}
        {chores.isLoading && <li className="text-muted-foreground">{t("Loading chores…")}</li>}
        {!chores.isLoading && sorted.length === 0 && <li className="text-muted-foreground">{source.length ? t("No chores match your filters.") : view === "pending" ? t("No tasks awaiting approval.") : view === "completed" ? t("No completed chores yet.") : list.length ? t("All caught up!") : family.canManage ? t("No chores yet — add one above.") : t("No assigned tasks yet.")}</li>}
        {sorted.map((c) => {
          const completion = completionNames.data?.find((entry) => entry.chore_id === c.id && entry.completed_at === c.last_completed_at);
          const assigned = assignments.data?.some((a) => a.chore_id === c.id && a.status !== "approved");
          const reservedByOther = Boolean(c.claimed_by && c.claimed_by !== family.data?.userId);
          const timed = supportsProgramCycle(c.name) && Boolean(c.cycle_minutes);
          return (
          <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3 sm:p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="break-words font-medium">{labels.label(c.name)}</span>
                {view === "todo" && isOverdue(c, now) && <Badge variant="secondary" className="bg-warning text-warning-foreground">{t("Time to do this")}</Badge>}
                {c.one_off && <Badge variant="outline">{t("One-off")}{c.due_date ? ` · ${c.due_date}` : ""}</Badge>}
              </div>
              <div className="text-sm text-muted-foreground">
                ⭐ {c.points} {t("pts")} · {c.minutes} {t("min")} · {c.one_off ? t("Once") : (c.frequency_days && ![1, 7, 14, 30].includes(c.frequency_days) ? t("Every {days} days", { days: c.frequency_days }) : t(frequencyLabel(c.frequency_days)))} · {c.last_completed_at && ago(c.last_completed_at).startsWith("Done ") && !["Done today", "Done yesterday"].includes(ago(c.last_completed_at)) ? t("Done {days} days ago", { days: Math.floor((now.getTime() - new Date(c.last_completed_at).getTime()) / 86_400_000) }) : t(ago(c.last_completed_at))}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{roomLabel(roomOf(c))} · {t(choreCategory(c.name))}</p>
              {c.last_completed_at && completion && <p className="mt-1 break-words text-sm font-medium text-primary">{t("Done by {name}", { name: completion.completed_by_name || family.nameOf(completion.user_id) })}</p>}
              {c.last_completed_at && <p className="mt-1 text-xs text-muted-foreground">{t("Last done: {date}", { date: new Date(c.last_completed_at).toLocaleString(language, { dateStyle: "short", timeStyle: "short" }) })}</p>}
              {timed && <p className="mt-1 break-words text-sm text-muted-foreground">{t("Follow-up after {minutes} min: {name}", { minutes: c.cycle_minutes ?? 0, name: labels.label(c.follow_up ?? "") })}</p>}
            </div>
            {family.canManage && <div className="flex shrink-0 flex-wrap justify-end gap-1 max-sm:max-w-28">
              <ChoreTimer chore={c} displayName={labels.label(c.name)} />
              {view === "completed" ? (
                completion?.user_id === family.data?.userId && <Button variant="outline" className="h-10" aria-label={t("Undo {name}", { name: labels.label(c.name) })} onClick={() => undo.mutate(c)} disabled={undo.isPending || complete.isPending}><Undo2 />{t("Undo")}</Button>
              ) : (
                <Button className="h-10" onClick={() => complete.mutate(c)} disabled={complete.isPending || undo.isPending || assigned || reservedByOther}><Check />{t(timed ? "Start" : "Done")}</Button>
              )}
              <Button variant="ghost" size="icon" aria-label={t("Remove {name}", { name: labels.label(c.name) })} onClick={() => remove.mutate(c.id)}>
                <Trash2 />
              </Button>
            </div>}
            <TaskCollaboration chore={c} completed={view === "completed"} />
          </li>
        ); })}
      </ul>
    </div>
  );
}
