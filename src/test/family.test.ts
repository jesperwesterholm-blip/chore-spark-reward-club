import { describe, expect, it } from "vitest";
import { canEditFamilyProfile, canManageHousehold, canManageTasks, canSubmitAssignment, taskComments } from "@/lib/family";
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
describe("task comment thread", () => {
  const assignment = (over: Partial<{ id: string; comment: string; review_comment: string; submitted_at: string | null; reviewed_at: string | null; assigned_to: string; reviewed_by: string | null }>) => ({
    id: "a1", comment: "", review_comment: "", submitted_at: null, reviewed_at: null, assigned_to: "kid-1", reviewed_by: null, ...over,
  });
  const names = (id: string | null) => (id === "kid-1" ? "Elsa" : id === "parent-1" ? "Jesper" : "Family member");
  it("counts the adult's approval comment", () => {
    const approved = assignment({ comment: "Rummet är städat", review_comment: "Bra gjort!", submitted_at: "2026-12-01T10:00:00Z", reviewed_at: "2026-12-01T10:05:00Z", reviewed_by: "parent-1" });
    const thread = taskComments([], null, approved, names);
    expect(thread.map((c) => c.author)).toEqual(["Elsa", "Jesper"]);
    expect(thread.map((c) => c.body)).toEqual(["Rummet är städat", "Bra gjort!"]);
  });
  it("counts a submitted note that is still awaiting approval", () => {
    const submitted = assignment({ comment: "Jag är klar", submitted_at: "2026-12-01T09:00:00Z" });
    expect(taskComments([], submitted, null, names).map((c) => c.body)).toEqual(["Jag är klar"]);
  });
  it("counts a return note on a returned task", () => {
    const returned = assignment({ comment: "Jag är klar", review_comment: "Gör rent fönstret igen", submitted_at: "2026-12-01T09:00:00Z", reviewed_at: "2026-12-01T09:30:00Z", reviewed_by: "parent-1" });
    expect(taskComments([], returned, null, names).map((c) => c.author)).toEqual(["Elsa", "Jesper"]);
  });
  it("keeps household comments and approval notes together in time order", () => {
    const stored = [{ id: "c1", author_name: "Maria", body: "Jag tar den", created_at: "2026-12-01T08:00:00Z" }];
    const approved = assignment({ comment: "Klart", review_comment: "Tack!", submitted_at: "2026-12-01T10:00:00Z", reviewed_at: "2026-12-01T10:05:00Z", reviewed_by: "parent-1" });
    expect(taskComments(stored, null, approved, names).map((c) => c.body)).toEqual(["Jag tar den", "Klart", "Tack!"]);
  });
  it("ignores empty submission and review notes", () => {
    expect(taskComments([], assignment({}), null, names)).toEqual([]);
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