export function householdInviteToken(...candidates: unknown[]): string | null {
  return candidates.find((value): value is string => typeof value === "string" && /^[a-f0-9-]{72}$/.test(value)) ?? null;
}