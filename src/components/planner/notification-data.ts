import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { defaultNotificationPreferences } from "@/lib/notifications";

export const notificationsQuery = (userId: string) => queryOptions({
  queryKey: ["notifications", userId], enabled: Boolean(userId), refetchInterval: 5000, refetchIntervalInBackground: true,
  queryFn: async () => {
    const now = new Date().toISOString();
    const [list, chores, rewards] = await Promise.all([
      supabase.from("planner_notifications").select("*").eq("user_id", userId).lte("available_at", now).order("available_at", { ascending: false }).limit(100),
      supabase.from("planner_notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("area", "chores").is("read_at", null).lte("available_at", now),
      supabase.from("planner_notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("area", "rewards").is("read_at", null).lte("available_at", now),
    ]);
    if (list.error || chores.error || rewards.error) throw new Error(list.error?.message ?? chores.error?.message ?? rewards.error?.message);
    return { items: list.data ?? [], counts: { chores: chores.count ?? 0, rewards: rewards.count ?? 0 } };
  },
});
export const notificationPreferencesQuery = (userId: string) => queryOptions({
  queryKey: ["notification-preferences", userId], enabled: Boolean(userId),
  queryFn: async () => {
    const result = await supabase.from("notification_preferences").select("*").eq("user_id", userId).maybeSingle();
    if (result.error) throw result.error;
    return result.data ?? defaultNotificationPreferences;
  },
});