import { z } from "zod";
import type { Language } from "./language";

export const STANDARD_ROOMS = ["Kitchen", "Living room", "Bathroom", "Bedroom", "Kids' room", "Office", "Laundry", "Hallway", "Balcony", "Garden", "Garage"];
export const roomDetailSchema = z.object({ original: z.string(), kind: z.string(), en: z.string(), sv: z.string(), es: z.string(), fr: z.string(), de: z.string() });
export const roomResultSchema = z.object({ rooms: z.array(roomDetailSchema) });
export type RoomDetail = z.infer<typeof roomDetailSchema>;
export function readRoomDetails(value: unknown): Record<string, RoomDetail> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, RoomDetail> = {};
  for (const [key, detail] of Object.entries(value)) {
    const parsed = roomDetailSchema.safeParse(detail);
    if (parsed.success) result[key] = parsed.data;
  }
  return result;
}
export function roomDisplayName(original: string, details: Record<string, RoomDetail>, language: Language) {
  return details[original]?.[language] || original;
}

export function addRoom(rooms: string[], name: string): string[] {
  const trimmed = name.trim();
  if (!trimmed || rooms.some((room) => room.toLowerCase() === trimmed.toLowerCase())) return rooms;
  return [...rooms, trimmed];
}