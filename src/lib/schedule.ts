export type Status = "home" | "work" | "away";
export type Block = { weekday: number; start_time: string; end_time: string; status: string };
export type ChoreLike = {
  frequency_days: number | null;
  last_completed_at: string | null;
  created_at: string;
  one_off: boolean;
  due_date: string | null;
};

export const toMinutes = (t: string) => {
  const [h, m] = t.split(":");
  return Number(h ?? 0) * 60 + Number(m ?? 0);
};

/** Status at a moment; times not covered by any block count as at home. */
export function statusAt(blocks: Block[], date: Date): Status {
  const wd = date.getDay();
  const m = date.getHours() * 60 + date.getMinutes();
  const b = blocks.find(
    (x) => x.weekday === wd && toMinutes(x.start_time) <= m && m < toMinutes(x.end_time),
  );
  return b ? (b.status as Status) : "home";
}

/** Next moment (15-minute steps, within 7 days) when the user is at home. */
export function nextHomeTime(blocks: Block[], from: Date): Date | null {
  const d = new Date(from);
  d.setSeconds(0, 0);
  for (let i = 0; i < 7 * 96; i++) {
    if (statusAt(blocks, d) === "home") return d;
    d.setMinutes(d.getMinutes() + 15 - (d.getMinutes() % 15));
  }
  return null;
}

const DAY = 86_400_000;

/** Completed recurring chores become available again when their interval is due. */
export function isCompleted(chore: ChoreLike, now: Date): boolean {
  if (!chore.last_completed_at) return false;
  return chore.one_off || now.getTime() < new Date(chore.last_completed_at).getTime() + Math.max(chore.frequency_days ?? 1, 1) * DAY;
}
export function showRecentlyCompleted(chore: ChoreLike, now: Date): boolean {
  if (!chore.last_completed_at) return false;
  const age = now.getTime() - new Date(chore.last_completed_at).getTime();
  return age >= 0 && age < DAY && isCompleted(chore, now);
}

export function daysSince(chore: ChoreLike, now: Date) {
  return Math.floor((now.getTime() - new Date(chore.last_completed_at ?? chore.created_at).getTime()) / DAY);
}

export function isOverdue(chore: ChoreLike, now: Date): boolean {
  if (chore.one_off) {
    if (!chore.due_date) return false;
    const today = now.toISOString().slice(0, 10);
    return chore.due_date < today;
  }
  if (!chore.frequency_days) return false;
  return daysSince(chore, now) >= chore.frequency_days;
}

export function timeOfDay(d: Date): "morning" | "afternoon" | "evening" {
  const h = d.getHours();
  return h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
}

export function season(d: Date): "winter" | "spring" | "summer" | "autumn" {
  const m = d.getMonth();
  return m < 2 || m === 11 ? "winter" : m < 5 ? "spring" : m < 8 ? "summer" : "autumn";
}

export function frequencyLabel(days: number | null) {
  if (!days) return "As needed";
  if (days === 1) return "Daily";
  if (days === 7) return "Weekly";
  if (days === 14) return "Every 2 weeks";
  if (days === 30) return "Monthly";
  return `Every ${days} days`;
}
