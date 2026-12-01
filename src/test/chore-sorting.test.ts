import { describe, expect, it } from "vitest";
import { choreCategory, choreRoom, sortChores } from "@/lib/chore-sorting";
import { roomDetailsFor } from "@/lib/rooms";
const base = { points: 10, created_at: "2026-12-01T00:00:00Z", last_completed_at: null, frequency_days: 7, one_off: false, due_date: null };
describe("chore sorting", () => {
  it("sorts by estimated time in either direction without changing the original list", () => {
    const list = [{ ...base, name: "Vacuum", minutes: 30 }, { ...base, name: "Dishes", minutes: 5 }];
    expect(sortChores(list, "time-asc", () => "General", new Date()).map((c) => c.minutes)).toEqual([5, 30]);
    expect(sortChores(list, "time-desc", () => "General", new Date()).map((c) => c.minutes)).toEqual([30, 5]);
    expect(list[0]?.minutes).toBe(30);
  });
  it("recognizes task types", () => {
    expect(choreCategory("Damma möbler")).toBe("Cleaning");
    expect(choreCategory("Tvätta kläder")).toBe("Laundry tasks");
    expect(choreCategory("Empty the dishwasher")).toBe("Dishes");
  });
  it("recognizes rooms including multilingual custom rooms", () => {
    expect(choreRoom("Dammsug vardagsrum", ["Living room"], {})).toBe("Living room");
    expect(choreRoom("Clean the bathroom", [], {})).toBe("Bathroom");
    const rooms = ["Klädkammare"];
    expect(choreRoom("Organize the walk-in closet", rooms, roomDetailsFor(rooms, null))).toBe("Klädkammare");
    expect(choreRoom("Damma möbler", [], {})).toBe("General");
  });
});