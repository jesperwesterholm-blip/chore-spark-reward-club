export type PriceResult = { amount: number; reason: string };
export function validPrice(result: PriceResult): number {
  if (!Number.isSafeInteger(result.amount) || result.amount < 1) throw new Error("The assistant returned invalid points. Please try again.");
  return result.amount;
}