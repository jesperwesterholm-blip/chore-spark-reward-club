import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/lib/language";
import { canEditFamilyProfile, roleLabel } from "@/lib/family";
import { invitesQuery, useFamily } from "./data";

export function FamilyPanel() {
  const { t } = useLanguage();
  const family = useFamily();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("");
  const [age, setAge] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("child");
  const [token, setToken] = useState("");
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const invites = useQuery({ ...invitesQuery, enabled: family.isAdmin });
  const target = family.data?.members.find((m) => m.user_id === (editingUserId ?? family.data?.userId));
  const canEdit = !!family.data && !!target && canEditFamilyProfile(family.data.me.role, family.data.userId, target.user_id, target.role);
  const editingOther = !!target && target.user_id !== family.data?.userId;
  useEffect(() => { setName(target?.profile?.display_name ?? ""); setRelation(target?.profile?.family_relation ?? ""); setAge(target?.profile?.age == null ? "" : String(target.profile.age)); }, [target?.user_id, target?.profile?.display_name, target?.profile?.family_relation, target?.profile?.age]);
  useEffect(() => { setToken(new URLSearchParams(window.location.search).get("invite") ?? sessionStorage.getItem("household-invite") ?? ""); }, []);
  const save = useMutation({
    mutationFn: async () => {
      if (!family.data || !target || !canEdit) throw new Error("Only administrators can edit child profiles");
      const { error } = await supabase.from("family_profiles").upsert({ user_id: target.user_id, display_name: name.trim(), family_relation: relation.trim(), age: age === "" ? null : Number(age) });
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["family"] }); toast.success(t("Profile saved")); }, onError: (e) => toast.error(t(e.message)),
  });
  const invite = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc("create_household_invite", { _email: email, _role: role }); if (error) throw error; },
    onSuccess: () => { setEmail(""); qc.invalidateQueries({ queryKey: ["invites"] }); toast.success(t("Invitation ready to share")); }, onError: (e) => toast.error(t(e.message)),
  });
  const join = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc("join_household", { _token: token.trim(), _name: name, _relation: relation }); if (error) throw error; },
    onSuccess: async () => {
      sessionStorage.removeItem("household-invite"); setToken("");
      const url = new URL(window.location.href); url.searchParams.delete("invite"); window.history.replaceState(null, "", url);
      await qc.resetQueries(); toast.success(t("You joined the household"));
    }, onError: (e) => toast.error(t(e.message)),
  });
  const changeRole = useMutation({
    mutationFn: async ({ userId, role: newRole }: { userId: string; role: string }) => { const { error } = await supabase.rpc("set_member_role", { _user_id: userId, _role: newRole }); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["family"] }), onError: (e) => toast.error(t(e.message)),
  });
  const revoke = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.rpc("revoke_household_invite", { _invite_id: id }); if (error) throw error; }, onSuccess: () => qc.invalidateQueries({ queryKey: ["invites"] }), onError: (e) => toast.error(t(e.message)) });
  const selectClass = "h-10 min-w-0 rounded-md border bg-background px-3 text-sm";
  return <section className="space-y-5 border-b pb-6">
    <h3 className="flex items-center gap-2 text-lg font-semibold"><Users className="size-5 text-primary" />{t("Family members")}</h3>
    {editingOther && <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="break-words font-medium">{t("Edit profile")}: {target?.profile?.display_name || t("Child")}</h4><Button variant="ghost" onClick={() => setEditingUserId(null)}>{t("Your profile")}</Button></div>}
    <form className="grid gap-3 sm:grid-cols-2 sm:items-end" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <div className="space-y-1"><Label htmlFor="family-name">{t(editingOther ? "Name" : "Your name")}</Label><Input id="family-name" disabled={!canEdit} required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="space-y-1"><Label htmlFor="family-relation">{t("Who are you in the family?")}</Label><Input id="family-relation" disabled={!canEdit} required maxLength={80} placeholder={t("e.g. Parent, partner, daughter") } value={relation} onChange={(e) => setRelation(e.target.value)} /></div>
      <div className="space-y-1"><Label htmlFor="family-age">{t("Age (optional)")}</Label><Input id="family-age" disabled={!canEdit} type="number" min={0} max={120} step={1} value={age} onChange={(e) => setAge(e.target.value)} /></div>
      <div className="space-y-1"><Label htmlFor="account-type">{t("Account type")}</Label><Input id="account-type" readOnly value={t(roleLabel(target?.role ?? "child"))} /></div>
      <Button type="submit" disabled={save.isPending || !canEdit}>{t("Save profile")}</Button>
      {!canEdit && <p className="text-sm text-muted-foreground sm:col-span-2">{t("Only administrators can edit child profiles")}</p>}
    </form>
    <ul className="divide-y">
      {family.data?.members.map((m) => <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="min-w-0"><p className="break-words font-medium">{m.profile?.display_name || t("Family member")}{m.user_id === family.data?.userId ? ` · ${t("You")}` : ""}</p><p className="break-words text-sm text-muted-foreground">{m.profile?.family_relation}{m.profile?.age != null ? ` · ${t("{age} years", { age: m.profile.age })}` : ""}</p></div>
        {family.isAdmin && m.role === "child" && <Button variant="outline" size="sm" onClick={() => setEditingUserId(m.user_id)}>{t("Edit profile")}</Button>}
        {family.isAdmin && m.role !== "child" ? <select aria-label={t("Role for {name}", { name: m.profile?.display_name || t("Family member") })} className={selectClass} value={m.role} disabled={changeRole.isPending} onChange={(e) => changeRole.mutate({ userId: m.user_id, role: e.target.value })}><option value="adult">{t("Adult")}</option><option value="admin">{t("Administrator")}</option></select> : <Badge variant="secondary">{t(roleLabel(m.role))}</Badge>}
      </li>)}
    </ul>
    {family.isAdmin && <div className="space-y-3">
      <h4 className="font-medium">{t("Invite a family member")}</h4>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); invite.mutate(); }}>
        <div className="min-w-0 flex-1 basis-48 space-y-1"><Label htmlFor="invite-email">{t("Email")}</Label><Input id="invite-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <select aria-label={t("Invitation role")} className={selectClass} value={role} onChange={(e) => setRole(e.target.value)}><option value="child">{t("Child")}</option><option value="adult">{t("Adult")}</option></select>
        <Button type="submit" disabled={invite.isPending}><UserPlus />{t("Create invitation")}</Button>
      </form>
      {invites.data?.filter((i) => new Date(i.expires_at) > new Date()).map((i) => <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"><div className="min-w-0"><p className="break-all font-medium">{i.email}</p><p className="text-muted-foreground">{t(roleLabel(i.role))} · {t("Expires {date}", { date: new Date(i.expires_at).toLocaleDateString() })}</p></div><div className="flex flex-wrap gap-1"><Button variant="outline" size="sm" onClick={async () => { try { await navigator.clipboard.writeText(`${window.location.origin}/?tab=household&invite=${i.token}`); toast.success(t("Invitation link copied")); } catch { toast.error(t("Could not copy the link")); } }}><Copy />{t("Copy invitation link")}</Button><Button variant="ghost" size="icon" title={t("Revoke invitation")} aria-label={t("Revoke invitation")} disabled={revoke.isPending} onClick={() => revoke.mutate(i.id)}><X /></Button></div></div>)}
    </div>}
    {family.data?.me.role !== "child" && !editingOther && <form className="space-y-3 border-t pt-4" onSubmit={(e) => { e.preventDefault(); join.mutate(); }}>
      <h4 className="font-medium">{t("Join a household")}</h4>
      <div className="space-y-1"><Label htmlFor="invite-code">{t("Invitation code")}</Label><Input id="invite-code" required value={token} onChange={(e) => { const raw = e.target.value; try { setToken(new URL(raw).searchParams.get("invite") ?? raw); } catch { setToken(raw); } }} /></div>
      <Button variant="outline" type="submit" disabled={join.isPending || !name.trim() || !relation.trim() || !token.trim()}><Users />{t("Join household")}</Button>
    </form>}
  </section>;
}