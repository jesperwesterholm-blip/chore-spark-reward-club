import { useEffect, useState } from "react";
import { nextHomeTime, statusAt, type Block, type Status } from "./schedule";

type Presence = { current_status?: string | null; return_home_at?: string | null } | null | undefined;
export function currentStatus(profile: Presence, blocks: Block[], now: Date): Status {
  if (!profile?.current_status) return statusAt(blocks, now);
  if (profile.return_home_at && new Date(profile.return_home_at).getTime() <= now.getTime()) return "home";
  return profile.current_status === "home" ? "home" : profile.current_status === "work" ? "work" : "away";
}
export function returnHomeTime(profile: Presence, blocks: Block[], now: Date): Date | null {
  if (currentStatus(profile, blocks, now) === "home") return now;
  if (profile?.current_status) return profile.return_home_at ? new Date(profile.return_home_at) : null;
  return nextHomeTime(blocks, now);
}
export function usePlannerClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = setInterval(update, 1000);
    window.addEventListener("focus", update);
    return () => { clearInterval(timer); window.removeEventListener("focus", update); };
  }, []);
  return now;
}