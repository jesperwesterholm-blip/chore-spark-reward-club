import { STANDARD_ROOMS, type RoomDetail } from "./rooms";
import { isOverdue } from "./schedule";

export const CHORE_CATEGORIES = ["Cleaning", "Laundry tasks", "Dishes", "Tidying", "Plants & pets", "Outdoor tasks", "Other"] as const;
export type ChoreSort = "priority" | "room" | "category" | "time-asc" | "time-desc" | "name" | "points";
type SortableChore = { name: string; minutes: number; points: number; created_at: string; last_completed_at: string | null; frequency_days: number | null; one_off: boolean; due_date: string | null };
const normalize = (s: string) => s.normalize("NFC").toLocaleLowerCase();
const aliases: Record<string, string[]> = {
  Kitchen: ["kitchen", "kök", "cocina", "cuisine", "küche", "dishwasher", "diskmaskin", "lavavajillas", "lave-vaisselle", "spülmaschine"],
  "Living room": ["living room", "vardagsrum", "salón", "salon", "wohnzimmer"],
  Bathroom: ["bathroom", "badrum", "baño", "salle de bain", "badezimmer", "toilet", "toalett", "dusch", "shower"],
  Bedroom: ["bedroom", "sovrum", "dormitorio", "chambre", "schlafzimmer", "bed sheet", "bed linen", "lakan", "sängkläder"],
  "Kids' room": ["kids' room", "child's room", "children's room", "barnrum", "barnets rum", "cuarto infantil", "chambre des enfants", "kinderzimmer"],
  Office: ["office", "kontor", "despacho", "bureau", "arbeitszimmer"],
  Laundry: ["laundry", "tvätt", "lavadero", "buanderie", "waschküche", "wash clothes", "washing clothes"],
  Hallway: ["hallway", "hall", "pasillo", "couloir", "flur"],
  Balcony: ["balcony", "balkong", "balcón", "balcon"],
  Garden: ["garden", "trädgård", "jardín", "jardin", "garten", "lawn", "gräsmatta"],
  Garage: ["garage", "garaje"],
};
export function choreCategory(name: string): string {
  const n = normalize(name);
  if (/dish|disk|lavavajillas|vaisselle|geschirr|spül/.test(n)) return "Dishes";
  if (/laundry|wash.*clothes|tvätt|lakan|bed.sheet|ropa|linge|wäsche/.test(n)) return "Laundry tasks";
  if (/plant|water.*(flower|garden)|vattna|pet|feed|mata|hund|katt|dog|cat|djur|animal/.test(n)) return "Plants & pets";
  if (/garden|lawn|trädgård|gräsmatta|balcony|balkong|jard[ií]n|garten/.test(n)) return "Outdoor tasks";
  if (/tidy|organize|sort|plocka|ordna|röj|leksak|toy|ranger|ordenar|aufräum/.test(n)) return "Tidying";
  if (/clean|dust|vacuum|mop|damma|städa|dammsug|torka|skura|limpiar|nettoy|putz|reinig/.test(n)) return "Cleaning";
  return "Other";
}
export function choreRoom(name: string, rooms: readonly string[], details: Record<string, RoomDetail>): string {
  const n = normalize(name);
  const candidates = [...new Set([...rooms, ...STANDARD_ROOMS])].map((room) => ({ room, names: [room, ...(aliases[room] ?? []), ...Object.values(details[room] ?? {}).filter((v): v is string => typeof v === "string")] }));
  const matches = candidates.flatMap(({ room, names }) => names.filter((v) => v.length > 2 && n.includes(normalize(v))).map((v) => ({ room, length: v.length })));
  matches.sort((a, b) => b.length - a.length);
  return matches[0]?.room ?? "General";
}
export function sortChores<T extends SortableChore>(chores: T[], mode: ChoreSort, roomOf: (c: T) => string, now: Date): T[] {
  return [...chores].sort((a, b) => {
    if (mode === "time-asc") return a.minutes - b.minutes || a.name.localeCompare(b.name);
    if (mode === "time-desc") return b.minutes - a.minutes || a.name.localeCompare(b.name);
    if (mode === "points") return b.points - a.points || a.name.localeCompare(b.name);
    if (mode === "name") return a.name.localeCompare(b.name);
    if (mode === "room") return roomOf(a).localeCompare(roomOf(b)) || a.name.localeCompare(b.name);
    if (mode === "category") return choreCategory(a.name).localeCompare(choreCategory(b.name)) || a.name.localeCompare(b.name);
    return Number(isOverdue(b, now)) - Number(isOverdue(a, now));
  });
}