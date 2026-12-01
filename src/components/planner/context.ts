import type { Chore } from "./data";
import { daysSince, isCompleted, isOverdue } from "@/lib/schedule";
import { currentStatus, returnHomeTime } from "@/lib/presence";
import { roomDetailsFor } from "@/lib/rooms";
import { householdCounts } from "@/lib/household";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function householdContext(
  profile: unknown,
  availability: { weekday: number; start_time: string; end_time: string; status: string }[],
  chores: Chore[],
  now = new Date(),
) {
  const presence = profile && typeof profile === "object" && "current_status" in profile ? profile as { current_status: string | null; return_home_at: string | null } : null;
  const rooms = profile && typeof profile === "object" && "rooms" in profile && Array.isArray(profile.rooms) ? profile.rooms.filter((room): room is string => typeof room === "string") : [];
  const details = roomDetailsFor(rooms, profile && typeof profile === "object" && "room_details" in profile ? profile.room_details : null);
  return {
    now: now.toString(),
    current_status: currentStatus(presence, availability, now),
    next_time_home: returnHomeTime(presence, availability, now)?.toString() ?? null,
    household: profile && typeof profile === "object" ? { ...profile, ...householdCounts(profile) } : profile,
    room_types: rooms.flatMap((original) => details[original] ? [{ original, room_type: details[original].kind }] : []),
    schedule: availability.map((a) => `${DAYS[a.weekday]} ${a.start_time.slice(0, 5)}-${a.end_time.slice(0, 5)} ${a.status}`),
    chores: chores.map((c) => ({
      id: c.id,
      name: c.name,
      minutes: c.minutes,
      points: c.points,
      frequency_days: c.frequency_days,
      days_since_done: c.last_completed_at ? daysSince(c, now) : "never",
      overdue: isOverdue(c, now),
      completed: isCompleted(c, now),
    })),
  };
}

export type HouseholdMemberLite = { user_id: string; role: string; profile?: { display_name?: string | null; age?: number | null } | null | undefined };
export type RewardRequester = { name: string; account_type: string; age: number | null };

// Who is asking: their household role and the age they saved in their own profile.
export const rewardRequester = (userId: string, role: string, members: readonly HouseholdMemberLite[]): RewardRequester => {
  const own = members.find((m) => m.user_id === userId)?.profile;
  const age = own?.age;
  return {
    name: own?.display_name?.trim() || "Family member",
    account_type: role,
    age: typeof age === "number" && age >= 0 && age <= 120 ? Math.round(age) : null,
  };
};

export function rewardSuggestionContext(
  requester: RewardRequester,
  rewards: { name: string; cost: number }[],
  chores: { name: string; points: number; minutes: number }[],
  redemptions: { user_id: string; reward_name: string; cost: number; redeemed_at: string }[] = [],
  userId = "",
) {
  return {
    requester,
    personal_reward_history: redemptions.filter((r) => r.user_id === userId).map((r) => ({ name: r.reward_name, cost: r.cost, chosen_at: r.redeemed_at })),
    existing_rewards: rewards.map((r) => ({ name: r.name, cost: r.cost })),
    chore_economy: chores.map((c) => ({ name: c.name, points: c.points, minutes: c.minutes })),
  };
}
