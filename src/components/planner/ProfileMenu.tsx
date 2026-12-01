import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Home, Briefcase, MapPin, UserRound, LogOut } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LanguagePicker, useLanguage } from "@/lib/language";
import { Link } from "@tanstack/react-router";
import { currentStatus, usePlannerClock } from "@/lib/presence";
import { availabilityQuery, profileQuery, useFamily } from "./data";

export function ProfileMenu() {
  const { t } = useLanguage();
  const family = useFamily();
  const profile = useQuery(profileQuery);
  const availability = useQuery(availabilityQuery);
  const qc = useQueryClient();
  const now = usePlannerClock();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("home");
  const [back, setBack] = useState("");
  const canEdit = family.data?.me.role === "admin" || family.data?.me.role === "adult";
  const actual = currentStatus(profile.data, availability.data ?? [], now);
  const labels = { home: "At home", work: "At work/school", away: "Not at home" };
  const save = useMutation({
    mutationFn: async (useSchedule: boolean) => {
      if (!profile.data || !family.data) throw new Error("Sign in first");
      if (!canEdit) throw new Error(t("Only administrators can edit child profiles"));
      const returnAt = !useSchedule && status !== "home" && back ? new Date(back) : null;
      if (returnAt && (!Number.isFinite(returnAt.getTime()) || returnAt <= new Date())) throw new Error(t("Choose a future return time"));
      const { error } = await supabase.from("family_profiles").update({ presence_override: true, current_status: useSchedule ? null : status, return_home_at: returnAt?.toISOString() ?? null }).eq("user_id", family.data.userId);
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["profile"] }); setOpen(false); toast.success(t("Status saved")); },
    onError: (error) => toast.error(error.message),
  });
  return <Popover open={open} onOpenChange={(value) => {
    setOpen(value);
    if (value) {
      setStatus(actual);
      const stored = profile.data?.return_home_at ? new Date(profile.data.return_home_at) : null;
      setBack(stored && stored > now ? new Date(stored.getTime() - stored.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
    }
  }}>
    <PopoverTrigger asChild><Button variant="outline" size="icon" aria-label={t("Profile menu")} title={`${t("Profile")}: ${t(labels[actual])}`}><UserRound /></Button></PopoverTrigger>
    <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] space-y-4">
      <h2 className="font-semibold">{t("Profile")} · {t(labels[actual])}</h2>
      <p className="break-words text-sm text-muted-foreground">{family.nameOf(family.data?.userId ?? null)}</p>
      <Button asChild variant="outline" className="w-full" onClick={() => setOpen(false)}><Link to="/" search={{ tab: "household" }}>{t(canEdit ? "Edit profile" : "Your profile")}</Link></Button>
      {canEdit && <><div className="grid gap-2">
        {([{ id: "home", label: "At home", icon: Home }, { id: "work", label: "At work/school", icon: Briefcase }, { id: "away", label: "Not at home", icon: MapPin }]).map((item) => <Button key={item.id} variant={status === item.id ? "default" : "outline"} aria-pressed={status === item.id} className="justify-start" onClick={() => setStatus(item.id)}><item.icon />{t(item.label)}</Button>)}
      </div>
      {status !== "home" && <div className="space-y-2"><Label htmlFor="return-home">{t("Back home at (optional)")}</Label><Input id="return-home" type="datetime-local" value={back} onChange={(event) => setBack(event.target.value)} /></div>}
      <Button className="w-full" disabled={save.isPending || !profile.data} onClick={() => save.mutate(false)}>{t("Save status")}</Button>
      <Button variant="ghost" className="w-full" disabled={save.isPending || !profile.data} onClick={() => save.mutate(true)}>{t("Use weekly schedule")}</Button></>}
      <div className="border-t pt-3"><LanguagePicker /></div>
      <Button variant="ghost" onClick={() => supabase.auth.signOut()}><LogOut />{t("Sign out")}</Button>
    </PopoverContent>
  </Popover>;
}