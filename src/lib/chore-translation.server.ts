import { checkedChoreTranslations, choreTranslationInput } from "./chore-labels";
import type { z } from "zod";

export async function translateChoreText(input: z.infer<typeof choreTranslationInput>) {
  try {
    const apiKey = process.env["GEMINI_API_KEY"];
    if (!apiKey) throw new Error("GEMINI_API_KEY missing");

    const prompt = `Translate every string in texts into ${input.response_language}, detecting the original language for each string independently. These are household chore names, follow-up actions or short explanations. Preserve meaning, personal names, numbers and durations. If already in the target language, keep it unchanged. Return ONLY valid JSON matching {"translations":[{"original":"...","translated":"..."}]}. Input: ${JSON.stringify(input)}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }
    );

    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const labels = checkedChoreTranslations(input.texts, JSON.parse(text));

    return {
      ok: true as const,
      json: JSON.stringify({
        translations: input.texts.map((original) => ({ original, translated: labels[original] })),
      }),
    };
  } catch (error) {
    console.error("Chore translation failed:", error);
    return { ok: false as const, error: "Some chore names could not be translated. Please try again." };
  }
}
