import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Timer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/lib/language";
import { supportsProgramCycle, validCycle } from "@/lib/reminders";
import type { Chore } from "./data";

export function ChoreTimer({ chore, displayName = chore.name }: { chore: Chore; displayName?: string }) {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState("60");
  const [label, setLabel] = useState("");
  const save = useMutation({
    mutationFn: async (clear: boolean) => {
      if (clear) {
        const { error } = await supabase.rpc("remove_chore_timer", { _chore_id: chore.id });
        if (error) throw error;
        return true;
      }
      const values = validCycle(Number(minutes), label);
      const { error } = await supabase.from("chores").update(values).eq("id", chore.id);
      if (error) throw error;
      return false;
    },
    onSuccess: async (removed) => { await Promise.all(["chores", "reminders"].map((key) => qc.invalidateQueries({ queryKey: [key] }))); setOpen(false); toast.success(t(removed ? "Timer canceled" : "Timer saved")); },
    onError: (error) => toast.error(t(error.message)),
  });
  if (!supportsProgramCycle(chore.name)) return null;
  return <Popover open={open} onOpenChange={(value) => { setOpen(value); if (value) { setMinutes(String(chore.cycle_minutes ?? 60)); setLabel(chore.follow_up ?? ""); } }}>
    <PopoverTrigger asChild><Button variant="ghost" size="icon" title={t("Set timer")} aria-label={t("Timer for {name}", { name: displayName })}><Timer className={chore.cycle_minutes ? "text-primary" : ""} /></Button></PopoverTrigger>
    <PopoverContent align="end" className="max-w-[calc(100vw-2rem)] space-y-3">
      <h3 className="break-words font-semibold">{displayName}</h3>
      <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); save.mutate(false); }}>
        <Label htmlFor={`cycle-${chore.id}`}>{t("Cycle duration (minutes)")}</Label><Input id={`cycle-${chore.id}`} type="number" min={1} max={10080} required value={minutes} onChange={(event) => setMinutes(event.target.value)} />
        <Label htmlFor={`follow-${chore.id}`}>{t("Remind me to")}</Label><Input id={`follow-${chore.id}`} required value={label} onChange={(event) => setLabel(event.target.value)} placeholder={t("e.g. Empty the dishwasher")} />
        <div className="flex flex-wrap gap-2">{["Empty the dishwasher", "Hang the laundry"].map((action) => <Button key={action} variant="outline" type="button" size="sm" className="h-auto whitespace-normal text-left" onClick={() => setLabel(t(action))}>{t(action)}</Button>)}</div>
        <Button disabled={save.isPending} type="submit" className="w-full">{t("Save timer")}</Button>
      </form>
      {chore.cycle_minutes && <Button variant="ghost" disabled={save.isPending} onClick={() => save.mutate(true)}>{t("Remove timer")}</Button>}
    </PopoverContent>
  </Popover>;
}