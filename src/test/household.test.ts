import { describe, expect, it } from "vitest";
import { householdCounts, validHouseholdCounts } from "@/lib/household";
import { householdContext } from "@/components/planner/context";

describe("separate adult and child counts", () => {
  it("uses explicit counts independently of optional child ages", () => {
    expect(householdCounts({ adult_count: 2, child_count: 3, people_count: 5, kids: [] })).toEqual({ adult_count: 2, child_count: 3, people_count: 5 });
  });
  it("preserves the total and listed children for legacy households", () => {
    expect(householdCounts({ people_count: 4, kids: ["6", "10"] })).toEqual({ adult_count: 2, child_count: 2, people_count: 4 });
  });
  it("includes both counts and the total in AI household context", () => {
    const context = householdContext({ adult_count: 2, child_count: 1, people_count: 3, kids: [] }, [], []);
    expect(context.household).toMatchObject({ adult_count: 2, child_count: 1, people_count: 3 });
  });
  it("accepts whole nonnegative counts with at least one household member", () => {
    expect(validHouseholdCounts(1, 0)).toBe(true);
    expect(validHouseholdCounts(2, 3)).toBe(true);
    expect(validHouseholdCounts(0, 0)).toBe(false);
    expect(validHouseholdCounts(-1, 2)).toBe(false);
    expect(validHouseholdCounts(1, 0.5)).toBe(false);
  });
});