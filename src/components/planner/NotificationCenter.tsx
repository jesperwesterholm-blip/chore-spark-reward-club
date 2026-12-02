import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, Settings, List, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/lib/language";
import { defaultNotificationPreferences, notificationEnabled, notificationTitle, playNotificationSound, unlockNotificationSound, type NotificationPreferences, type PlannerNotification } from "@/lib/notifications";
import { rewardDisplayName } from "@/lib/reward-options";
import { notificationPreferencesQuery, notificationsQuery } from "./notification-data";
import { useFamily } from "./data";

export function NotificationBadge({ count }: { count: number }) {
  if (count < 1) return null;
  return <span aria-hidden="true" className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground">{count > 99 ? "99+" : count}</span>;
}

export function useNotifications(userId: string, navigate: (area: "chores" | "rewards") => void) {
  const { t, language } = useLanguage();
  const qc = useQueryClient();
  const family = useFamily();
  const query = useQuery(notificationsQuery(userId));
  const preferences = useQuery(notificationPreferencesQuery(userId));
  const delivered = useRef<Set<string> | null>(null);
  const storageKey = `planner-notification-delivered:${userId}`;
  const markRead = useMutation({
    mutationFn: async (ids: string[]) => {
      const result = await supabase.rpc("mark_planner_notifications_read", { _ids: ids });
      if (result.error) throw result.error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications", userId] }),
    onError: (error) => toast.error(error.message),
  });
  const openItem = (item: PlannerNotification) => {
    markRead.mutate([item.id]);
    navigate(item.area === "rewards" ? "rewards" : "chores");
  };
  const openRef = useRef(openItem);
  useEffect(() => { openRef.current = openItem; });
  useEffect(() => {
    delivered.current = null;
  }, [userId]);
  useEffect(() => {
    if (!preferences.data?.sound) return;
    const unlock = () => { void unlockNotificationSound().catch(() => {}); };
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, [preferences.data?.sound]);
  useEffect(() => {
    if (!userId || !query.data || !preferences.isSuccess || !family.isSuccess) return;
    if (!delivered.current) {
      try {
        const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
        delivered.current = new Set(Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : []);
      } catch { delivered.current = new Set(); }
    }
    const seen = delivered.current;
    const prefs = preferences.data;
    let shouldSound = false;
    for (const item of [...query.data.items].reverse()) {
      if (item.read_at || seen.has(item.id)) continue;
      seen.add(item.id);
      if (!notificationEnabled(item, prefs)) continue;
      const title = notificationTitle(item.kind, language);
      const subject = item.area === "rewards" ? rewardDisplayName(item.subject, language) : item.subject;
      const description = `${family.nameOf(item.actor_id)} · ${subject}`;
      if (prefs.banners) toast(title, { id: item.id, description, duration: 8000, action: { label: t("Open"), onClick: () => openRef.current(item) } });
      shouldSound ||= prefs.sound;
      if (prefs.browser_alerts && "Notification" in window && Notification.permission === "granted") {
        try {
          const alert = new Notification(title, { body: description, tag: item.id });
          alert.onclick = () => { window.focus(); openRef.current(item); alert.close(); };
        } catch { /* Some mobile browsers only support service-worker notifications. */ }
      }
    }
    if (shouldSound) playNotificationSound();
    try { localStorage.setItem(storageKey, JSON.stringify([...seen].slice(-500))); } catch { /* Private browsing may disable storage. */ }
  }, [query.data, userId, preferences.data, preferences.isSuccess, family.isSuccess, family.data, language, storageKey, t]);
  return { query, preferences, markRead, openItem };
}

export function NotificationCenter({ state, userId }: { state: ReturnType<typeof useNotifications>; userId: string }) {
  const { t, language } = useLanguage();
  const family = useFamily();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const prefs = state.preferences.data ?? defaultNotificationPreferences;
  const counts = state.query.data?.counts;
  const total = (counts?.chores ?? 0) + (counts?.rewards ?? 0);
  const save = useMutation({
    mutationFn: async (update: Partial<NotificationPreferences>) => {
      const result = await supabase.from("notification_preferences").upsert({ user_id: userId, ...prefs, ...update });
      if (result.error) throw result.error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notification-preferences", userId] }),
    onError: (error) => toast.error(error.message),
  });
  const toggle = async (key: keyof NotificationPreferences, value: boolean) => {
    if (key === "sound" && value) {
      try { await unlockNotificationSound(); playNotificationSound(); } catch { toast.error(t("Sound is unavailable in this browser.")); return; }
    }
    if (key === "browser_alerts" && value) {
      if (!("Notification" in window)) { toast.error(t("Browser alerts are unavailable. In-app notifications still work.")); return; }
      if (window.top !== window.self) { toast.error(t("Open the app in its own tab to enable browser alerts.")); return; }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { toast.error(t("Allow notifications in your browser's site settings.")); return; }
      try { new Notification(t("Notifications enabled")); } catch { toast.error(t("Browser alerts are unavailable. In-app notifications still work.")); return; }
    }
    save.mutate({ [key]: value });
  };
  const choices: { key: keyof NotificationPreferences; label: string }[] = [
    { key: "chores", label: "Chores and reminders" }, { key: "reviews", label: "Submissions and approvals" },
    { key: "reward_proposals", label: "Reward requests and approvals" }, { key: "redemptions", label: "Children redeem rewards" },
    { key: "banners", label: "In-app banners" }, { key: "sound", label: "Notification sound" }, { key: "browser_alerts", label: "Browser alerts" },
  ];
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><Button className="relative shrink-0" variant="outline" size="icon" title={t("Notifications")} aria-label={t("Notifications ({count} unread)", { count: total })}><Bell /><NotificationBadge count={total} /></Button></DialogTrigger>
    <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg p-4 sm:p-6">
      <div className="space-y-2 pr-8"><DialogTitle>{t("Notifications")}</DialogTitle><DialogDescription>{t("Your family activity and reminders")}</DialogDescription></div>
      <div className="flex items-center justify-between gap-2 border-b pb-3">
        <div className="flex gap-1"><Button size="icon" variant={settings ? "ghost" : "secondary"} title={t("Notification list")} aria-label={t("Notification list")} aria-pressed={!settings} onClick={() => setSettings(false)}><List /></Button><Button size="icon" variant={settings ? "secondary" : "ghost"} title={t("Notification settings")} aria-label={t("Notification settings")} aria-pressed={settings} onClick={() => setSettings(true)}><Settings /></Button></div>
        {!settings && <Button size="sm" variant="ghost" disabled={!total || state.markRead.isPending} onClick={() => state.markRead.mutate((state.query.data?.items ?? []).filter((n) => !n.read_at).map((n) => n.id).slice(0, 200))}><CheckCheck />{t("Mark all as read")}</Button>}
      </div>
      {settings ? <div className="space-y-4">
        {choices.map(({ key, label }) => <div key={key} className="flex items-center justify-between gap-4"><Label htmlFor={`notify-${key}`} className="leading-5">{t(label)}</Label><Switch id={`notify-${key}`} checked={prefs[key]} disabled={save.isPending || !state.preferences.isSuccess} onCheckedChange={(value) => { void toggle(key, value).catch(() => toast.error(t("Browser alerts are unavailable. In-app notifications still work."))); }} /></div>)}
        <p className="border-t pt-3 text-sm text-muted-foreground">{t("Browser alerts need an open app tab. Closed-app push is not enabled.")}</p>
        <Button variant="outline" onClick={() => window.open(window.location.href, "_blank", "noopener,noreferrer")}><ExternalLink />{t("Open in new tab")}</Button>
      </div> : state.query.isError ? <div className="space-y-2"><p className="text-sm text-destructive">{state.query.error.message}</p><Button variant="outline" onClick={() => state.query.refetch()}>{t("Retry")}</Button></div> : !state.query.isSuccess ? <p>{t("Loading…")}</p> : <ul className="space-y-2">
        {state.query.data.items.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">{t("Nothing yet.")}</li>}
        {state.query.data.items.map((item) => <li key={item.id} className="border-b pb-2"><Button variant="ghost" className="h-auto w-full justify-start gap-3 whitespace-normal py-3 text-left" onClick={() => { state.openItem(item); setOpen(false); }}><span className={`h-2 w-2 shrink-0 rounded-full ${item.read_at ? "bg-muted" : "bg-primary"}`} /><span className="min-w-0 space-y-1"><span className="block font-semibold">{notificationTitle(item.kind, language)}</span><span className="block break-words text-sm font-normal">{family.nameOf(item.actor_id)} · {item.area === "rewards" ? rewardDisplayName(item.subject, language) : item.subject}</span><span className="block text-xs font-normal text-muted-foreground">{new Date(item.available_at).toLocaleString(language)}</span></span></Button></li>)}
      </ul>}
    </DialogContent>
  </Dialog>;
}