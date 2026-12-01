export type FamilyRole = "admin" | "adult" | "child";
export const canManageTasks = (role: string | null | undefined) => role === "admin" || role === "adult";
export const canManageHousehold = (role: string | null | undefined) => role === "admin";
export const canSubmitAssignment = (role: string | null | undefined, assignee: string, userId: string, status: string) => role === "child" && assignee === userId && (status === "assigned" || status === "returned");
export const roleLabel = (role: string) => role === "admin" ? "Administrator" : role === "adult" ? "Adult" : "Child";