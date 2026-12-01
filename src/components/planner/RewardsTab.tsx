import { useLanguage } from "@/lib/language";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Gift, Plus, Scale, Sparkles, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { validPrice, type PriceResult } from "@/lib/pricing";
import { roleLabel } from "@/lib/family";
import { availabilityQuery, balanceQuery, choresQuery, historyQuery, profileQuery, rewardsQuery, useFamily } from "./data";
import { householdContext, rewardRequester, rewardSuggestionContext } from "./context";
import { useAsk } from "./useAsk";

type Balance = { chores: { id: string; points: number }[]; rewards: { id: string; cost: number }[]; note: string };
type RewardIdeas = { note: string; rewards: { name: string; cost: number; reason: string }[] };

export function RewardsTab() {
  const { t, language } = useLanguage();
  const qc = useQueryClient();
  const family = useFamily();
  const rewards = useQuery(rewardsQuery);
  const balance = useQuery(balanceQuery);
  const history = useQuery(historyQuery);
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
      toast.success(t("Enjoy: {name}!", { name: r.name }));
      inv("balance", "history");
    },
    onError: (e) => toast.error(e.message),
  });

  const [name, setName] = useState("");
  const [cost, setCost] = useState("25");
  const [autoCost, setAutoCost] = useState(true);
  const pricing = useAsk<PriceResult>("price");
  const add = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sign in first");
      const savedName = name.trim();
      const result = autoCost ? await pricing.mutateAsync({ ...householdContext(profile.data, avail.data ?? [], chores.data ?? []), rewards: rewards.data ?? [], kind: "reward", new_item: { name: savedName } }) : null;
      const { error } = await supabase.from("rewards").insert({ name: savedName, cost: result ? validPrice(result) : Number(cost), user_id: profile.data?.user_id ?? u.user.id });
      if (error) throw error;
    },
    onSuccess: () => {
      setName("");
      inv("rewards");
      toast.success(t("Reward added to the household list"));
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
  const requester = family.data ? rewardRequester(family.data.userId, family.data.me.role, family.data.members) : null;
  const addIdea = useMutation({
    mutationFn: async (r: { name: string; cost: number }) => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sign in first");
      const { error } = await supabase.from("rewards").insert({ name: r.name.trim(), cost: r.cost, user_id: profile.data?.user_id ?? u.user.id });
      if (error) throw error;
    },
    onSuccess: () => { inv("rewards"); toast.success(t("Reward added to the household list")); },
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
      {family.canManage && <Button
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

      {family.canManage && balancer.data && (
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
                return o ? <div key={r.id}>{o.name}: {o.cost} → <b>{r.cost} pts</b></div> : null;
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
          <Button variant="outline" className="h-10" disabled={ideas.isPending} onClick={() => ideas.mutate(rewardSuggestionContext(requester, rewards.data ?? [], chores.data ?? []))}>
            <Sparkles />{ideas.isPending ? t("Thinking…") : t("Suggest rewards for me")}
          </Button>
        </div>
        <p className="break-words text-sm text-muted-foreground">{t("For {name} · {type}", { name: requester.name, type: t(roleLabel(requester.account_type)) })}{requester.age != null ? ` · ${t("{age} years", { age: requester.age })}` : ""} · {t("Based on your profile type and age.")}</p>
        {ideas.data && <p className="break-words text-sm">{ideas.data.note}</p>}
        {ideas.data && <ul className="grid gap-3 sm:grid-cols-2">
          {ideas.data.rewards.map((r) => <li key={r.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-4">
            <div className="min-w-0">
              <div className="font-medium">{r.name}</div>
              <div className="text-sm text-muted-foreground">⭐ {r.cost} {t("Points")}</div>
              <p className="break-words text-sm">{r.reason}</p>
            </div>
            {family.canManage && <Button className="h-10 shrink-0" variant="outline" disabled={addIdea.isPending} onClick={() => addIdea.mutate(r)}><Plus />{t("Add to list")}</Button>}
          </li>)}
        </ul>}
      </section>}

      <ul className="grid gap-3 sm:grid-cols-2">
        {rewards.data?.map((r) => (
          <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-4">
            <div className="min-w-0">
              <div className="font-medium">{r.name}</div>
              <div className="text-sm text-muted-foreground">⭐ {r.cost} {t("Points")}</div>
            </div>
            <div className="flex shrink-0 gap-1">
              <Button className="h-10" disabled={bal < r.cost || redeem.isPending} onClick={() => redeem.mutate(r)}>
                <Gift />{t("Redeem")}</Button>
              {family.canManage && !r.is_default && (
                <Button variant="ghost" size="icon" aria-label={t("Remove {name}", { name: r.name })} onClick={() => remove.mutate(r.id)}>
                  <Trash2 />
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {family.canManage && <form
        className="grid gap-3 rounded-xl border p-4 sm:grid-cols-[minmax(0,1fr)_120px_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="rname">{t("New reward")}</Label>
          <Input id="rname" required value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. Pick the movie")} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rcost">{t("Cost")}</Label>
          <Input id="rcost" type="number" min={1} value={autoCost ? "" : cost} disabled={autoCost} placeholder={autoCost ? "AI" : ""} onChange={(e) => setCost(e.target.value)} />
        </div>
        <Button type="submit" disabled={add.isPending}><Plus />{add.isPending ? t("Pricing…") : t("Add")}</Button>
        <label className="flex items-center gap-2 sm:col-span-3"><Checkbox checked={autoCost} onCheckedChange={(value) => setAutoCost(value === true)} />{t("AI chooses cost")}</label>
      </form>}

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
            <div key={r.id} className="break-words text-muted-foreground">−{r.cost} · {r.reward_name} · {r.redeemed_by_name || family.nameOf(r.user_id)} · {new Date(r.redeemed_at).toLocaleString(language)}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
