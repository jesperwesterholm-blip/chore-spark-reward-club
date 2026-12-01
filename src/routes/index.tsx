import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Bot, Gift, Home, ListChecks, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { AuthScreen } from "@/components/planner/AuthScreen";
import { ChoresTab } from "@/components/planner/ChoresTab";
import { RewardsTab } from "@/components/planner/RewardsTab";
import { AssistantTab } from "@/components/planner/AssistantTab";
import { HouseholdTab } from "@/components/planner/HouseholdTab";
import { balanceQuery, profileQuery } from "@/components/planner/data";
import { LanguagePicker, useLanguage } from "@/lib/language";

const TABS = [
  { id: "chores", label: "Chores", icon: ListChecks },
  { id: "rewards", label: "Rewards", icon: Gift },
  { id: "assistant", label: "AI Assistant", icon: Bot },
  { id: "household", label: "Household", icon: Home },
] as const;
type Tab = (typeof TABS)[number]["id"];

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab } => {
    const t = s["tab"];
    return TABS.some((x) => x.id === t) ? { tab: t as Tab } : {};
  },
  head: () => ({
    meta: [
      { title: "Family Chore & Reward Planner" },
      { name: "description", content: "Plan household chores, earn points and swap them for rewards, with an AI helper." },
      { property: "og:title", content: "Family Chore & Reward Planner" },
      { property: "og:description", content: "Plan household chores, earn points and swap them for rewards, with an AI helper." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { t } = useLanguage();
  const { session, loading } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">{t("Loading…")}</div>;
  if (!session) return <AuthScreen />;
  return <Planner />;
}

function Planner() {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const translateTab = t;
  const { tab = "chores" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const profile = useQuery(profileQuery);
  const balance = useQuery({ ...balanceQuery, enabled: profile.isSuccess });
  useEffect(() => () => qc.clear(), [qc]);

  return (
    <div className="min-h-screen bg-background pb-24 sm:pb-8">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <h1 className="min-w-0 text-lg font-bold">🧹 {t("Chore & Reward Planner")}</h1>
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground" aria-label="Points balance">
              ⭐ {balance.data ?? 0} {t("pts")}
            </span>
            <Button variant="ghost" size="icon" aria-label={t("Sign out")} onClick={() => supabase.auth.signOut()}>
              <LogOut />
            </Button>
          </div>
        </div>
        <div className="mx-auto flex max-w-3xl justify-end px-4 pb-2"><LanguagePicker /></div>
        <nav className="mx-auto hidden max-w-3xl gap-1 px-4 pb-2 sm:flex">
          {TABS.map((t) => (
            <Button key={t.id} variant="ghost" onClick={() => navigate({ search: { tab: t.id } })} className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${tab === t.id ? "bg-accent text-primary" : "text-muted-foreground"}`}>
              <t.icon className="size-4" /> {translateTab(t.label)}
            </Button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-5">
        <h2 className="mb-4 text-2xl font-bold">{t(TABS.find((item) => item.id === tab)?.label ?? "Chores")}</h2>
        {!profile.isSuccess ? (
          <p className="text-muted-foreground">{t("Setting up your household…")}</p>
        ) : tab === "chores" ? <ChoresTab /> : tab === "rewards" ? <RewardsTab /> : tab === "assistant" ? <AssistantTab /> : <HouseholdTab />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 grid grid-cols-4 border-t bg-background sm:hidden">
        {TABS.map((t) => (
          <Button key={t.id} variant="ghost" onClick={() => navigate({ search: { tab: t.id } })} className={`h-auto min-h-16 min-w-0 flex-col gap-1 whitespace-normal rounded-none px-1 py-2.5 text-center text-xs font-medium ${tab === t.id ? "text-primary" : "text-muted-foreground"}`}>
            <t.icon className="size-5 shrink-0" /> {translateTab(t.label)}
          </Button>
        ))}
      </nav>
    </div>
  );
}
