import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { runAssistant } from "./assistant.server";

export const askAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        mode: z.enum(["starter", "balance", "now", "home", "event", "price", "rooms"]),
        context: z.string().max(20000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => runAssistant(data.mode, data.context));
