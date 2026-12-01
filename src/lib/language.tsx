import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { translations } from "./translations";

export const LANGUAGES = { en: "English", sv: "Svenska", es: "Español", fr: "Français", de: "Deutsch" } as const;
export type Language = keyof typeof LANGUAGES;
export const resolveLanguage = (value: string | null): Language => value && value in LANGUAGES ? value as Language : "en";
export function translate(language: Language, text: string, values: Record<string, string | number> = {}) {
  const index = { en: -1, sv: 0, es: 1, fr: 2, de: 3 }[language];
  const result = index < 0 ? text : translations[text]?.[index] ?? text;
  return result.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match));
}
const LanguageContext = createContext({ language: "en" as Language, setLanguage: (_language: Language) => {}, t: (text: string, values?: Record<string, string | number>) => translate("en", text, values) });
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, update] = useState<Language>("en");
  useEffect(() => { update(resolveLanguage(localStorage.getItem("planner-language"))); }, []);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const setLanguage = (value: Language) => { localStorage.setItem("planner-language", value); update(value); };
  return <LanguageContext.Provider value={{ language, setLanguage, t: (text, values) => translate(language, text, values) }}>{children}</LanguageContext.Provider>;
}
export const useLanguage = () => useContext(LanguageContext);
export function LanguagePicker() {
  const { language, setLanguage, t } = useLanguage();
  return <label className="flex items-center gap-2 text-sm"><span>{t("Language")}</span><select aria-label={t("Language")} className="h-10 min-w-0 rounded-md border bg-background px-2 text-foreground" value={language} onChange={(event) => setLanguage(resolveLanguage(event.target.value))}>{Object.entries(LANGUAGES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>;
}