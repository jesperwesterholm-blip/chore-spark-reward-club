import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { askAssistant } from "@/lib/assistant.functions";
import { LANGUAGES, useLanguage } from "@/lib/language";

type Mode = "starter" | "balance" | "now" | "home" | "event" | "price" | "rooms" | "rewards";

export function useAsk<T>(mode: Mode) {
  const { language, t } = useLanguage();
  const ask = useServerFn(askAssistant);
  return useMutation({
    mutationFn: async (context: unknown): Promise<T> => {
      const source = context && typeof context === "object" ? context : {};
      const r = await ask({ data: { mode, context: JSON.stringify({ ...source, response_language: LANGUAGES[language] }) } });
      if (!r.ok) throw new Error(r.error);
      return JSON.parse(r.json) as T;
    },
    onError: (e) => toast.error(t(e.message)),
  });
}

export type Suggestion = { chore_id: string; name: string; minutes: number; reason: string };
export type NowResult = { message: string; suggestions: Suggestion[]; reminders: string[] };
