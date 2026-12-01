import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { runAssistant } from "./assistant.server";
import { canManageTasks } from "./family";

export const askAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        mode: z.enum(["starter", "balance", "now", "home", "event", "price", "rooms", "rewards"]),
        context: z.string().max(20000),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: role, error } = await context.supabase.rpc("my_household_role");
    if (error || !role) throw new Error("Household not found");
    // Reward ideas are personal, so a child may ask for their own; every other
    // assistant mode edits or plans the household and stays adults-only.
    if (data.mode !== "rewards" && !canManageTasks(role)) throw new Error("Only adults can use the household assistant");
    return runAssistant(data.mode, data.context);
  });
