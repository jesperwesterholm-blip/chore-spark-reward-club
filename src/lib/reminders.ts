export function validCycle(minutes: number, label: string) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 10080 || !label.trim()) throw new Error("Choose a duration and follow-up action");
  return { cycle_minutes: minutes, follow_up: label.trim() };
}
export function supportsProgramCycle(name: string) {
  const n = name.normalize("NFC").toLocaleLowerCase();
  if (/empty|unload|hang|fold|put away|töm|häng|vik|vaciar|tender|vider|étendre|ausräumen|aufhängen/.test(n)) return false;
  return /dishwasher|diskmaskin|lavavajillas|lave.vaisselle|spülmaschine|wash.*(clothes|laundry)|laundry.*(wash|start)|tvätta.*(kläder|tvätt)|starta.*tvätt|kör.*tvätt|lavar.*ropa|laver.*linge|wäsche.*waschen|waschmaschine/.test(n);
}
export function reminderReady(reminder: { reminder_at: string | null; reminder_done_at: string | null; undone_at: string | null }, now: Date) {
  return Boolean(reminder.reminder_at && !reminder.reminder_done_at && !reminder.undone_at && new Date(reminder.reminder_at).getTime() <= now.getTime());
}