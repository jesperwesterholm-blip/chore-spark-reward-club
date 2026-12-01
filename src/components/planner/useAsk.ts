import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { askAssistant } from "@/lib/assistant.functions";

type Mode = "starter" | "balance" | "now" | "home" | "event";

export function useAsk<T>(mode: Mode) {
  const ask = useServerFn(askAssistant);
  return useMutation({
    mutationFn: async (context: unknown): Promise<T> => {
      const r = await ask({ data: { mode, context: JSON.stringify(context) } });
      if (!r.ok) throw new Error(r.error);
      return JSON.parse(r.json) as T;
    },
    onError: (e) => toast.error(e.message),
  });
}

export type Suggestion = { chore_id: string; name: string; minutes: number; reason: string };
export type NowResult = { message: string; suggestions: Suggestion[]; reminders: string[] };
