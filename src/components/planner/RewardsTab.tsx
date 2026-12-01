import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Gift, Plus, Scale, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { availabilityQuery, balanceQuery, choresQuery, historyQuery, profileQuery, rewardsQuery } from "./data";
import { householdContext } from "./context";
import { useAsk } from "./useAsk";

type Balance = { chores: { id: string; points: number }[]; rewards: { id: string; cost: number }[]; note: string };

export function RewardsTab() {
  const qc = useQueryClient();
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
      toast.success(`Enjoy: ${r.name}! 🎉`);
      inv("balance", "history");
    },
    onError: (e) => toast.error(e.message),
  });

  const [name, setName] = useState("");
  const [cost, setCost] = useState("25");
  const add = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("rewards").insert({ name, cost: Number(cost), user_id: u.user!.id });
      if (error) throw error;
    },
    onSuccess: () => {
      setName("");
      inv("rewards");
      toast.success("Reward added to the household list");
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

  const balancer = useAsk<Balance>("balance");
  const apply = useMutation({
    mutationFn: async (b: Balance) => {
      for (const c of b.chores) await supabase.from("chores").update({ points: c.points }).eq("id", c.id);
      for (const r of b.rewards) await supabase.from("rewards").update({ cost: r.cost }).eq("id", r.id);
    },
    onSuccess: () => {
      inv("chores", "rewards");
      balancer.reset();
      toast.success("New points and costs saved");
    },
  });

  const choreName = (id: string) => chores.data?.find((c) => c.id === id);
  const rewardName = (id: string) => rewards.data?.find((r) => r.id === id);

  return (
    <div className="space-y-5">
      <Button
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
        <Scale /> {balancer.isPending ? "Balancing…" : "Balance points with AI"}
      </Button>

      {balancer.data && (
        <div className="space-y-3 rounded-xl border border-primary/40 bg-accent/50 p-4 text-sm">
          <p>{balancer.data.note}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-1 font-medium">Chores</p>
              {balancer.data.chores.map((c) => {
                const o = choreName(c.id);
                return o ? <div key={c.id}>{o.name}: {o.points} → <b>{c.points} pts</b></div> : null;
              })}
            </div>
            <div>
              <p className="mb-1 font-medium">Rewards</p>
              {balancer.data.rewards.map((r) => {
                const o = rewardName(r.id);
                return o ? <div key={r.id}>{o.name}: {o.cost} → <b>{r.cost} pts</b></div> : null;
              })}
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => balancer.data && apply.mutate(balancer.data)} disabled={apply.isPending}>Accept</Button>
            <Button variant="ghost" onClick={() => balancer.reset()}>Keep mine</Button>
          </div>
        </div>
      )}

      <ul className="grid gap-3 sm:grid-cols-2">
        {rewards.data?.map((r) => (
          <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-4">
            <div className="min-w-0">
              <div className="font-medium">{r.name}</div>
              <div className="text-sm text-muted-foreground">⭐ {r.cost} points</div>
            </div>
            <div className="flex shrink-0 gap-1">
              <Button className="h-10" disabled={bal < r.cost || redeem.isPending} onClick={() => redeem.mutate(r)}>
                <Gift /> Redeem
              </Button>
              {!r.is_default && (
                <Button variant="ghost" size="icon" aria-label={`Remove ${r.name}`} onClick={() => remove.mutate(r.id)}>
                  <Trash2 />
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <form
        className="grid gap-3 rounded-xl border p-4 sm:grid-cols-[1fr_120px_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="rname">New reward</Label>
          <Input id="rname" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pick the movie" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rcost">Cost</Label>
          <Input id="rcost" type="number" min={1} value={cost} onChange={(e) => setCost(e.target.value)} />
        </div>
        <Button type="submit"><Plus /> Add</Button>
      </form>

      <div className="grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <h3 className="mb-2 font-medium">Recently done</h3>
          {history.data?.completions.length === 0 && <p className="text-muted-foreground">Nothing yet.</p>}
          {history.data?.completions.map((c) => (
            <div key={c.id} className="text-muted-foreground">+{c.points} · {c.chore_name} · {new Date(c.completed_at).toLocaleString()}</div>
          ))}
        </div>
        <div>
          <h3 className="mb-2 font-medium">Rewards used</h3>
          {history.data?.redemptions.length === 0 && <p className="text-muted-foreground">Nothing yet.</p>}
          {history.data?.redemptions.map((r) => (
            <div key={r.id} className="text-muted-foreground">−{r.cost} · {r.reward_name} · {new Date(r.redeemed_at).toLocaleString()}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
