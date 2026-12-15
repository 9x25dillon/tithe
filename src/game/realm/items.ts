import { T, type TileId } from './tiles';

/** Everything that stacks in the inventory. Saved by name, so ids are stable strings. */
export type ItemId =
  | 'dirt' | 'stone' | 'wood' | 'copper' | 'iron' | 'soulstone'
  | 'gel' | 'bone' | 'ecto' | 'herb' | 'torch' | 'potion' | 'bolt' | 'cannon'
  | 'fireward' | 'gills' | 'tonic'
  | 'bed' | 'chest' | 'campfire';

export const ITEM_NAME: Record<ItemId, string> = {
  dirt: 'Dirt', stone: 'Stone', wood: 'Wood', copper: 'Copper Ore', iron: 'Iron Ore', soulstone: 'Soulstone',
  gel: 'Grave Gel', bone: 'Bone', ecto: 'Shade Residue', herb: 'Nightbloom', torch: 'Torch', potion: 'Healing Draught', bolt: 'Iron Bolt', cannon: 'Cannon Shot',
  fireward: 'Pitch Salve', gills: 'Drowner\'s Draught', tonic: 'Strength Tonic',
  bed: 'Wayfarer Bed', chest: 'Storage Chest', campfire: 'Campfire',
};

export const ITEM_ICON: Record<ItemId, string> = {
  dirt: '🟫', stone: '🪨', wood: '🪵', copper: '🟠', iron: '⚪', soulstone: '🔴',
  gel: '🫧', bone: '🦴', ecto: '👻', herb: '🌸', torch: '🔥', potion: '🧪', bolt: '➶', cannon: '💣',
  fireward: '🧯', gills: '🫁', tonic: '💪',
  bed: '🛏', chest: '📦', campfire: '🔥',
};

/** what placing an item puts into the world */
export const PLACES: Partial<Record<ItemId, TileId>> = { dirt: T.DIRT, stone: T.STONE, wood: T.WOOD, torch: T.TORCH };

/** The Long Tally, reforged. Always on the attack button, whatever the hotbar holds. */
export const SWORDS = [
  { name: 'The Long Tally', damage: 18 },
  { name: 'The Long Tally, Copper-Bound', damage: 26 },
  { name: 'The Long Tally, Iron-Edged', damage: 36 },
  { name: 'The Long Tally, Soul-Tempered', damage: 52 },
] as const;

/** every pick digs this much faster than a tile's `hardness` says (the user found digging slow, Nov 19) */
export const MINE_SPEED = 2.5;

/** mining speed multiplier by tier; tier also gates ore (TileInfo.minPick) */
export const PICKAXES = [
  { name: 'Worn Pickaxe', speed: 1 },
  { name: 'Copper Pickaxe', speed: 1.7 },
  { name: 'Iron Pickaxe', speed: 2.6 },
] as const;

/** the hotbar: fixed slots, keys 1-9 and 0 / LB-RB / mouse wheel */
export type HotbarSlot = 'bolt' | 'cannon' | 'pickaxe' | 'dirt' | 'stone' | 'wood' | 'torch' | 'potion' | BrewId;
export const HOTBAR: HotbarSlot[] = ['bolt', 'pickaxe', 'dirt', 'stone', 'wood', 'torch', 'potion', 'fireward', 'gills', 'tonic', 'cannon'];

/** timed brews for surviving the levels. Using the slot drinks one. */
export type BrewId = 'fireward' | 'gills' | 'tonic';
export const BREWS: Record<BrewId, { ms: number; effect: string }> = {
  fireward: { ms: 90_000, effect: 'half burning pitch damage' },
  gills: { ms: 120_000, effect: 'breathe underwater' },
  tonic: { ms: 60_000, effect: '+50% sword damage' },
};
export const BREW_IDS = Object.keys(BREWS) as BrewId[];

export const POTION_HEAL = 50;

export interface Recipe {
  id: string;
  name: string;
  cost: Partial<Record<ItemId, number>>;
  gives: { item: ItemId; count: number } | { sword: number } | { pickaxe: number };
}

/** alchemy and smithing on one bench */
export const RECIPES: Recipe[] = [
  { id: 'torch', name: 'Torches ×4', cost: { wood: 1, gel: 1 }, gives: { item: 'torch', count: 4 } },
  { id: 'potion', name: 'Healing Draught', cost: { herb: 2, gel: 1 }, gives: { item: 'potion', count: 1 } },
  { id: 'bolt', name: 'Iron Bolts ×8', cost: { copper: 2, wood: 1 }, gives: { item: 'bolt', count: 8 } },
  { id: 'cannon', name: 'Cannon Shot ×3', cost: { iron: 2, bone: 1 }, gives: { item: 'cannon', count: 3 } },
  { id: 'copperPick', name: 'Copper Pickaxe', cost: { copper: 10, wood: 3 }, gives: { pickaxe: 1 } },
  { id: 'copperSword', name: 'Copper-Bind Long Tally', cost: { copper: 8, wood: 2 }, gives: { sword: 1 } },
  { id: 'ironPick', name: 'Iron Pickaxe', cost: { iron: 12, wood: 3 }, gives: { pickaxe: 2 } },
  { id: 'ironSword', name: 'Iron-Edge Long Tally', cost: { iron: 10, wood: 2 }, gives: { sword: 2 } },
  { id: 'soulSword', name: 'Soul-Temper Long Tally', cost: { soulstone: 12, bone: 6, ecto: 3 }, gives: { sword: 3 } },
  { id: 'fireward', name: 'Pitch Salve ×2', cost: { herb: 1, gel: 2, copper: 1 }, gives: { item: 'fireward', count: 2 } },
  { id: 'gills', name: 'Drowner\'s Draught ×2', cost: { herb: 2, gel: 1 }, gives: { item: 'gills', count: 2 } },
  { id: 'tonic', name: 'Strength Tonic', cost: { herb: 2, bone: 2 }, gives: { item: 'tonic', count: 1 } },
];
