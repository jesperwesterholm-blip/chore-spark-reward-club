import { describe, expect, it } from "vitest";
import { defaultNotificationPreferences, notificationEnabled, unreadNotifications } from "@/lib/notifications";

describe("personal activity alerts", () => {
  it("one unseen reward request contributes one unread notification", () => {
    const request = { id: "juno-request", read_at: null, available_at: "2026-12-01T02:00:00Z" };
    expect(unreadNotifications([request], new Date("2026-12-01T02:01:00Z")).map((n) => n.id)).toEqual(["juno-request"]);
  });
  it("read activity and future reminders do not contribute unread counts", () => {
    const items = [
      { id: "read", read_at: "2026-12-01T02:00:00Z", available_at: "2026-12-01T01:00:00Z" },
      { id: "future", read_at: null, available_at: "2026-12-01T03:00:00Z" },
      { id: "ready", read_at: null, available_at: "2026-12-01T02:00:00Z" },
    ];
    expect(unreadNotifications(items, new Date("2026-12-01T02:00:00Z")).map((n) => n.id)).toEqual(["ready"]);
  });
  it("each selected category independently controls its alerts", () => {
    for (const category of ["chores", "reviews", "reward_proposals", "redemptions"] as const) {
      expect(notificationEnabled({ category }, defaultNotificationPreferences)).toBe(true);
      expect(notificationEnabled({ category }, { ...defaultNotificationPreferences, [category]: false })).toBe(false);
    }
    expect(notificationEnabled({ category: "unknown" }, defaultNotificationPreferences)).toBe(false);
  });
  it("sound and browser alerts start disabled until explicitly enabled", () => {
    expect(defaultNotificationPreferences.sound).toBe(false);
    expect(defaultNotificationPreferences.browser_alerts).toBe(false);
    expect(defaultNotificationPreferences.banners).toBe(true);
  });
});