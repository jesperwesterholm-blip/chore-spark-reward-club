import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { canManageHousehold, canManageTasks } from "@/lib/family";
import { householdInviteToken } from "@/lib/invitations";

const unwrap = <T,>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
};

export const choresQuery = queryOptions({
  queryKey: ["chores"],
  queryFn: async () =>
    unwrap(await supabase.from("chores").select("*").eq("archived", false).order("created_at").limit(500)),
});
export const rewardsQuery = queryOptions({
  queryKey: ["rewards"],
  queryFn: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw new Error("Sign in first");
    return unwrap(await supabase.from("rewards").select("*").eq("archived", false).or(`beneficiary_id.is.null,beneficiary_id.eq.${data.user.id}`).order("cost").limit(300));
  },
});
export const rewardsForProfileQuery = (userId: string) => queryOptions({
  queryKey: ["rewards", userId],
  queryFn: async () => unwrap(await supabase.from("rewards").select("*").eq("archived", false).eq("beneficiary_id", userId).order("cost").limit(300)),
  enabled: Boolean(userId),
  refetchInterval: 15_000,
});
export const rewardProposalsQuery = queryOptions({
  queryKey: ["reward-proposals"],
  queryFn: async () => unwrap(await supabase.from("reward_proposals").select("*").order("created_at", { ascending: false }).limit(300)),
  refetchInterval: 15_000,
});
export const profileQuery = queryOptions({
  queryKey: ["profile"],
  queryFn: async () => {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    const invite = householdInviteToken(new URLSearchParams(window.location.search).get("invite"), sessionStorage.getItem("household-invite"), auth.user?.user_metadata?.["household_invite"]);
    if (invite && auth.user) {
      const accepted = await supabase.rpc("accept_household_invite", { _token: invite });
      if (accepted.error) throw accepted.error;
      sessionStorage.removeItem("household-invite");
      const url = new URL(window.location.href);
      url.searchParams.delete("invite");
      window.history.replaceState(null, "", url);
    }
    await supabase.rpc("seed_household");
    const r = await supabase.from("household_profiles").select("*").maybeSingle();
    if (r.error) throw new Error(r.error.message);
    if (!auth.user || !r.data) return r.data;
    const own = await supabase.from("family_profiles").select("current_status,return_home_at,presence_override").eq("user_id", auth.user.id).maybeSingle();
    if (own.error) throw new Error(own.error.message);
    const personal = own.data?.presence_override || r.data.user_id !== auth.user.id;
    return personal ? { ...r.data, current_status: own.data?.current_status ?? null, return_home_at: own.data?.return_home_at ?? null } : r.data;
  },
});
export const availabilityQuery = queryOptions({
  queryKey: ["availability"],
  queryFn: async () =>
    unwrap(await supabase.from("availability").select("*").order("weekday").order("start_time").limit(300)),
});
export const balanceQuery = queryOptions({
  queryKey: ["balance"],
  queryFn: async () => unwrap(await supabase.rpc("point_balance")),
});
export const remindersQuery = queryOptions({
  queryKey: ["reminders"],
  queryFn: async () => unwrap(await supabase.from("chore_completions").select("id,user_id,chore_name,reminder_at,reminder_label,reminder_done_at,undone_at").not("reminder_at", "is", null).is("undone_at", null).is("reminder_done_at", null).order("reminder_at").limit(100)),
  refetchInterval: 30_000,
});
export const historyQuery = queryOptions({
  queryKey: ["history"],
  queryFn: async () => {
    const [c, r] = await Promise.all([
      supabase.from("chore_completions").select("*").is("undone_at", null).order("completed_at", { ascending: false }).limit(10),
      supabase.from("redemptions").select("*").order("redeemed_at", { ascending: false }).limit(10),
    ]);
    return { completions: unwrap(c), redemptions: unwrap(r) };
  },
  refetchInterval: 15_000,
});
export const childRedemptionsQuery = (children: string[]) => queryOptions({
  queryKey: ["child-redemptions", children],
  queryFn: async () => children.length === 0 ? [] : unwrap(await supabase.from("redemptions").select("*").in("user_id", children).order("redeemed_at", { ascending: false }).limit(100)),
  refetchInterval: 15_000,
});

export type Chore = Awaited<ReturnType<typeof choresQuery.queryFn & {}>>[number];
export type Reward = Awaited<ReturnType<typeof rewardsQuery.queryFn & {}>>[number];

export const familyQuery = queryOptions({
  queryKey: ["family"],
  queryFn: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw new Error("Sign in first");
    const userId = data.user.id;
    const members = unwrap(await supabase.from("household_members").select("*").order("joined_at").limit(100));
    const me = members.find((m) => m.user_id === userId);
    if (!me) throw new Error("Household not found");
    const [profiles, household] = await Promise.all([
      supabase.from("family_profiles").select("*").in("user_id", members.map((m) => m.user_id)).limit(100),
      supabase.from("households").select("*").eq("id", me.household_id).single(),
    ]);
    const names = unwrap(profiles);
    return { userId, email: data.user.email ?? "", me, household: unwrap(household), members: members.map((m) => ({ ...m, profile: names.find((p) => p.user_id === m.user_id) })) };
  },
  refetchInterval: 15_000,
});
export function useFamily() {
  const profile = useQuery(profileQuery);
  const query = useQuery({ ...familyQuery, enabled: profile.isSuccess });
  return { ...query, canManage: canManageTasks(query.data?.me.role), isAdmin: canManageHousehold(query.data?.me.role), nameOf: (id: string | null) => query.data?.members.find((m) => m.user_id === id)?.profile?.display_name || "Family member" };
}
export const assignmentsQuery = queryOptions({ queryKey: ["assignments"], queryFn: async () => unwrap(await supabase.from("chore_assignments").select("*").order("created_at", { ascending: false }).limit(300)), refetchInterval: 15_000 });
export const commentsQuery = queryOptions({ queryKey: ["chore-comments"], queryFn: async () => unwrap(await supabase.from("chore_comments").select("*").order("created_at", { ascending: false }).limit(500)), refetchInterval: 15_000 });
export const completionNamesQuery = queryOptions({ queryKey: ["completion-names"], queryFn: async () => unwrap(await supabase.from("chore_completions").select("chore_id,user_id,completed_by_name,completed_at").is("undone_at", null).order("completed_at", { ascending: false }).limit(500)), refetchInterval: 15_000 });
export const invitesQuery = queryOptions({ queryKey: ["invites"], queryFn: async () => unwrap(await supabase.from("household_invites").select("*").is("accepted_at", null).order("created_at", { ascending: false }).limit(100)) });
