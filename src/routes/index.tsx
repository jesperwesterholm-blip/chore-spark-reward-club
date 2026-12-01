import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Bot, Gift, Home, ListChecks } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { AuthScreen } from "@/components/planner/AuthScreen";
import { ChoresTab } from "@/components/planner/ChoresTab";
import { RewardsTab } from "@/components/planner/RewardsTab";
import { AssistantTab } from "@/components/planner/AssistantTab";
import { HouseholdTab } from "@/components/planner/HouseholdTab";
import { balanceQuery, profileQuery, useFamily } from "@/components/planner/data";
import { FamilyPanel } from "@/components/planner/FamilyPanel";
import { useLanguage } from "@/lib/language";
import { ProfileMenu } from "@/components/planner/ProfileMenu";
import { Reminders } from "@/components/planner/Reminders";
import { NotificationBadge, NotificationCenter, useNotifications } from "@/components/planner/NotificationCenter";

const TABS = [
  { id: "chores", label: "Chores", icon: ListChecks },
  { id: "rewards", label: "Rewards", icon: Gift },
  { id: "assistant", label: "AI Assistant", icon: Bot },
  { id: "household", label: "Household", icon: Home },
] as const;
type Tab = (typeof TABS)[number]["id"];

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab; invite?: string } => {
    const t = s["tab"];
    const invite = s["invite"];
    return { ...(TABS.some((x) => x.id === t) ? { tab: t as Tab } : {}), ...(typeof invite === "string" && /^[a-f0-9-]{72}$/.test(invite) ? { invite } : {}) };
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
  const { invite } = Route.useSearch();
  useEffect(() => { if (invite) sessionStorage.setItem("household-invite", invite); }, [invite]);
  if (loading) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">{t("Loading…")}</div>;
  if (!session) return <AuthScreen />;
  return <Planner key={session.user.id} />;
}

function Planner() {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const translateTab = t;
  const { tab = "chores" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const profile = useQuery(profileQuery);
  const balance = useQuery({ ...balanceQuery, enabled: profile.isSuccess });
  const family = useFamily();
  const notificationState = useNotifications(family.data?.userId ?? "", (area) => { void navigate({ search: { tab: area } }); });
  const counts = notificationState.query.data?.counts;
  const visibleTabs = TABS.filter((item) => item.id !== "assistant" || !family.isSuccess || family.canManage);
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
            {family.data && <NotificationCenter state={notificationState} userId={family.data.userId} />}
            <ProfileMenu />
          </div>
        </div>
        <nav className="mx-auto hidden max-w-3xl gap-1 px-4 pb-2 sm:flex">
          {visibleTabs.map((t) => (
            <Button key={t.id} variant="ghost" onClick={() => navigate({ search: { tab: t.id } })} className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${tab === t.id ? "bg-accent text-primary" : "text-muted-foreground"}`}>
              <span className="relative"><t.icon className="size-4" /><NotificationBadge count={t.id === "chores" ? counts?.chores ?? 0 : t.id === "rewards" ? counts?.rewards ?? 0 : 0} /></span> {translateTab(t.label)}
            </Button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-5">
        {profile.isSuccess && <Reminders />}
        <h2 className="mb-4 text-2xl font-bold">{t(TABS.find((item) => item.id === tab)?.label ?? "Chores")}</h2>
        {profile.isError ? <div className="space-y-3"><p className="text-destructive">{profile.error.message}</p><Button variant="outline" onClick={() => profile.refetch()}>{t("Retry")}</Button></div> : !profile.isSuccess ? (
          <p className="text-muted-foreground">{t("Setting up your household…")}</p>
        ) : <PlannerContent tab={tab} />}
      </main>

      <nav className={`fixed inset-x-0 bottom-0 grid ${visibleTabs.length === 3 ? "grid-cols-3" : "grid-cols-4"} border-t bg-background sm:hidden`}>
        {visibleTabs.map((t) => (
          <Button key={t.id} variant="ghost" onClick={() => navigate({ search: { tab: t.id } })} className={`h-auto min-h-16 min-w-0 flex-col gap-1 whitespace-normal rounded-none px-1 py-2.5 text-center text-xs font-medium ${tab === t.id ? "text-primary" : "text-muted-foreground"}`}>
            <span className="relative"><t.icon className="size-5 shrink-0" /><NotificationBadge count={t.id === "chores" ? counts?.chores ?? 0 : t.id === "rewards" ? counts?.rewards ?? 0 : 0} /></span> {translateTab(t.label)}
          </Button>
        ))}
      </nav>
    </div>
  );
}

function PlannerContent({ tab }: { tab: Tab }) {
  const { t } = useLanguage();
  const family = useFamily();
  const profile = useQuery(profileQuery);
  if (family.isError) return <p className="text-destructive">{family.error.message}</p>;
  if (!family.isSuccess) return <p className="text-muted-foreground">{t("Loading…")}</p>;
  if (tab === "household") return <div className="space-y-6"><FamilyPanel />{family.isAdmin ? <HouseholdTab /> : <section className="space-y-2"><h3 className="text-lg font-semibold">{t("Your home")}</h3><p>{t(profile.data?.home_type === "house" ? "House" : "Apartment")} · {profile.data?.people_count} {t("People living here")}</p></section>}</div>;
  if (tab === "chores") return <ChoresTab />;
  if (tab === "rewards") return <RewardsTab />;
  return family.canManage ? <AssistantTab /> : <ChoresTab />;
}
