import { describe, expect, it } from "vitest";
import { currentStatus, returnHomeTime } from "@/lib/presence";
import { reminderReady, validCycle } from "@/lib/reminders";

const now = new Date("2026-12-01T12:00:00Z");
describe("profile status", () => {
  it("manual not-at-home status overrides a home schedule", () => {
    expect(currentStatus({ current_status: "away", return_home_at: null }, [], now)).toBe("away");
    expect(returnHomeTime({ current_status: "away", return_home_at: null }, [], now)).toBeNull();
  });
  it("home status overrides a work block", () => {
    const block = { weekday: now.getDay(), start_time: "00:00", end_time: "23:59", status: "work" };
    expect(currentStatus({ current_status: "home" }, [block], now)).toBe("home");
    expect(currentStatus({ current_status: null }, [block], now)).toBe("work");
  });
  it("uses the return time and becomes home when it arrives", () => {
    const profile = { current_status: "away", return_home_at: "2026-12-01T13:00:00Z" };
    expect(returnHomeTime(profile, [], now)?.getTime()).toBe(new Date(profile.return_home_at).getTime());
    expect(currentStatus(profile, [], new Date(profile.return_home_at))).toBe("home");
  });
});
describe("chore follow-up reminders", () => {
  it("keeps the selected duration and dishwasher or laundry action", () => {
    expect(validCycle(120, "Empty the dishwasher")).toEqual({ cycle_minutes: 120, follow_up: "Empty the dishwasher" });
    expect(validCycle(90, "Hang the laundry")).toEqual({ cycle_minutes: 90, follow_up: "Hang the laundry" });
  });
  it("rejects invalid duration or missing action", () => {
    for (const minutes of [0, -1, 1.5, 10081]) expect(() => validCycle(minutes, "Hang the laundry")).toThrow();
    expect(() => validCycle(60, " ")).toThrow();
  });
  it("becomes ready at the reminder time, not before", () => {
    const reminder = { reminder_at: now.toISOString(), reminder_done_at: null, undone_at: null };
    expect(reminderReady(reminder, new Date(now.getTime() - 1))).toBe(false);
    expect(reminderReady(reminder, now)).toBe(true);
  });
  it("undo or finishing removes the active reminder", () => {
    const reminder = { reminder_at: now.toISOString(), reminder_done_at: null, undone_at: null };
    expect(reminderReady({ ...reminder, undone_at: now.toISOString() }, now)).toBe(false);
    expect(reminderReady({ ...reminder, reminder_done_at: now.toISOString() }, now)).toBe(false);
  });
  it("canceling a timer removes it even before its due time", () => {
    const reminder = { reminder_at: "2026-12-01T13:00:00Z", reminder_done_at: now.toISOString(), undone_at: null };
    expect(reminderReady(reminder, new Date("2026-12-01T14:00:00Z"))).toBe(false);
  });
});