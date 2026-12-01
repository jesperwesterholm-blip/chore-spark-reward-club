import { describe, expect, it } from "vitest";
import { householdInviteToken } from "@/lib/invitations";

describe("household invitation continuity", () => {
  const token = "12345678-1234-1234-1234-123456789012".repeat(2);
  it("restores the invitation from signup metadata after email verification", () => {
    expect(householdInviteToken(null, null, token)).toBe(token);
  });
  it("prefers the invitation link over a previous saved invitation", () => {
    const other = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa".repeat(2);
    expect(householdInviteToken(token, other)).toBe(token);
    expect(householdInviteToken("https://untrusted.example", token)).toBe(token);
  });
});