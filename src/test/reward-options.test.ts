import { describe, expect, it } from "vitest";
import { canManageRewards, canProposeReward, standardRewards, rewardDisplayName, visibleRewardProposals } from "@/lib/reward-options";
describe("reward rules", () => {
  const proposals = [
    { id: "juno-pending", status: "pending", proposed_by: "juno" },
    { id: "juno-approved", status: "approved", proposed_by: "juno" },
    { id: "juno-rejected", status: "rejected", proposed_by: "juno" },
    { id: "other-child-pending", status: "pending", proposed_by: "other-child" },
  ];
  it("removes Juno's reviewed proposals from Jesper's approval queue", () => {
    expect(visibleRewardProposals(proposals, true, "jesper").map((p) => p.id)).toEqual(["juno-pending", "other-child-pending"]);
    expect(visibleRewardProposals(proposals.filter((p) => p.status !== "pending"), true, "jesper")).toEqual([]);
  });
  it("keeps Juno's approval results on Juno's profile only", () => {
    expect(visibleRewardProposals(proposals, false, "juno").map((p) => p.id)).toEqual(["juno-pending", "juno-approved", "juno-rejected"]);
    expect(visibleRewardProposals(proposals, false, "jesper")).toEqual([]);
  });
  it("all adults can add rewards but children cannot", () => {
    expect(canManageRewards("admin")).toBe(true);
    expect(canManageRewards("adult")).toBe(true);
    expect(canManageRewards("child")).toBe(false);
  });
  it("children may propose rewards", () => {
    expect(canProposeReward("child")).toBe(true);
    expect(canProposeReward("adult")).toBe(false);
  });
  it("standard choices fit profile type and age", () => {
    expect(standardRewards("child", 7)).toContain("Extra bedtime story");
    expect(standardRewards("child", 15)).not.toContain("Extra bedtime story");
    expect(standardRewards("admin", 35)).toContain("Favourite coffee");
    expect(standardRewards("adult", 35)).not.toContain("Extra bedtime story");
  });
  it("resolves known standard names across saved languages without renaming custom rewards", () => {
    expect(rewardDisplayName("En extra godnattsaga", "en")).toBe("Extra bedtime story");
    expect(rewardDisplayName("Extra bedtime story", "sv")).toBe("En extra godnattsaga");
    expect(rewardDisplayName("Juno's special outing", "sv")).toBe("Juno's special outing");
  });
});