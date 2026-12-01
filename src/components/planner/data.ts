import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const unwrap = <T,>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
};

export const choresQuery = queryOptions({
  queryKey: ["chores"],
  queryFn: async () =>
    unwrap(await supabase.from("chores").select("*").eq("archived", false).order("created_at")),
});
export const rewardsQuery = queryOptions({
  queryKey: ["rewards"],
  queryFn: async () => unwrap(await supabase.from("rewards").select("*").order("cost")),
});
export const profileQuery = queryOptions({
  queryKey: ["profile"],
  queryFn: async () => {
    await supabase.rpc("seed_household");
    const r = await supabase.from("household_profiles").select("*").maybeSingle();
    if (r.error) throw new Error(r.error.message);
    return r.data;
  },
});
export const availabilityQuery = queryOptions({
  queryKey: ["availability"],
  queryFn: async () =>
    unwrap(await supabase.from("availability").select("*").order("weekday").order("start_time")),
});
export const balanceQuery = queryOptions({
  queryKey: ["balance"],
  queryFn: async () => unwrap(await supabase.rpc("point_balance")),
});
export const remindersQuery = queryOptions({
  queryKey: ["reminders"],
  queryFn: async () => unwrap(await supabase.from("chore_completions").select("id,chore_name,reminder_at,reminder_label,reminder_done_at,undone_at").not("reminder_at", "is", null).is("undone_at", null).is("reminder_done_at", null).order("reminder_at").limit(100)),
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
});

export type Chore = Awaited<ReturnType<typeof choresQuery.queryFn & {}>>[number];
export type Reward = Awaited<ReturnType<typeof rewardsQuery.queryFn & {}>>[number];
