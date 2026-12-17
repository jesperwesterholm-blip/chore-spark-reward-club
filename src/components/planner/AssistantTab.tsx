import { useLanguage, translate } from "@/lib/language";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarCheck, Clock, Home, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { availabilityQuery, choresQuery, profileQuery, useFamily } from "./data";
import { isCompleted } from "@/lib/schedule";
import { householdContext } from "./context";
import { useAsk, type NowResult } from "./useAsk";
import { season, timeOfDay } from "@/lib/schedule";
import { currentStatus, returnHomeTime, usePlannerClock } from "@/lib/presence";
import { useChoreLabels } from "./useChoreLabels";

type EventResult = { items: { name: string; minutes: number; points: number; when: string }[] };

function useContextData() {
  const chores = useQuery(choresQuery);
  const profile = useQuery(profileQuery);
  const avail = useQuery(availabilityQuery);
  return { chores: chores.data ?? [], profile: profile.data, avail: avail.data ?? [] };
}

function SuggestionList({ r }: { r: NowResult }) {
  const { t, language } = useLanguage();
  const labels = useChoreLabels([r.message, ...r.reminders, ...r.suggestions.flatMap((s) => [s.name, s.reason])]);
  const now = usePlannerClock();
  const chores = useQuery(choresQuery);
  const family = useFamily();
  const qc = useQueryClient();
  const claim = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("claim_chore", { _chore_id: id, _claim: true });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["chores"] }); toast.success(t("Assigned")); },
    onError: (e) => toast.error(t(e.message)),
  });
  return (
    <div className="space-y-2 rounded-xl border border-primary/40 bg-accent/50 p-4">
      <p className="font-medium">{labels.label(r.message)}</p>
      {r.suggestions.map((s, i) => {
        const chore = chores.data?.find((c) => c.id === s.chore_id);
        return (
        <div key={i} className="rounded-lg bg-background p-3">
          <div className="font-medium">{labels.label(chore?.name ?? s.name)} <span className="text-sm font-normal text-muted-foreground">· {s.minutes} {t("min")}</span></div>
          <div className="text-sm text-muted-foreground">{labels.label(s.reason)}</div>
          {chore && <Button className="mt-2 h-auto min-h-10 max-w-full whitespace-normal" variant="outline" disabled={claim.isPending || isCompleted(chore, now) || !!chore.claimed_by} onClick={() => claim.mutate(chore.id)}>
            {chore.claimed_by ? t("{name} is taking this", { name: family.nameOf(chore.claimed_by) }) : isCompleted(chore, now) ? t("Completed") : t("I'll do it")}
          </Button>}
        </div>
      ); })}
      {r.reminders.length > 0 && (
        <ul className="space-y-1 text-sm">
          {r.reminders.map((m, i) => <li key={i}>🔔 {labels.label(m)}</li>)}
        </ul>
      )}
    </div>
  );
}

const EVENT_HINTS: Record<string, string> = {
  "Guests coming": "Make the home welcoming before visitors arrive.",
  "Away for the day": "Leave the home safe and tidy when everyone is out all day.",
  "Going on vacation": "Prepare the home for several days or weeks away.",
};

