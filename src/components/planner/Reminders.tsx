import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, Clock, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/lib/language";
import { usePlannerClock } from "@/lib/presence";
import { reminderReady } from "@/lib/reminders";
import { remindersQuery, useFamily } from "./data";

export function Reminders() {
  const { t, language } = useLanguage();
  const reminders = useQuery(remindersQuery);
  const family = useFamily();
  const now = usePlannerClock();
  const seen = useRef(new Set<string>());
  const qc = useQueryClient();
  useEffect(() => {
    for (const item of reminders.data ?? []) {
      if (reminderReady(item, now) && !seen.current.has(item.id)) {
        seen.current.add(item.id);
        toast(t("Ready now"), { description: item.reminder_label, duration: 10000 });
      }
    }
  }, [now, reminders.data, t]);
  const finish = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("finish_chore_reminder", { _completion_id: id });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reminders"] }),
    onError: (error) => toast.error(error.message),
  });
  const cancel = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.rpc("cancel_chore_reminder", { _completion_id: id }); if (error) throw error; }, onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["reminders"] }); toast.success(t("Timer canceled")); }, onError: (e) => toast.error(t(e.message)) });
  if (!reminders.data?.length) return null;
  return <section className="mb-6 space-y-3 border-b pb-5" aria-label={t("Reminders")}>
    <h2 className="flex items-center gap-2 font-semibold"><Bell className="size-5 text-primary" />{t("Reminders")}</h2>
    <ul className="space-y-2">{reminders.data.map((item) => {
      const ready = reminderReady(item, now);
      const remaining = Math.max(1, Math.ceil((new Date(item.reminder_at ?? "").getTime() - now.getTime()) / 60000));
      return <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
        <div className="min-w-0 flex-1"><p className="break-words font-medium">{item.reminder_label}</p><p className="break-words text-sm text-muted-foreground">{item.chore_name}</p><p className={`mt-1 flex items-center gap-1 text-sm ${ready ? "font-semibold text-primary" : "text-muted-foreground"}`}><Clock className="size-4 shrink-0" />{ready ? t("Ready now") : t("Ready in {minutes} min · {time}", { minutes: remaining, time: new Date(item.reminder_at ?? "").toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" }) })}</p></div>
        <div className="flex gap-1">{ready && item.user_id === family.data?.userId && <Button variant="outline" disabled={finish.isPending} aria-label={t("Finish {name}", { name: item.reminder_label ?? item.chore_name })} onClick={() => finish.mutate(item.id)}><Check />{t("Done")}</Button>}{(family.canManage || item.user_id === family.data?.userId) && <Button variant="ghost" size="icon" title={t("Cancel timer")} aria-label={t("Cancel timer for {name}", { name: item.reminder_label ?? item.chore_name })} disabled={cancel.isPending} onClick={() => cancel.mutate(item.id)}><X /></Button>}</div>
      </li>;
    })}</ul>
  </section>;
}