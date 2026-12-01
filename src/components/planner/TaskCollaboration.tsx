import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Camera, ImagePlus, MessageSquare, Send, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/lib/language";
import { canSubmitAssignment, taskComments } from "@/lib/family";
import { assignmentsQuery, commentsQuery, useFamily, type Chore } from "./data";

export function TaskCollaboration({ chore, completed }: { chore: Chore; completed: boolean }) {
  const { t, language } = useLanguage();
  const family = useFamily();
  const qc = useQueryClient();
  const assignments = useQuery(assignmentsQuery);
  const comments = useQuery(commentsQuery);
  const assignment = assignments.data?.find((a) => a.chore_id === chore.id && a.status !== "approved");
  const latestApproved = assignments.data?.find((a) => a.chore_id === chore.id && a.status === "approved");
  const [showComments, setShowComments] = useState(false);
  const [showSubmit, setShowSubmit] = useState(false);
  const [body, setBody] = useState("");
  const [proof, setProof] = useState("");
  const [review, setReview] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const albumInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const [child, setChild] = useState("");
  const thread = taskComments((comments.data ?? []).filter((c) => c.chore_id === chore.id), assignment, latestApproved, family.nameOf);
  const refresh = () => Promise.all(["chores", "assignments", "balance", "history", "reminders", "completion-names", "chore-comments"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
  const photoPath = assignment?.photo_path ?? (completed ? latestApproved?.photo_path : null);
  const photo = useQuery({ queryKey: ["evidence", photoPath], enabled: Boolean(photoPath) && (showSubmit || assignment?.status === "submitted" || completed), staleTime: 240_000,
    queryFn: async () => { if (!photoPath) return null; const { data, error } = await supabase.storage.from("chore-evidence").createSignedUrl(photoPath, 300); if (error) throw error; return data.signedUrl; },
  });
  const action = useMutation({
    mutationFn: async ({ kind, approve }: { kind: "claim" | "assign" | "comment" | "submit" | "review" | "cancel"; approve?: boolean }) => {
      let error: { message: string } | null = null;
      if (kind === "claim") ({ error } = await supabase.rpc("claim_chore", { _chore_id: chore.id, _claim: chore.claimed_by !== family.data?.userId }));
      if (kind === "assign") ({ error } = await supabase.rpc("assign_chore", { _chore_id: chore.id, _user_id: child }));
      if (kind === "comment") ({ error } = await supabase.rpc("comment_on_chore", { _chore_id: chore.id, _body: body }));
      if (kind === "review" && assignment) ({ error } = await supabase.rpc("review_chore", { _assignment_id: assignment.id, _approve: approve === true, _comment: review }));
      if (kind === "cancel" && assignment) ({ error } = await supabase.rpc("cancel_chore_assignment", { _assignment_id: assignment.id }));
      if (kind === "submit" && assignment && family.data) {
        let path: string | null = null;
        if (file) {
          if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error(t("Choose a JPG, PNG or WebP photo under 5 MB"));
          path = `${family.data.userId}/${assignment.id}/${crypto.randomUUID()}`;
          const upload = await supabase.storage.from("chore-evidence").upload(path, file, { contentType: file.type });
          if (upload.error) throw upload.error;
        }
        ({ error } = await supabase.rpc("submit_chore", { _assignment_id: assignment.id, _comment: proof.trim() || t("Done"), ...(path ? { _photo_path: path } : {}) }));
      }
      if (error) throw new Error(error.message);
      return kind;
    },
    onSuccess: async (kind) => { await refresh(); if (kind === "assign") { toast.success(t("Assigned to {name}", { name: family.nameOf(child) })); setChild(""); } if (kind === "comment") setBody(""); if (kind === "submit") { setShowSubmit(false); setFile(null); toast.success(t("Sent for adult approval")); } },
    onError: (e) => toast.error(t(e.message)),
  });
  const editable = family.canManage || assignments.data?.some((a) => a.chore_id === chore.id && a.assigned_to === family.data?.userId);
  const children = family.data?.members.filter((m) => m.role === "child") ?? [];
  const canSubmit = Boolean(assignment && family.data && canSubmitAssignment(family.data.me.role, assignment.assigned_to, family.data.userId, assignment.status));
  const choosePhoto = (selected: File | null) => {
    if (selected && (!["image/jpeg", "image/png", "image/webp"].includes(selected.type) || selected.size > 5 * 1024 * 1024)) { toast.error(t("Choose a JPG, PNG or WebP photo under 5 MB")); return; }
    setFile(selected);
  };
  return <div className="col-span-2 space-y-3 border-t pt-3">
    {chore.claimed_by && !completed && <p className="flex items-center gap-2 break-words text-sm font-medium text-primary"><UserCheck className="size-4 shrink-0" />{t("{name} is taking this", { name: family.nameOf(chore.claimed_by) })}</p>}
    <div className="flex flex-wrap items-center gap-2">
      {family.canManage && !completed && !assignment && <Button variant={chore.claimed_by === family.data?.userId ? "secondary" : "outline"} size="sm" disabled={action.isPending || Boolean(chore.claimed_by && chore.claimed_by !== family.data?.userId)} onClick={() => action.mutate({ kind: "claim" })}><UserCheck />{t(chore.claimed_by === family.data?.userId ? "Release task" : "I'll do it")}</Button>}
      {family.canManage && !completed && !assignment && !chore.claimed_by && children.length > 0 && <div className="flex max-w-full flex-wrap gap-2"><select aria-label={t("Assign {name} to", { name: chore.name })} className="h-9 min-w-0 max-w-full rounded-md border bg-background px-2 text-sm" value={child} onChange={(e) => setChild(e.target.value)}><option value="">{t("Choose child")}</option>{children.map((m) => <option key={m.user_id} value={m.user_id}>{m.profile?.display_name || t("Family member")}</option>)}</select><Button size="sm" variant="outline" disabled={!child || action.isPending} onClick={() => action.mutate({ kind: "assign" })}>{t("Confirm assignment")}</Button></div>}
      <Button variant="ghost" size="sm" aria-expanded={showComments} onClick={() => setShowComments(!showComments)}><MessageSquare />{t("Comments")} ({thread.length})</Button>
    </div>
    {assignment && <div className="space-y-3">
      <p className="flex flex-wrap items-center gap-2 text-sm"><span>{t("Assigned to {name}", { name: family.nameOf(assignment.assigned_to) })}</span><Badge variant="secondary">{t(assignment.status === "submitted" ? "Awaiting approval" : assignment.status === "returned" ? "Needs another look" : "Assigned")}</Badge><span className="text-muted-foreground">⭐ {assignment.points} {t("pts")}</span></p>
      {assignment.review_comment && <p className="break-words text-sm text-muted-foreground">{t("Adult's comment")}: {assignment.review_comment}</p>}
      {family.canManage && <Button variant="ghost" size="sm" disabled={action.isPending} onClick={() => action.mutate({ kind: "cancel" })}><X />{t("Cancel assignment")}</Button>}
      {assignment.status === "submitted" && <>
        {assignment.comment && <p className="whitespace-pre-wrap break-words text-sm">{assignment.comment}</p>}
        {photo.data && <img src={photo.data} alt={t("Photo submitted by {name}", { name: family.nameOf(assignment.assigned_to) })} className="max-h-64 max-w-full rounded-lg object-contain" />}
        {photo.isError && <p className="text-sm text-destructive">{t("Photo could not be loaded")}</p>}
        {family.canManage && <div className="space-y-2"><Label htmlFor={`review-${assignment.id}`}>{t("Adult's comment")}</Label><Textarea id={`review-${assignment.id}`} maxLength={2000} value={review} onChange={(e) => setReview(e.target.value)} /><div className="flex flex-wrap gap-2"><Button disabled={action.isPending} onClick={() => action.mutate({ kind: "review", approve: true })}><Check />{t("Approve and award {points} points", { points: assignment.points })}</Button><Button variant="outline" disabled={action.isPending} onClick={() => action.mutate({ kind: "review", approve: false })}><X />{t("Return for another try")}</Button></div></div>}
      </>}
      {canSubmit && <>
        <div className="flex flex-wrap gap-2"><Button disabled={action.isPending} onClick={() => action.mutate({ kind: "submit" })}><Check />{action.isPending ? t("Sending…") : t("Done")}</Button><Button variant="outline" size="sm" onClick={() => setShowSubmit(!showSubmit)}><Camera />{t("Add photo or comment")}</Button></div>
        {(showSubmit || showComments) && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); action.mutate({ kind: "submit" }); }}><div className="space-y-1"><Label htmlFor={`proof-${assignment.id}`}>{t("Comment (optional)")}</Label><Textarea id={`proof-${assignment.id}`} value={proof} placeholder={t("Done")} maxLength={2000} onChange={(e) => setProof(e.target.value)} /></div><div className="space-y-2"><p className="text-sm font-medium">{t("Photo (optional)")}</p><input ref={cameraInput} type="file" className="hidden" aria-label={t("Take photo")} accept="image/*" capture="environment" onChange={(e) => choosePhoto(e.target.files?.[0] ?? null)} /><input ref={albumInput} type="file" className="hidden" aria-label={t("Choose from album")} accept="image/jpeg,image/png,image/webp" onChange={(e) => choosePhoto(e.target.files?.[0] ?? null)} /><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" onClick={() => cameraInput.current?.click()}><Camera />{t("Take photo")}</Button><Button type="button" variant="outline" size="sm" onClick={() => albumInput.current?.click()}><ImagePlus />{t("Choose from album")}</Button>{file && <Button type="button" variant="ghost" size="sm" onClick={() => setFile(null)}><X />{t("Remove photo")}</Button>}</div>{preview && <img src={preview} alt={t("Selected photo")} className="max-h-48 max-w-full rounded-lg object-contain" />}</div><Button type="submit" disabled={action.isPending}><Send />{action.isPending ? t("Sending…") : t("Send for approval")}</Button></form>}
      </>}
    </div>}
    {completed && latestApproved?.comment && <p className="break-words text-sm text-muted-foreground">{latestApproved.comment}</p>}
    {completed && latestApproved?.review_comment && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground"><span className="font-medium">{t("Adult's comment")}{latestApproved.reviewed_by ? ` · ${family.nameOf(latestApproved.reviewed_by)}` : ""}:</span> {latestApproved.review_comment}</p>}
    {completed && photo.data && <img src={photo.data} alt={t("Completed task photo")} className="max-h-48 max-w-full rounded-lg object-contain" />}
    {showComments && <div className="space-y-3">
      {thread.map((c) => <div key={c.id} className="border-l-2 border-primary/30 pl-3 text-sm"><p className="break-words font-medium">{c.author} {c.at && <span className="text-xs font-normal text-muted-foreground">{new Date(c.at).toLocaleString(language)}</span>}</p><p className="whitespace-pre-wrap break-words">{c.body}</p></div>)}
      {thread.length === 0 && <p className="text-sm text-muted-foreground">{t("No comments yet.")}</p>}
      {editable && !canSubmit && <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); action.mutate({ kind: "comment" }); }}><div className="min-w-0 flex-1 space-y-1"><Label htmlFor={`comment-${chore.id}`}>{t("Add a comment")}</Label><Textarea id={`comment-${chore.id}`} required maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} /></div><Button type="submit" size="icon" title={t("Post comment")} aria-label={t("Post comment")} disabled={!body.trim() || action.isPending}><Send /></Button></form>}
    </div>}
  </div>;
}