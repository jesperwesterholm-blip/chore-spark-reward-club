export function addRoom(rooms: string[], name: string): string[] {
  const trimmed = name.trim();
  if (!trimmed || rooms.some((room) => room.toLowerCase() === trimmed.toLowerCase())) return rooms;
  return [...rooms, trimmed];
}