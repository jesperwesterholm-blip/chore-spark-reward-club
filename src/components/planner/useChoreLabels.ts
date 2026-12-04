import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { askAssistant } from "@/lib/assistant.functions";
import { LANGUAGES, useLanguage } from "@/lib/language";
import { checkedChoreTranslations, choreLabelCacheKey, knownChoreLabel } from "@/lib/chore-labels";
import { choresQuery, remindersQuery, useFamily } from "./data";

export function useChoreLabels(extra: readonly string[] = []) {
  const { language } = useLanguage();
  const family = useFamily();
  const chores = useQuery(choresQuery);
  const reminders = useQuery(remindersQuery);
  const ask = useServerFn(askAssistant);
  const userId = family.data?.userId ?? "";
  const texts = [...new Set([
    ...(chores.data ?? []).flatMap((chore) => [chore.name, chore.follow_up ?? ""]),
    ...(reminders.data ?? []).flatMap((reminder) => [reminder.chore_name, reminder.reminder_label ?? ""]),
    ...extra,
  ].filter((text) => text.trim().length > 0))].sort();
  const query = useQuery({
    queryKey: ["chore-labels", userId, language, texts],
    enabled: Boolean(userId) && chores.isSuccess && reminders.isSuccess && texts.length > 0,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const key = choreLabelCacheKey(userId, language);
      let cached: Record<string, string> = {};
      try { cached = z.record(z.string(), z.string()).parse(JSON.parse(localStorage.getItem(key) ?? "{}")); } catch { /* Storage is optional. */ }
      const labels: Record<string, string> = {};
      for (const text of texts) {
        const known = knownChoreLabel(text, language) ?? cached[text];
        if (known) labels[text] = known;
      }
      const missing = texts.filter((text) => !labels[text]);
      for (let offset = 0; offset < missing.length; offset += 40) {
        const batch = missing.slice(offset, offset + 40);
        const result = await ask({ data: { mode: "translate", context: JSON.stringify({ texts: batch, response_language: LANGUAGES[language] }) } });
        if (!result.ok) throw new Error(result.error);
        Object.assign(labels, checkedChoreTranslations(batch, JSON.parse(result.json)));
        try { localStorage.setItem(key, JSON.stringify({ ...cached, ...labels })); } catch { /* Storage is optional. */ }
      }
      return labels;
    },
  });
  return {
    label: (text: string) => query.data?.[text] ?? knownChoreLabel(text, language) ?? text,
    isTranslating: query.isFetching,
    error: query.error,
    retry: () => { void query.refetch(); },
  };
}