export function HomePreview() {
  const { t, language } = useLanguage();
  const d = useContextData();
  const ask = useAsk<NowResult>("home");
  const now = usePlannerClock();
  const back = returnHomeTime(d.profile, d.avail, now);
  return (
    <div className="space-y-3 rounded-xl border p-4">
      <div className="flex items-center gap-2 font-medium"><Home className="size-5 text-primary" />{t("When I get home")}</div>
      <p className="text-sm text-muted-foreground">
        {t("You're not home right now{back}. See what to do once you're back.", { back: back ? t(" — back around {time}", { time: back.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit", weekday: "short" }) }) : "" })}
      </p>
      <Button variant="outline" disabled={ask.isPending} onClick={() => ask.mutate({ ...householdContext(d.profile, d.avail, d.chores), next_time_home: back?.toString() ?? null, time_of_day: timeOfDay(back ?? now), season: season(back ?? now) })}>
        <Sparkles /> {ask.isPending ? t("Planning…") : t("Show my after-home list")}
      </Button>
      {ask.data && <SuggestionList r={ask.data} />}
    </div>
  );
}

export function AssistantTab() {
  const { t, language } = useLanguage();
  const d = useContextData();
  const qc = useQueryClient();
  const now = usePlannerClock();
  const [minutes, setMinutes] = useState(20);
  const [tod, setTod] = useState(timeOfDay(now));
  const [sea, setSea] = useState(season(now));
  const status = currentStatus(d.profile, d.avail, now);
  const nowAsk = useAsk<NowResult>("now");

  const [event, setEvent] = useState("Guests coming");
  const [date, setDate] = useState(new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10));
  const eventAsk = useAsk<EventResult>("event");
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const addOneOffs = useMutation({
    mutationFn: async (items: EventResult["items"]) => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sign in first");
      const userId = d.profile?.user_id ?? u.user.id;
      const { error } = await supabase.from("chores").insert(
        items.map((i) => ({ name: i.name, minutes: i.minutes, points: i.points, one_off: true, due_date: date, user_id: userId })),
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["chores"] });
      eventAsk.reset();
      toast.success(t("Added to your chores"));
    },
    onError: (e) => toast.error(e.message),
  });

  const chip = (active: boolean) =>
    `h-10 rounded-full border px-4 text-sm font-medium ${active ? "border-primary bg-primary text-primary-foreground" : "bg-background"}`;

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Clock className="size-5 text-primary" />{t("Right now")}</h2>
        {status !== "home" ? (
          <HomePreview />
        ) : (
          <>
            <div className="space-y-2">
              <p className="text-sm font-medium">{t("How much time do you have?")}</p>
              <div className="flex flex-wrap gap-2">
                {[10, 20, 45, 60].map((m) => (
                  <button key={m} className={chip(minutes === m)} onClick={() => setMinutes(m)}>{m} min</button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {(["morning", "afternoon", "evening"] as const).map((t) => (
                <button key={t} className={chip(tod === t)} onClick={() => setTod(t)}>{translate(language, t)}</button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {(["spring", "summer", "autumn", "winter"] as const).map((s) => (
                <button key={s} className={chip(sea === s)} onClick={() => setSea(s)}>{t(s)}</button>
              ))}
            </div>
            <Button className="h-11" disabled={nowAsk.isPending} onClick={() => nowAsk.mutate({ ...householdContext(d.profile, d.avail, d.chores), minutes_available: minutes, time_of_day: tod, season: sea })}>
              <Sparkles /> {nowAsk.isPending ? t("Thinking…") : t("Suggest 3 chores")}
            </Button>
            {nowAsk.data && <SuggestionList r={nowAsk.data} />}
          </>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarCheck className="size-5 text-primary" />{t("Plan for an event")}</h2>
        <div className="flex flex-wrap gap-2">
          {["Guests coming", "Away for the day", "Going on vacation"].map((e) => (
            <Button key={e} variant="outline" className={chip(event === e)} disabled={eventAsk.isPending} onClick={() => { setEvent(e); setPicked(new Set()); eventAsk.reset(); }}>{t(e)}</Button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{t(EVENT_HINTS[event] ?? "")}</p>
        <div className="max-w-xs space-y-1">
          <Label htmlFor="edate">{t("Date")}</Label>
          <Input id="edate" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <Button variant="outline" className="h-11" disabled={eventAsk.isPending} onClick={() => { setPicked(new Set()); eventAsk.mutate({ ...householdContext(d.profile, d.avail, d.chores), event, date }); }}>
          <Sparkles /> {eventAsk.isPending ? t("Making checklist…") : t("Make a checklist")}
        </Button>
        {eventAsk.data && (
          <div className="space-y-2 rounded-xl border border-primary/40 bg-accent/50 p-4">
            {eventAsk.data.items.map((it, i) => (
              <label key={i} className="flex items-start gap-3 rounded-lg bg-background p-3">
                <Checkbox checked={picked.has(i)} onCheckedChange={(v) => { const n = new Set(picked); if (v) n.add(i); else n.delete(i); setPicked(n); }} />
                <div>
                  <div className="font-medium">{it.name}</div>
                  <div className="text-sm text-muted-foreground">{it.when} · {it.minutes} min · {it.points} pts</div>
                </div>
              </label>
            ))}
            <Button disabled={picked.size === 0 || addOneOffs.isPending} onClick={() => eventAsk.data && addOneOffs.mutate(eventAsk.data.items.filter((_, i) => picked.has(i)))}>
              {t("Add {count} as one-off chores", { count: picked.size })}
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
