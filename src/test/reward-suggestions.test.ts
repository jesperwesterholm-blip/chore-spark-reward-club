import { describe, expect, it } from "vitest";
import { rewardRequester, rewardSuggestionContext } from "@/components/planner/context";

const members = [
  { user_id: "parent-1", role: "admin", profile: { display_name: "Jesper", age: 41 } },
  { user_id: "kid-1", role: "child", profile: { display_name: "Elsa", age: 7 } },
  { user_id: "kid-2", role: "child", profile: { display_name: "No age", age: null } },
  { user_id: "kid-3", role: "child", profile: null },
];

describe("reward suggestion requester", () => {
  it("only includes the asking profile's reward choices", () => {
    const ctx = rewardSuggestionContext({ name: "Elsa", account_type: "child", age: 7 }, [], [], [
      { user_id: "kid-1", reward_name: "Park trip", cost: 20, redeemed_at: "2026-12-01" },
      { user_id: "parent-1", reward_name: "Coffee", cost: 30, redeemed_at: "2026-12-01" },
    ], "kid-1");
    expect(ctx.personal_reward_history).toEqual([{ name: "Park trip", cost: 20, chosen_at: "2026-12-01" }]);
  });
  it("uses the asking person's own profile type and age", () => {
    expect(rewardRequester("kid-1", "child", members)).toEqual({ name: "Elsa", account_type: "child", age: 7 });
    expect(rewardRequester("parent-1", "admin", members)).toEqual({ name: "Jesper", account_type: "admin", age: 41 });
  });
  it("keeps the profile type when no age was saved", () => {
    expect(rewardRequester("kid-2", "child", members)).toEqual({ name: "No age", account_type: "child", age: null });
    expect(rewardRequester("kid-3", "child", members)).toEqual({ name: "Family member", account_type: "child", age: null });
  });
  it("rejects an age outside the allowed range", () => {
    expect(rewardRequester("x", "child", [{ user_id: "x", role: "child", profile: { display_name: "X", age: 400 } }]).age).toBeNull();
  });
  it("sends the requester first, then the household economy", () => {
    const ctx = rewardSuggestionContext(
      { name: "Elsa", account_type: "child", age: 7 },
      [{ name: "30 min screen time", cost: 20 }],
      [{ name: "Tidy toys", points: 10, minutes: 15 }],
    );
    expect(Object.keys(ctx)[0]).toBe("requester");
    expect(ctx.requester).toEqual({ name: "Elsa", account_type: "child", age: 7 });
    expect(ctx.existing_rewards).toEqual([{ name: "30 min screen time", cost: 20 }]);
    expect(ctx.chore_economy).toEqual([{ name: "Tidy toys", points: 10, minutes: 15 }]);
  });
});
