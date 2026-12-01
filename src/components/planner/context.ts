import type { Chore } from "./data";
import { daysSince, isCompleted, isOverdue } from "@/lib/schedule";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function householdContext(
  profile: unknown,
  availability: { weekday: number; start_time: string; end_time: string; status: string }[],
  chores: Chore[],
  now = new Date(),
) {
  return {
    now: now.toString(),
    household: profile,
    schedule: availability.map((a) => `${DAYS[a.weekday]} ${a.start_time.slice(0, 5)}-${a.end_time.slice(0, 5)} ${a.status}`),
    chores: chores.map((c) => ({
      id: c.id,
      name: c.name,
      minutes: c.minutes,
      points: c.points,
      frequency_days: c.frequency_days,
      days_since_done: c.last_completed_at ? daysSince(c, now) : "never",
      overdue: isOverdue(c, now),
      completed: isCompleted(c, now),
    })),
  };
}
