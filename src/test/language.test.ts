import { describe, expect, it } from "vitest";
import { resolveLanguage } from "@/lib/language";
describe("language preferences", () => {
  it("restores each supported language choice", () => {
    for (const language of ["en", "sv", "es", "fr", "de"]) expect(resolveLanguage(language)).toBe(language);
  });
  it("uses English for missing or unsupported saved preferences", () => {
    expect(resolveLanguage(null)).toBe("en");
    expect(resolveLanguage("unsupported")).toBe("en");
  });
});