import { describe, expect, it } from "vitest";
import { isCompleted, showRecentlyCompleted } from "@/lib/schedule";
import { addRoom } from "@/lib/rooms";

const chore = { created_at: "2026-11-01T12:00:00Z", last_completed_at: "2026-12-01T12:00:00Z", frequency_days: 7, one_off: false, due_date: null };

describe("completed chores", () => {
  it("hides completed items at exactly 24 hours without making weekly chores due early", () => {
    expect(showRecentlyCompleted(chore, new Date("2026-12-02T11:59:59Z"))).toBe(true);
    expect(showRecentlyCompleted(chore, new Date("2026-12-02T12:00:00Z"))).toBe(false);
    expect(isCompleted(chore, new Date("2026-12-02T12:00:00Z"))).toBe(true);
    expect(chore.last_completed_at).toBe("2026-12-01T12:00:00Z");
  });
  it("keeps a finished chore out of to-do immediately after Done", () => {
    expect(isCompleted(chore, new Date("2026-12-01T12:00:01Z"))).toBe(true);
  });
  it("returns a recurring chore only when its repeat interval is due", () => {
    expect(isCompleted(chore, new Date("2026-12-08T11:59:59Z"))).toBe(true);
    expect(isCompleted(chore, new Date("2026-12-08T12:00:00Z"))).toBe(false);
  });
  it("returns an undone chore to to-do", () => {
    expect(isCompleted({ ...chore, last_completed_at: null }, new Date("2026-12-01T12:00:01Z"))).toBe(false);
  });
  it("never repeats a completed one-off chore", () => {
    expect(isCompleted({ ...chore, one_off: true }, new Date("2027-12-01T12:00:00Z"))).toBe(true);
  });
  it("keeps an as-needed chore completed for one day", () => {
    expect(isCompleted({ ...chore, frequency_days: null }, new Date("2026-12-02T11:59:59Z"))).toBe(true);
    expect(isCompleted({ ...chore, frequency_days: null }, new Date("2026-12-02T12:00:00Z"))).toBe(false);
  });
});

describe("custom rooms", () => {
  it("adds a named room to household selections", () => {
    expect(addRoom(["Kitchen"], " Dining room ")).toEqual(["Kitchen", "Dining room"]);
  });
  it("does not duplicate rooms or add empty names", () => {
    expect(addRoom(["Kitchen"], "kitchen")).toEqual(["Kitchen"]);
    expect(addRoom(["Kitchen"], " ")).toEqual(["Kitchen"]);
  });
});