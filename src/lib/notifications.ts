import type { Database } from "@/integrations/supabase/types";
import { translate, type Language } from "./language";

export type PlannerNotification = Database["public"]["Tables"]["planner_notifications"]["Row"];
export type NotificationPreferences = Pick<Database["public"]["Tables"]["notification_preferences"]["Row"], "chores" | "reviews" | "reward_proposals" | "redemptions" | "banners" | "sound" | "browser_alerts">;
export const defaultNotificationPreferences: NotificationPreferences = { chores: true, reviews: true, reward_proposals: true, redemptions: true, banners: true, sound: false, browser_alerts: false };
export const notificationCategories = ["chores", "reviews", "reward_proposals", "redemptions"] as const;
export function notificationEnabled(item: Pick<PlannerNotification, "category">, preferences: NotificationPreferences) {
  return notificationCategories.some((key) => key === item.category && preferences[key]);
}
export function unreadNotifications<T extends Pick<PlannerNotification, "read_at" | "available_at">>(items: T[], now: Date) {
  return items.filter((item) => !item.read_at && new Date(item.available_at).getTime() <= now.getTime());
}
const labels: Record<string, string> = {
  reward_requested: "Reward requested", reward_approved: "Reward approved", reward_rejected: "Reward rejected", reward_redeemed: "Reward redeemed",
  chore_assigned: "Chore assigned", chore_submitted: "Chore submitted", chore_approved: "Chore approved", chore_returned: "Chore returned",
  chore_comment: "New chore comment", chore_completed: "Chore completed", reminder: "Ready now",
};
export function notificationTitle(kind: string, language: Language) { return translate(language, labels[kind] ?? "Notifications"); }

let audio: AudioContext | undefined;
export async function unlockNotificationSound() {
  if (!("AudioContext" in window)) return;
  audio ??= new AudioContext();
  await audio.resume();
}
export function playNotificationSound() {
  if (!audio || audio.state !== "running") return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.value = 740;
  gain.gain.setValueAtTime(0.08, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.25);
  oscillator.connect(gain); gain.connect(audio.destination);
  oscillator.start(); oscillator.stop(audio.currentTime + 0.25);
}