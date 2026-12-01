import { describe, expect, it } from "vitest";
import { canEditFamilyProfile, canManageHousehold, canManageTasks, canSubmitAssignment } from "@/lib/family";
import { supportsProgramCycle } from "@/lib/reminders";
describe("family permissions", () => {
  it("only an administrator may edit a child profile", () => {
    expect(canEditFamilyProfile("admin", "parent", "kid", "child")).toBe(true);
    expect(canEditFamilyProfile("adult", "parent", "kid", "child")).toBe(false);
    expect(canEditFamilyProfile("child", "kid", "kid", "child")).toBe(false);
    expect(canEditFamilyProfile(undefined, "kid", "kid", "child")).toBe(false);
  });
  it("adults keep self-editing without editing other adult profiles", () => {
    expect(canEditFamilyProfile("adult", "parent", "parent", "adult")).toBe(true);
    expect(canEditFamilyProfile("admin", "parent", "other", "adult")).toBe(false);
  });
  it("only administrators can change household settings", () => {
    expect(canManageHousehold("admin")).toBe(true);
    expect(canManageHousehold("adult")).toBe(false);
    expect(canManageHousehold("child")).toBe(false);
  });
  it("adults can manage tasks but children cannot", () => {
    expect(canManageTasks("adult")).toBe(true);
    expect(canManageTasks("admin")).toBe(true);
    expect(canManageTasks("child")).toBe(false);
    expect(canManageTasks(undefined)).toBe(false);
  });
  it("a child can submit only their own assigned or returned task", () => {
    expect(canSubmitAssignment("child", "child-1", "child-1", "assigned")).toBe(true);
    expect(canSubmitAssignment("child", "child-1", "child-1", "returned")).toBe(true);
    expect(canSubmitAssignment("child", "child-2", "child-1", "assigned")).toBe(false);
    expect(canSubmitAssignment("child", "child-1", "child-1", "submitted")).toBe(false);
    expect(canSubmitAssignment("adult", "child-1", "child-1", "assigned")).toBe(false);
  });
});
describe("program time", () => {
  it("does not offer a program time for dusting furniture", () => {
    expect(supportsProgramCycle("Damma möbler")).toBe(false);
    expect(supportsProgramCycle("Dust furniture")).toBe(false);
  });
  it("offers appliance cycles but not emptying or hanging follow-ups", () => {
    expect(supportsProgramCycle("Start the dishwasher")).toBe(true);
    expect(supportsProgramCycle("Tvätta kläder")).toBe(true);
    expect(supportsProgramCycle("Empty the dishwasher")).toBe(false);
    expect(supportsProgramCycle("Hang the laundry")).toBe(false);
  });
});