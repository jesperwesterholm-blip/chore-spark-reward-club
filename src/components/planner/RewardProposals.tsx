import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, X, Sparkles, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/lib/language";
import { supabase } from "@/integrations/supabase/client";
import { standardRewards, canProposeReward, rewardDisplayName, visibleRewardProposals } from "@/lib/reward-options";
import { validPrice, type PriceResult } from "@/lib/pricing";
import { rewardProposalsQuery, choresQuery, rewardsQuery, useFamily } from "./data";
import { useAsk } from "./useAsk";

export function RewardProposals({ recipientId }: { recipientId: string }) {
  const { t, language } = useLanguage();
  const family = useFamily();
  const qc = useQueryClient();
  const proposals = useQuery(rewardProposalsQuery);
  const chores = useQuery(choresQuery);
  const rewards = useQuery(rewardsQuery);
  const [name, setName] = useState("");
  const [prices, setPrices] = useState<Record<string, string>>({});
  const pricing = useAsk<PriceResult>("price");
  const child = canProposeReward(family.data?.me.role);
  const visibleProposals = visibleRewardProposals(proposals.data ?? [], family.isAdmin, family.data?.userId ?? "");
  const target = family.data?.members.find((m) => m.user_id === recipientId);
  const own = target?.profile;
  const changeName = (value: string) => { setName(value); pricing.reset(); };
  const refresh = () => { qc.invalidateQueries({ queryKey: ["reward-proposals"] }); qc.invalidateQueries({ queryKey: ["rewards"] }); };
  const submit = useMutation({
    mutationFn: async () => {
      if (!family.data || !pricing.data) throw new Error("Choose an AI price first");
      const amount = validPrice(pricing.data);
      const result = child
        ? await supabase.from("reward_proposals").insert({ household_id: family.data.me.household_id, proposed_by: family.data.userId, name: name.trim(), suggested_cost: amount, price_reason: pricing.data.reason })
        : await supabase.from("rewards").insert({ user_id: family.data.household.owner_id, name: name.trim(), cost: amount, beneficiary_id: recipientId });
      if (result.error) throw result.error;
    },
    onSuccess: () => { changeName(""); refresh(); toast.success(t(child ? "Reward sent for approval" : "Reward added to the household list")); },
    onError: (e) => toast.error(t(e.message)),
  });
  const review = useMutation({
    mutationFn: async ({ id, approve, amount }: { id: string; approve: boolean; amount: number }) => {
      const { error } = await supabase.rpc("review_reward_proposal", { _proposal_id: id, _approve: approve, _cost: amount });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e) => toast.error(t(e.message)),
  });
  return <div className="space-y-5">
    <section className="space-y-3">
      <h3 className="font-semibold">{t("Standard reward choices")}</h3>
      <div className="flex flex-wrap gap-2">{standardRewards(target?.role ?? "adult", own?.age ?? null).map((option) => <Button key={option} variant="outline" disabled={pricing.isPending || submit.isPending} onClick={() => changeName(t(option))}>{t(option)}</Button>)}</div>
    </section>
    {(child || family.canManage) && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit.mutate(); }}>
      <Label htmlFor="proposal-name">{t(child ? "Propose a reward" : "New reward")}</Label>
      <Input id="proposal-name" required maxLength={120} disabled={pricing.isPending || submit.isPending} value={name} onChange={(e) => changeName(e.target.value)} />
      <Button type="button" variant="outline" disabled={!name.trim() || pricing.isPending} onClick={async () => {
        try {
          const result = await pricing.mutateAsync({ kind: "reward", new_item: { name: name.trim() }, requester: { account_type: target?.role, age: own?.age }, chores: chores.data ?? [], rewards: rewards.data ?? [] });
          validPrice(result);
        } catch { /* useAsk displays the error and preserves the name. */ }
      }}><Sparkles />{t(pricing.isPending ? "Pricing…" : "Suggest price")}</Button>
      {pricing.data && <div className="space-y-2">
        <p className="text-sm">{t("AI suggested cost")}: ⭐ {pricing.data.amount} · {pricing.data.reason}</p>
        <Button type="submit" disabled={submit.isPending || pricing.isPending}><Send />{t(child ? "Send for approval" : "Add to list")}</Button>
      </div>}
    </form>}
    {(child || family.isAdmin) && <section className="space-y-3">
      <h3 className="font-semibold">{t("Reward proposals")}</h3>
      {visibleProposals.length === 0 && <p className="text-sm text-muted-foreground">{t("Nothing yet.")}</p>}
      <ul className="space-y-3">{visibleProposals.map((p) => <li key={p.id} className="space-y-2 rounded-lg border p-3">
        <p className="font-medium">{rewardDisplayName(p.name, language)} · {family.nameOf(p.proposed_by)}</p>
        <p className="text-sm text-muted-foreground">{t(p.status === "pending" ? "Awaiting approval" : p.status === "approved" ? "Approved" : "Rejected")} · ⭐ {p.final_cost ?? p.suggested_cost}</p>
        <p className="break-words text-sm">{p.price_reason}</p>
        {family.isAdmin && p.status === "pending" && <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1"><Label htmlFor={`cost-${p.id}`}>{t("Final cost")}</Label><Input className="w-28" id={`cost-${p.id}`} type="number" min={1} step={1} value={prices[p.id] ?? p.suggested_cost} onChange={(e) => setPrices({ ...prices, [p.id]: e.target.value })} /></div>
          <Button disabled={review.isPending || !Number.isInteger(Number(prices[p.id] ?? p.suggested_cost)) || Number(prices[p.id] ?? p.suggested_cost) < 1} onClick={() => review.mutate({ id: p.id, approve: true, amount: Number(prices[p.id] ?? p.suggested_cost) })}><Check />{t("Approve")}</Button>
          <Button variant="outline" disabled={review.isPending} onClick={() => review.mutate({ id: p.id, approve: false, amount: 1 })}><X />{t("Reject")}</Button>
        </div>}
      </li>)}</ul>
    </section>}
  </div>;
}