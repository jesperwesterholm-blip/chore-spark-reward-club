export type FamilyRole = "admin" | "adult" | "child";
export const canManageTasks = (role: string | null | undefined) => role === "admin" || role === "adult";
export const canManageHousehold = (role: string | null | undefined) => role === "admin";
export const canEditFamilyProfile = (actorRole: string | null | undefined, actorId: string, targetId: string, targetRole: string | null | undefined) =>
  targetRole === "child" ? actorRole === "admin" : actorId === targetId && (actorRole === "admin" || actorRole === "adult");
export const canSubmitAssignment = (role: string | null | undefined, assignee: string, userId: string, status: string) => role === "child" && assignee === userId && (status === "assigned" || status === "returned");
export const roleLabel = (role: string) => role === "admin" ? "Administrator" : role === "adult" ? "Adult" : "Child";