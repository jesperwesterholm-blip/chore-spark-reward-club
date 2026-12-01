import { describe, expect, it } from "vitest";
import { validPrice } from "@/lib/pricing";
describe("AI pricing", () => {
  it("uses the AI amount rather than a fixed custom chore or reward price", () => {
    expect(validPrice({ amount: 37, reason: "Relative to this household's rewards" })).toBe(37);
  });
  it("rejects nonpositive or fractional prices before saving", () => {
    for (const amount of [0, -1, 1.5, NaN]) expect(() => validPrice({ amount, reason: "" })).toThrow();
  });
});