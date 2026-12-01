import { describe, it, expect } from "vitest";
import { statusAt, nextHomeTime, isOverdue } from "@/lib/schedule";

// Monday 2026-11-30
const at = (h: number, m = 0) => new Date(2026, 10, 30, h, m);
const blocks = [{ weekday: 1, start_time: "08:00:00", end_time: "17:00:00", status: "work" }];

describe("schedule", () => {
  it("is at work during a work block and home outside it", () => {
    expect(statusAt(blocks, at(10))).toBe("work");
    expect(statusAt(blocks, at(18))).toBe("home");
  });
  it("finds the next time at home", () => {
    expect(nextHomeTime(blocks, at(10, 7))?.getHours()).toBe(17);
  });
  it("marks a weekly chore overdue after 7 days", () => {
    const base = { one_off: false, due_date: null, created_at: "2026-01-01", frequency_days: 7 };
    expect(isOverdue({ ...base, last_completed_at: new Date(2026, 10, 22).toISOString() }, at(12))).toBe(true);
    expect(isOverdue({ ...base, last_completed_at: new Date(2026, 10, 27).toISOString() }, at(12))).toBe(false);
  });
});
