import { z } from "zod";
import type { Language } from "./language";

export const STANDARD_ROOMS = ["Kitchen", "Living room", "Bathroom", "Bedroom", "Kids' room", "Office", "Laundry", "Hallway", "Balcony", "Garden", "Garage"];
export const roomDetailSchema = z.object({ original: z.string(), kind: z.string(), en: z.string(), sv: z.string(), es: z.string(), fr: z.string(), de: z.string() });
export const roomResultSchema = z.object({ rooms: z.array(roomDetailSchema) });
export type RoomDetail = z.infer<typeof roomDetailSchema>;
const normalizeRoomName = (name: string) => name.trim().normalize("NFC").toLocaleLowerCase();
const closet: Omit<RoomDetail, "original"> = { kind: "walk-in closet", en: "Walk-in closet", sv: "Klädkammare", es: "Vestidor", fr: "Dressing", de: "Begehbarer Kleiderschrank" };
const closetNames = new Set(["klädkammare", "walk-in closet", "vestidor", "dressing", "begehbarer kleiderschrank"]);
export function readRoomDetails(value: unknown): Record<string, RoomDetail> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, RoomDetail> = {};
  for (const [key, detail] of Object.entries(value)) {
    const parsed = roomDetailSchema.safeParse(detail);
    if (parsed.success) result[key] = parsed.data;
  }
  return result;
}
export function roomDetailsFor(rooms: readonly string[], value: unknown): Record<string, RoomDetail> {
  const details = readRoomDetails(value);
  for (const original of rooms) {
    const normalized = normalizeRoomName(original);
    if (closetNames.has(normalized)) {
      details[original] = { original, ...closet };
      continue;
    }
    const matching = Object.entries(details).find(([name]) => normalizeRoomName(name) === normalized)?.[1];
    if (matching) details[original] = { ...matching, original };
  }
  return details;
}
export function roomDisplayName(original: string, details: Record<string, RoomDetail>, language: Language) {
  return roomDetailsFor([original], details)[original]?.[language] || original;
}

export function addRoom(rooms: string[], name: string): string[] {
  const trimmed = name.trim();
  if (!trimmed || rooms.some((room) => room.toLowerCase() === trimmed.toLowerCase())) return rooms;
  return [...rooms, trimmed];
}