import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { runAssistant } from "./assistant.server";
import { canManageTasks } from "./family";
import { choreTranslationInput } from "./chore-labels";
import { translateChoreText } from "./chore-translation.server";

export const askAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        mode: z.enum(["starter", "balance", "now", "home", "event", "price", "rooms", "rewards", "translate"]),
        context: z.string().max(20000),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: role, error } = await context.supabase.rpc("my_household_role");
    if (error || !role) throw new Error("Household not found");
    if (data.mode === "translate") {
      const input = choreTranslationInput.parse(JSON.parse(data.context));
      return translateChoreText(input);
    }
    if (data.mode === "rewards") {
      const input = z.object({ response_language: z.string(), target_user_id: z.string().uuid().optional() }).parse(JSON.parse(data.context));
      const targetId = role === "admin" ? input.target_user_id ?? context.userId : context.userId;
      const { data: member, error: memberError } = await context.supabase.from("household_members").select("role").eq("user_id", targetId).maybeSingle();
      if (memberError || !member) throw new Error("Choose a profile in this household");
      const [profile, chores, rewards, history] = await Promise.all([
        context.supabase.from("family_profiles").select("display_name,age").eq("user_id", targetId).maybeSingle(),
        context.supabase.from("chores").select("name,points,minutes").eq("archived", false).limit(500),
        context.supabase.from("rewards").select("name,cost").eq("archived", false).eq("beneficiary_id", targetId).limit(300),
        context.supabase.from("redemptions").select("reward_name,cost,redeemed_at").eq("user_id", targetId).order("redeemed_at", { ascending: false }).limit(100),
      ]);
      if (profile.error || chores.error || rewards.error || history.error) throw new Error("Could not load reward preferences");
      return runAssistant("rewards", JSON.stringify({ ...input, requester: { name: profile.data?.display_name ?? "Family member", account_type: member.role, age: profile.data?.age ?? null }, existing_rewards: rewards.data, chore_economy: chores.data, personal_reward_history: history.data }));
    }
    if (data.mode === "price" && role === "child") {
      const input = z.object({ kind: z.literal("reward"), new_item: z.object({ name: z.string().trim().min(1).max(120) }), response_language: z.string() }).parse(JSON.parse(data.context));
      const [chores, rewards] = await Promise.all([
        context.supabase.from("chores").select("name,points,minutes").eq("archived", false).limit(500),
        context.supabase.from("rewards").select("name,cost").eq("archived", false).or(`beneficiary_id.is.null,beneficiary_id.eq.${context.userId}`).limit(300),
      ]);
      if (chores.error || rewards.error) throw new Error("Could not load household prices");
      return runAssistant("price", JSON.stringify({ ...input, chores: chores.data, rewards: rewards.data }));
    }
    if (!canManageTasks(role)) throw new Error("Only adults can use the household assistant");
    if (data.mode === "balance" && role !== "admin") throw new Error("Only administrators can change reward prices");
    return runAssistant(data.mode, data.context);
  });
