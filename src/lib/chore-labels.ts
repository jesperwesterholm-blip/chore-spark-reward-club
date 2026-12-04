import { z } from "zod";
import { translations } from "./translations";
import type { Language } from "./language";

export const choreTranslationInput = z.object({
  response_language: z.enum(["English", "Svenska", "Español", "Français", "Deutsch"]),
  texts: z.array(z.string().min(1).max(1000)).min(1).max(40),
});
export const choreTranslationResult = z.object({
  translations: z.array(z.object({ original: z.string(), translated: z.string().trim().min(1).max(1500) })),
});
const normalize = (text: string) => text.trim().normalize("NFC").toLocaleLowerCase();

export function knownChoreLabel(text: string, language: Language): string | undefined {
  const normalized = normalize(text);
  const match = Object.entries(translations).find(([english, others]) =>
    [english, ...others].some((label) => normalize(label) === normalized),
  );
  if (!match) return undefined;
  const [english, others] = match;
  return language === "en" ? english : others[{ sv: 0, es: 1, fr: 2, de: 3 }[language]];
}

export function checkedChoreTranslations(texts: readonly string[], result: unknown): Record<string, string> {
  const parsed = choreTranslationResult.parse(result);
  const entries = new Map(parsed.translations.map((entry) => [entry.original, entry.translated]));
  if (entries.size !== texts.length || texts.some((text) => !entries.has(text))) {
    throw new Error("Some chore names could not be translated. Please try again.");
  }
  return Object.fromEntries(texts.map((text) => [text, entries.get(text) ?? text]));
}

export const choreLabelCacheKey = (userId: string, language: Language) => `planner-chore-labels-v1:${userId}:${language}`;