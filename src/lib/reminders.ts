export function validCycle(minutes: number, label: string) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 10080 || !label.trim()) throw new Error("Choose a duration and follow-up action");
  return { cycle_minutes: minutes, follow_up: label.trim() };
}
export function reminderReady(reminder: { reminder_at: string | null; reminder_done_at: string | null; undone_at: string | null }, now: Date) {
  return Boolean(reminder.reminder_at && !reminder.reminder_done_at && !reminder.undone_at && new Date(reminder.reminder_at).getTime() <= now.getTime());
}