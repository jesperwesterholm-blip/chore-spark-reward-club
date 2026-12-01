import { RewardProposals } from "./RewardProposals";
import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { rewardDisplayName } from "@/lib/reward-options";
import { useLanguage } from "@/lib/language";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Gift, Plus, Scale, Sparkles, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { validPrice } from "@/lib/pricing";
import { roleLabel } from "@/lib/family";
import { availabilityQuery, balanceQuery, choresQuery, historyQuery, profileQuery, rewardsForProfileQuery, childRedemptionsQuery, useFamily } from "./data";
import { householdContext, rewardRequester, rewardSuggestionContext } from "./context";
import { useAsk } from "./useAsk";

type Balance = { chores: { id: string; points: number }[]; rewards: { id: string; cost: number }[]; note: string };
type RewardIdeas = { note: string; rewards: { name: string; cost: number; reason: string }[] };

export function RewardsTab() {
  const { t, language } = useLanguage();
  const qc = useQueryClient();
  const family = useFamily();
  const [selectedRecipient, setSelectedRecipient] = useState("");
  const recipientId = family.isAdmin && selectedRecipient ? selectedRecipient : family.data?.userId ?? "";
  const recipient = family.data?.members.find((m) => m.user_id === recipientId);
  const rewards = useQuery(rewardsForProfileQuery(recipientId));
  const balance = useQuery(balanceQuery);
  const history = useQuery(historyQuery);
  const childHistory = useQuery({ ...childRedemptionsQuery(family.data?.members.filter((m) => m.role === "child").map((m) => m.user_id) ?? []), enabled: family.canManage });
  const chores = useQuery(choresQuery);
  const profile = useQuery(profileQuery);
  const avail = useQuery(availabilityQuery);
  const bal = balance.data ?? 0;
  const inv = (...keys: string[]) => keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

  const redeem = useMutation({
    mutationFn: async (r: { id: string; name: string }) => {
      const { error } = await supabase.rpc("redeem_reward", { _reward_id: r.id });
      if (error) throw error;
      return r;
    },
    onSuccess: (r) => {
      toast.success(t("Enjoy: {name}!", { name: rewardDisplayName(r.name, language) }));
      inv("balance", "history", "reward-preferences", "child-redemptions");
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("rewards").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => inv("rewards"),
  });

  const ideas = useAsk<RewardIdeas>("rewards");
  const resetIdeas = ideas.reset;
  useEffect(() => { resetIdeas(); }, [language, recipientId, resetIdeas]);
  const requester = family.data && recipient ? rewardRequester(recipientId, recipient.role, family.data.members) : null;
  const addIdea = useMutation({
    mutationFn: async (r: { name: string; cost: number; reason?: string }) => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sign in first");
      const amount = validPrice({ amount: r.cost, reason: r.reason ?? "" });
      const { error } = family.canManage
        ? await supabase.from("rewards").insert({ name: r.name.trim(), cost: amount, user_id: profile.data?.user_id ?? u.user.id, beneficiary_id: recipientId })
        : await supabase.from("reward_proposals").insert({ name: r.name.trim(), suggested_cost: amount, price_reason: r.reason ?? "", household_id: family.data?.me.household_id ?? "", proposed_by: u.user.id });
      if (error) throw error;
    },
    onSuccess: () => { inv("rewards", "reward-proposals"); ideas.reset(); toast.success(t(family.canManage ? "Reward added to the household list" : "Reward sent for approval")); },
    onError: (e) => toast.error(e.message),
  });

  const balancer = useAsk<Balance>("balance");
  const apply = useMutation({
    mutationFn: async (b: Balance) => {
      for (const c of b.chores) await supabase.from("chores").update({ points: c.points }).eq("id", c.id);
      for (const r of b.rewards) await supabase.from("rewards").update({ cost: r.cost }).eq("id", r.id);
    },
    onSuccess: () => {
      inv("chores", "rewards");
      balancer.reset();
      toast.success(t("New points and costs saved"));
    },
  });

  const choreName = (id: string) => chores.data?.find((c) => c.id === id);
  const rewardName = (id: string) => rewards.data?.find((r) => r.id === id);

  return (
    <div className="space-y-5">
      {family.isAdmin && <div className="max-w-sm space-y-1">
        <Label htmlFor="reward-recipient">{t("Add rewards for")}</Label>
        <select id="reward-recipient" className="h-11 w-full rounded-md border bg-background px-3" value={recipientId} disabled={ideas.isPending || addIdea.isPending} onChange={(e) => setSelectedRecipient(e.target.value)}>
          {family.data?.members.map((m) => <option key={m.user_id} value={m.user_id}>{family.nameOf(m.user_id)} · {t(roleLabel(m.role))}</option>)}
        </select>
      </div>}
      <RewardProposals key={recipientId} recipientId={recipientId} />
      {family.isAdmin && <Button
        variant="outline"
        className="h-11"
        disabled={balancer.isPending}
        onClick={() =>
          balancer.mutate({
            ...householdContext(profile.data, avail.data ?? [], chores.data ?? []),
            rewards: rewards.data?.map((r) => ({ id: r.id, name: r.name, cost: r.cost })),
          })
        }
      >
        <Scale /> {balancer.isPending ? t("Balancing…") : t("Balance points with AI")}
      </Button>}

      {family.isAdmin && balancer.data && (
        <div className="space-y-3 rounded-xl border border-primary/40 bg-accent/50 p-4 text-sm">
          <p>{balancer.data.note}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-1 font-medium">{t("Chores")}</p>
              {balancer.data.chores.map((c) => {
                const o = choreName(c.id);
                return o ? <div key={c.id}>{o.name}: {o.points} → <b>{c.points} pts</b></div> : null;
              })}
            </div>
            <div>
              <p className="mb-1 font-medium">{t("Rewards")}</p>
              {balancer.data.rewards.map((r) => {
                const o = rewardName(r.id);
                return o ? <div key={r.id}>{rewardDisplayName(o.name, language)}: {o.cost} → <b>{r.cost} pts</b></div> : null;
              })}
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => balancer.data && apply.mutate(balancer.data)} disabled={apply.isPending}>{t("Accept")}</Button>
            <Button variant="ghost" onClick={() => balancer.reset()}>{t("Keep mine")}</Button>
          </div>
        </div>
      )}

      {requester && <section className="space-y-3 rounded-xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-medium">{t("Suggested rewards for you")}</h3>
          <Button variant="outline" className="h-10" disabled={ideas.isPending} onClick={() => ideas.mutate({ ...rewardSuggestionContext(requester, rewards.data ?? [], chores.data ?? []), target_user_id: recipientId })}>
            <Sparkles />{ideas.isPending ? t("Thinking…") : t("Suggest rewards for me")}
          </Button>
        </div>
        <p className="break-words text-sm text-muted-foreground">{t("For {name} · {type}", { name: requester.name, type: t(roleLabel(requester.account_type)) })}{requester.age != null ? ` · ${t("{age} years", { age: requester.age })}` : ""} · {t("Based on your profile type and age.")}</p>
        {ideas.data && <p className="break-words text-sm">{ideas.data.note}</p>}
        {ideas.data && <ul className="grid gap-3 sm:grid-cols-2">
          {ideas.data.rewards.map((r) => <li key={r.name} className="grid items-center gap-3 rounded-lg border p-4 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <div className="font-medium">{rewardDisplayName(r.name, language)}</div>
              <div className="text-sm text-muted-foreground">⭐ {r.cost} {t("Points")}</div>
              <p className="break-words text-sm">{r.reason}</p>
            </div>
            <Button className="h-10 shrink-0" variant="outline" disabled={addIdea.isPending} onClick={() => addIdea.mutate(r)}><Plus />{t(family.canManage ? "Add to list" : "Send for approval")}</Button>
          </li>)}
        </ul>}
      </section>}

      <h3 className="font-semibold">{recipientId === family.data?.userId ? t("My rewards") : t("Rewards for {name}", { name: family.nameOf(recipientId) })}</h3>
      <ul className="grid gap-3 sm:grid-cols-2">
        {rewards.data?.map((r) => (
          <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-4">
            <div className="min-w-0">
              <div className="font-medium">{rewardDisplayName(r.name, language)}</div>
              <div className="text-sm text-muted-foreground">⭐ {r.cost} {t("Points")}</div>
            </div>
            <div className="flex shrink-0 gap-1">
              {recipientId === family.data?.userId && <Button className="h-10" disabled={bal < r.cost || redeem.isPending} onClick={() => redeem.mutate(r)}>
                <Gift />{t("Redeem")}</Button>}
              {family.isAdmin && !r.is_default && (
                <Button variant="ghost" size="icon" aria-label={t("Remove {name}", { name: r.name })} onClick={() => remove.mutate(r.id)}>
                  <Trash2 />
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {family.canManage && <section className="space-y-3">
        <h3 className="font-semibold">{t("Children's redeemed rewards")}</h3>
        {childHistory.data?.length === 0 && <p className="text-sm text-muted-foreground">{t("Nothing yet.")}</p>}
        {childHistory.isError && <p className="text-sm text-destructive">{childHistory.error.message}</p>}
        <ul className="space-y-2">{childHistory.data?.map((r) => <li key={r.id} className="border-b py-2 text-sm">
          <p className="font-medium">{r.redeemed_by_name || family.nameOf(r.user_id)} · {rewardDisplayName(r.reward_name, language)}</p>
          <p className="text-muted-foreground">⭐ {r.cost} · {new Date(r.redeemed_at).toLocaleString(language)}</p>
        </li>)}</ul>
      </section>}
      <div className="grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <h3 className="mb-2 font-medium">{t("Recently done")}</h3>
          {history.data?.completions.length === 0 && <p className="text-muted-foreground">{t("Nothing yet.")}</p>}
          {history.data?.completions.map((c) => (
            <div key={c.id} className="break-words text-muted-foreground">+{c.points} · {c.chore_name} · {c.completed_by_name || family.nameOf(c.user_id)} · {new Date(c.completed_at).toLocaleString(language)}</div>
          ))}
        </div>
        <div>
          <h3 className="mb-2 font-medium">{t("Rewards used")}</h3>
          {history.data?.redemptions.length === 0 && <p className="text-muted-foreground">{t("Nothing yet.")}</p>}
          {history.data?.redemptions.map((r) => (
            <div key={r.id} className="break-words text-muted-foreground">−{r.cost} · {rewardDisplayName(r.reward_name, language)} · {r.redeemed_by_name || family.nameOf(r.user_id)} · {new Date(r.redeemed_at).toLocaleString(language)}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
