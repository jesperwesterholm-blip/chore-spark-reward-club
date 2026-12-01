export type FamilyRole = "admin" | "adult" | "child";
export const canManageTasks = (role: string | null | undefined) => role === "admin" || role === "adult";
export const canManageHousehold = (role: string | null | undefined) => role === "admin";
export const canEditFamilyProfile = (actorRole: string | null | undefined, actorId: string, targetId: string, targetRole: string | null | undefined) =>
  targetRole === "child" ? actorRole === "admin" : actorId === targetId && (actorRole === "admin" || actorRole === "adult");
export const canSubmitAssignment = (role: string | null | undefined, assignee: string, userId: string, status: string) => role === "child" && assignee === userId && (status === "assigned" || status === "returned");
export const roleLabel = (role: string) => role === "admin" ? "Administrator" : role === "adult" ? "Adult" : "Child";

export type TaskComment = { id: string; author: string; body: string; at: string | null };

type StoredChoreComment = { id: string; author_name: string; body: string; created_at: string };

type AssignmentComments = {
  id: string;
  comment: string;
  review_comment: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  assigned_to: string;
  reviewed_by: string | null;
};

const noteEntry = (assignment: AssignmentComments, field: "comment" | "review_comment", author: string, at: string | null): TaskComment | null => {
  const body = assignment[field].trim();
  return body ? { id: `${assignment.id}-${field}`, author, body, at } : null;
};

// Every note a task carries: household comments plus the child's submission note
// and the adult's approval/return note, oldest first.
export const taskComments = (
  stored: readonly StoredChoreComment[],
  active: AssignmentComments | null | undefined,
  approved: AssignmentComments | null | undefined,
  nameOf: (id: string | null) => string,
): TaskComment[] => {
  const entries: TaskComment[] = stored.map((c) => ({ id: c.id, author: c.author_name, body: c.body, at: c.created_at }));
  for (const assignment of [active, approved]) {
    if (!assignment) continue;
    const submission = noteEntry(assignment, "comment", nameOf(assignment.assigned_to), assignment.submitted_at);
    const review = noteEntry(assignment, "review_comment", nameOf(assignment.reviewed_by), assignment.reviewed_at ?? assignment.submitted_at);
    if (submission) entries.push(submission);
    if (review) entries.push(review);
  }
  return entries.sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));
};