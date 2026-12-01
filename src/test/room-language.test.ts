import { describe, expect, it } from "vitest";
import { readRoomDetails, roomDisplayName, roomResultSchema } from "@/lib/rooms";
import { householdContext } from "@/components/planner/context";

const closet = { original: "klädkammare", kind: "walk-in closet", en: "Walk-in closet", sv: "Klädkammare", es: "Vestidor", fr: "Dressing", de: "Begehbarer Kleiderschrank" };
describe("custom room identity and language", () => {
  it("displays klädkammare in the chosen language without changing its identity", () => {
    const details = readRoomDetails({ klädkammare: closet });
    expect(roomDisplayName("klädkammare", details, "en")).toBe("Walk-in closet");
    expect(roomDisplayName("klädkammare", details, "sv")).toBe("Klädkammare");
    expect(roomDisplayName("klädkammare", details, "de")).toBe("Begehbarer Kleiderschrank");
    expect(details["klädkammare"]?.kind).toBe("walk-in closet");
    expect(details["klädkammare"]?.original).toBe("klädkammare");
  });
  it("preserves unknown names until classification is available", () => {
    expect(roomDisplayName("My room", {}, "sv")).toBe("My room");
    expect(readRoomDetails({ broken: { en: "Closet" } })).toEqual({});
    expect(roomResultSchema.safeParse({ rooms: [{ original: "klädkammare" }] }).success).toBe(false);
  });
  it("sends the closet room type to chore suggestions", () => {
    const context = householdContext({ rooms: ["klädkammare"], room_details: { klädkammare: closet } }, [], []);
    expect(context.room_types).toEqual([{ original: "klädkammare", room_type: "walk-in closet" }]);
  });
});