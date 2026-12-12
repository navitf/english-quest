export interface RoomItem {
  id: string;
  name: string;
  emoji: string;
  costStars: number;
}

export const ROOM_ITEMS: RoomItem[] = [
  { id: 'rug', name: 'Rug', emoji: '🟩', costStars: 10 },
  { id: 'lamp', name: 'Lamp', emoji: '🪔', costStars: 20 },
  { id: 'plant', name: 'Plant', emoji: '🪴', costStars: 30 },
  { id: 'ball', name: 'Ball', emoji: '⚽', costStars: 40 },
  { id: 'books', name: 'Books', emoji: '📚', costStars: 50 },
  { id: 'bed', name: 'Bed', emoji: '🛏️', costStars: 60 },
  { id: 'fishbowl', name: 'Fish bowl', emoji: '🐠', costStars: 70 },
  { id: 'crown', name: 'Crown', emoji: '👑', costStars: 80 },
];

export const roomItem = (id: string) => ROOM_ITEMS.find((i) => i.id === id);

/** The first not-yet-unlocked item the star total can afford, or null. */
export function nextUnlock(stars: number, unlocked: string[]): string | null {
  return ROOM_ITEMS.find((i) => !unlocked.includes(i.id) && i.costStars <= stars)?.id ?? null;
}

/** Default position (percent) for an item: spread along a 4-column grid in the upper room. */
export function defaultPosition(id: string): { x: number; y: number } {
  const i = Math.max(0, ROOM_ITEMS.findIndex((r) => r.id === id));
  return { x: 8 + (i % 4) * 22, y: 10 + Math.floor(i / 4) * 28 };
}
