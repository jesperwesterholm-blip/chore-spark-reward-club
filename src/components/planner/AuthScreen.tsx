import { useLanguage, LanguagePicker } from "@/lib/language";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { householdInviteToken } from "@/lib/invitations";

const G = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>`;

export function AuthScreen() {
  const { t, language } = useLanguage();
  const [mode, setMode] = useState<"in" | "up" | "reset">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    if (mode === "reset") {
      const r = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/?reset=1` });
      setBusy(false);
      if (r.error) { toast.error(r.error.message); return; }
      setSent(true);
      return;
    }
    const invitation = householdInviteToken(new URLSearchParams(window.location.search).get("invite"), sessionStorage.getItem("household-invite"));
    const confirmationUrl = new URL(window.location.origin);
    if (invitation) { confirmationUrl.searchParams.set("invite", invitation); confirmationUrl.searchParams.set("tab", "household"); }
    const res =
      mode === "in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: confirmationUrl.toString(), ...(invitation ? { data: { household_invite: invitation } } : {}) } });
    setBusy(false);
    if (res.error) {
      toast.error(res.error.message);
      return;
    }
    if (mode === "up" && !res.data.session) setSent(true);
  }

  async function social(p: "google") {
    // Lovable-hosted sites use the managed helper; self-hosted copies (e.g. AWS) sign in directly.
    const host = window.location.hostname;
    const lovableHost = host.endsWith(".lovable.app") || host.endsWith(".lovableproject.com") || host.endsWith(".lovable.dev");
    const r = lovableHost
      ? await lovable.auth.signInWithOAuth(p, { redirect_uri: window.location.origin })
      : await supabase.auth.signInWithOAuth({ provider: p, options: { redirectTo: window.location.origin } });
    if (r.error) toast.error(r.error.message ?? "Sign-in failed");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex justify-end"><LanguagePicker /></div>
        <div className="text-center">
          <div className="text-4xl">🧹⭐</div>
          <h1 className="mt-2 text-2xl font-bold text-foreground">{t("Family Chore & Reward Planner")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("Do chores, earn points, pick rewards.")}</p>
        </div>
        {sent ? (
          <p className="rounded-lg bg-accent p-4 text-center text-sm">{mode === "reset" ? t("Check your email and click the link to choose a new password.") : t("Check your email and click the link to confirm your account.")}</p>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="email">{t("Email")}</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {mode !== "reset" && <div className="space-y-1">
              <Label htmlFor="password">{t("Password")}</Label>
              <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>}
            <Button type="submit" className="h-11 w-full" disabled={busy}>
              {mode === "in" ? t("Sign in") : mode === "up" ? t("Create account") : t("Send reset link")}
            </Button>
            {mode === "in" && <button type="button" className="w-full text-center text-sm text-primary underline" onClick={() => { setMode("reset"); setSent(false); }}>{t("Forgot password?")}</button>}
          </form>
        )}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => social("google")}
            className="flex h-11 w-full items-center justify-center gap-[10px] rounded-md border border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F]"
          >
            <span aria-hidden="true" className="block h-[18px] w-[18px] [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: G }} />{t("Continue with Google")}</button>
        </div>
        <p className="text-center text-sm text-muted-foreground">
          {mode !== "up" ? t("New here?") : t("Already have an account?")}{" "}
          <button className="font-medium text-primary underline" onClick={() => { setMode(mode === "up" ? "in" : "up"); setSent(false); }}>
            {mode !== "up" ? t("Create an account") : t("Sign in")}
          </button>
        </p>
      </div>
    </div>
  );
}
