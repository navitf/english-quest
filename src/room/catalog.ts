export type CostumeAnchor = 'head' | 'neck' | 'eyes' | 'hand';

export type Prize =
  | { kind: 'item'; id: string; name: string; emoji: string; costStars: number }
  /** A colouring page made from a word's picture (`public/img/<file ?? wordId>.svg`). */
  | { kind: 'page'; id: string; name: string; wordId: string; file?: string; costStars: number }
  | { kind: 'costume'; id: string; name: string; emoji: string; costStars: number; anchor: CostumeAnchor };

export type ItemPrize = Extract<Prize, { kind: 'item' }>;
export type PagePrize = Extract<Prize, { kind: 'page' }>;
export type CostumePrize = Extract<Prize, { kind: 'costume' }>;

type Entry =
  | Omit<ItemPrize, 'costStars'>
  | Omit<PagePrize, 'costStars'>
  | Omit<CostumePrize, 'costStars'>;

const item = (id: string, name: string, emoji: string): Entry => ({ kind: 'item', id, name, emoji });
const page = (wordId: string, name: string, file?: string): Entry => ({
  kind: 'page',
  id: `page-${wordId}`,
  name,
  wordId,
  ...(file ? { file } : {}),
});
const costume = (id: string, name: string, emoji: string, anchor: CostumeAnchor): Entry => ({
  kind: 'costume',
  id,
  name,
  emoji,
  anchor,
});

/** One prize every 10 stars; the three kinds interleave so each keeps coming. Original item ids are kept. */
const ENTRIES: Entry[] = [
  item('rug', 'Rug', '🟫'),
  item('lamp', 'Lamp', '🪔'),
  page('cat', 'Cat'),
  costume('party-hat', 'Party hat', '🎩', 'head'),
  item('plant', 'Plant', '🪴'),
  item('ball', 'Ball', '⚽'),
  page('flower', 'Flower'),
  item('books', 'Books', '📚'),
  costume('bow', 'Bow', '🎀', 'head'),
  item('bed', 'Bed', '🛏️'),
  page('dog', 'Dog'),
  item('fishbowl', 'Fish bowl', '🐠'),
  costume('sunglasses', 'Sunglasses', '🕶️', 'eyes'),
  item('teddy', 'Teddy', '🧸'),
  page('house', 'House'),
  item('crown', 'Crown', '👑'),
  item('clock', 'Clock', '⏰'),
  costume('scarf', 'Scarf', '🧣', 'neck'),
  page('rabbit', 'Rabbit'),
  item('guitar', 'Guitar', '🎸'),
  item('balloon', 'Balloon', '🎈'),
  costume('costume-crown', 'Crown', '👑', 'head'),
  page('tree', 'Tree'),
  item('robot', 'Robot', '🤖'),
  item('cake', 'Cake', '🎂'),
  costume('magic-wand', 'Magic wand', '🪄', 'hand'),
  page('fox', 'Fox', 'companion-fox'),
  item('rocket', 'Rocket', '🚀'),
  item('trophy', 'Trophy', '🏆'),
  page('star', 'Star'),
];

export const PRIZES: Prize[] = ENTRIES.map((e, i) => ({ ...e, costStars: (i + 1) * 10 }) as Prize);

export const prize = (id: string): Prize | undefined => PRIZES.find((p) => p.id === id);

export const roomItem = (id: string): ItemPrize | undefined => {
  const p = prize(id);
  return p?.kind === 'item' ? p : undefined;
};
export const pagePrize = (id: string): PagePrize | undefined => {
  const p = prize(id);
  return p?.kind === 'page' ? p : undefined;
};
export const costumePrize = (id: string): CostumePrize | undefined => {
  const p = prize(id);
  return p?.kind === 'costume' ? p : undefined;
};

/** The SVG picture a colouring page is drawn from. */
export const pageSrc = (p: PagePrize) => `${import.meta.env.BASE_URL}img/${p.file ?? p.wordId}.svg`;

/** The first not-yet-unlocked prize the star total can afford, or null. */
export function nextUnlock(stars: number, unlocked: string[]): Prize | null {
  return PRIZES.find((p) => !unlocked.includes(p.id) && p.costStars <= stars) ?? null;
}

/** Prizes that sit in the room (items and framed pages); costumes are worn instead. */
const PLACEABLE = PRIZES.filter((p) => p.kind !== 'costume').map((p) => p.id);
export const isPlaceable = (id: string) => PLACEABLE.includes(id);

/** Default position (percent) for a room prize: spread along a 6-column grid on the wall and floor. */
export function defaultPosition(id: string): { x: number; y: number } {
  const i = Math.max(0, PLACEABLE.indexOf(id));
  return { x: 4 + (i % 6) * 15, y: 6 + Math.floor(i / 6) * 16 };
}
