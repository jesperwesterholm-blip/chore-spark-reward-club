import { describe, expect, it } from "vitest";
import { checkedChoreTranslations, choreLabelCacheKey, choreTranslationInput } from "@/lib/chore-labels";

describe("chore translation identity", () => {
  it("keeps custom originals as keys without modifying the input", () => {
    const names = ["Clean Juno's desk", "Damma hyllan"];
    const copy = [...names];
    const labels = checkedChoreTranslations(names, { translations: [
      { original: "Damma hyllan", translated: "Dust the shelf" },
      { original: "Clean Juno's desk", translated: "Städa Junos skrivbord" },
    ] });
    expect(Object.keys(labels)).toEqual(names);
    expect(names).toEqual(copy);
  });
  it("rejects missing, invented and empty translations rather than caching incomplete results", () => {
    expect(() => checkedChoreTranslations(["A", "B"], { translations: [{ original: "A", translated: "a" }] })).toThrow();
    expect(() => checkedChoreTranslations(["A"], { translations: [{ original: "B", translated: "b" }] })).toThrow();
    expect(() => checkedChoreTranslations(["A"], { translations: [{ original: "A", translated: " " }] })).toThrow();
  });
  it("isolates cached translations by person and target language", () => {
    expect(choreLabelCacheKey("parent", "sv")).not.toBe(choreLabelCacheKey("child", "sv"));
    expect(choreLabelCacheKey("parent", "sv")).not.toBe(choreLabelCacheKey("parent", "en"));
  });
  it("accepts mixed-language input but rejects an empty translation request", () => {
    expect(choreTranslationInput.safeParse({ texts: ["Clean the bathroom", "Damma möbler"], response_language: "Svenska" }).success).toBe(true);
    expect(choreTranslationInput.safeParse({ texts: [], response_language: "Svenska" }).success).toBe(false);
  });
});