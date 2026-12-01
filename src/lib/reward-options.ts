import { translate, type Language } from "./language";
import { translations } from "./translations";

export function canManageRewards(role: string | null | undefined) { return role === "admin" || role === "adult"; }
export function canProposeReward(role: string | null | undefined) { return role === "child"; }
export function visibleRewardProposals<T extends { status: string; proposed_by: string }>(proposals: T[], isAdmin: boolean, userId: string) {
  return proposals.filter((proposal) => isAdmin ? proposal.status === "pending" : proposal.proposed_by === userId);
}
export function standardRewards(role: string, age: number | null) {
  const names = role !== "child"
    ? ["Favourite coffee", "Quiet hobby hour", "Choose the restaurant"]
    : age != null && age < 10
      ? ["Extra bedtime story", "Choose weekend breakfast", "Trip to the playground"]
      : age != null && age >= 13
        ? ["Choose the movie", "Favourite takeout", "Extra screen time"]
        : ["Extra screen time", "Choose a meal", "Trip to the park"];
  return names;
}
export function rewardDisplayName(name: string, language: Language) {
  const known = [...standardRewards("adult", null), ...standardRewards("child", 7), ...standardRewards("child", 12), ...standardRewards("child", 15), "30 min screen time", "Cold drink", "Snack", "Weekend candy"];
  const normalized = name.trim().normalize("NFC").toLocaleLowerCase();
  const key = known.find((key) => [key, ...(translations[key] ?? [])].some((text) => text.normalize("NFC").toLocaleLowerCase() === normalized));
  return key ? translate(language, key) : name;
}