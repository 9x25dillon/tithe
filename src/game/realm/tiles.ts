import type { ItemId } from './items';

/**
 * Tile ids. 0 is air. Ids are stored in saves, so never
 * renumber - only append.
 */
export const T = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  WOOD: 4, // placed planks
  COPPER: 5,
  IRON: 6,
  SOULSTONE: 7,
  BEDROCK: 8,
  TRUNK: 9,
  LEAVES: 10,
  TORCH: 11,
  HERB: 12,
  LAVA: 15, // burning pitch; not solid: burns on contact
  WATER: 18, // not solid: swim, and hold your breath
  PORTAL: 23, // a door: stand in it and press down
  WARD: 24, // unbreakable level bounds and boss walls
  BARRICADE: 25, // the road's story gates and level gates
  EXIT: 26, // the way out of a level: stand in it and press down
  COBBLE: 30,
  PLASTER: 31,
  ROOF: 32,
  CASTLE: 33,
  SEWER: 34,
  FLESH: 35,
  STAKE: 36, // scenery: not solid
  BARS: 37, // scenery: not solid
  CRATE: 38, // solid: a blow breaks it
  CANVAS: 39, // tents: scenery that burns
  BRUSH: 40, // not solid: burns, and hides you
  MUD: 41, // solid: slows you
  LADDER: 42, // not solid: climb it
  PALISADE: 43, // solid: burns, and a heavy blow breaks it
  OIL: 44, // a film on the floor: burns fast, and you slip on it
  ROPE: 45, // not solid: a blow cuts it
  ROTTEN: 46, // solid: gives way under you
  OLDSTONE: 47, // not solid: older than the kingdom. Stand at it and press down
  BRAZIER: 48, // not solid: always lit, a blow tips it over
  BOUGH: 49, // solid: living wood too wet and old to burn
  WEB: 50, // not solid: drags at you, and goes up at a touch
  RAISED: 51, // solid: stone called up by a spell. It goes back down on its own
  DECK: 52, // solid: tarred ship's planks, too wet to burn, so no fire can sink a route
} as const;
export type TileId = (typeof T)[keyof typeof T];

export interface TileInfo {
  name: string;
  /** blocks movement */
  solid: boolean;
  /** ms to mine with the starting pickaxe; Infinity = unbreakable */
  hardness: number;
  /** pickaxe tier needed to mine it at all */
  minPick: number;
  drop?: ItemId;
  /** light radius in px (torches) */
  light?: number;
  /** tileset colors: base, highlight */
  color: [number, number];
}

export const TILE_INFO: Record<number, TileInfo> = {
  [T.GRASS]: { name: 'Grass', solid: true, hardness: 260, minPick: 0, drop: 'dirt', color: [0x241b13, 0x4e5230] },
  [T.DIRT]: { name: 'Dirt', solid: true, hardness: 240, minPick: 0, drop: 'dirt', color: [0x2c2017, 0x3d2c1f] },
  [T.STONE]: { name: 'Stone', solid: true, hardness: 620, minPick: 0, drop: 'stone', color: [0x2c2d33, 0x45464e] },
  [T.WOOD]: { name: 'Wood', solid: true, hardness: 320, minPick: 0, drop: 'wood', color: [0x3f2a18, 0x5e4226] },
  [T.COPPER]: { name: 'Copper Ore', solid: true, hardness: 850, minPick: 0, drop: 'copper', color: [0x2c2d33, 0x9c5b34] },
  [T.IRON]: { name: 'Iron Ore', solid: true, hardness: 1150, minPick: 1, drop: 'iron', color: [0x2c2d33, 0x9aa0a8] },
  [T.SOULSTONE]: { name: 'Soulstone', solid: true, hardness: 1600, minPick: 2, drop: 'soulstone', color: [0x1b0a1e, 0xb0132f] },
  [T.BEDROCK]: { name: 'Bedrock', solid: true, hardness: Infinity, minPick: 99, color: [0x0a090e, 0x17151e] },
  [T.TRUNK]: { name: 'Tree', solid: false, hardness: 380, minPick: 0, drop: 'wood', color: [0x2a1c10, 0x41301e] },
  [T.LEAVES]: { name: 'Leaves', solid: false, hardness: 60, minPick: 0, color: [0x1c2214, 0x333a1f] },
  [T.TORCH]: { name: 'Torch', solid: false, hardness: 40, minPick: 0, drop: 'torch', light: 170, color: [0x000000, 0xfbbf24] },
  [T.HERB]: { name: 'Nightbloom', solid: false, hardness: 40, minPick: 0, drop: 'herb', color: [0x000000, 0xa78bfa] },
  [T.LAVA]: { name: 'Burning Pitch', solid: false, hardness: Infinity, minPick: 99, light: 70, color: [0xc2410c, 0xfbbf24] },
  [T.WATER]: { name: 'Foul Water', solid: false, hardness: Infinity, minPick: 99, color: [0x1e3a3a, 0x3f6f62] },
  [T.PORTAL]: { name: 'Door', solid: false, hardness: Infinity, minPick: 99, light: 90, color: [0x1c1208, 0xd97706] },
  [T.WARD]: { name: 'Warded Stone', solid: true, hardness: Infinity, minPick: 99, color: [0x0e0c11, 0x24212a] },
  [T.BARRICADE]: { name: 'Barricade', solid: true, hardness: Infinity, minPick: 99, color: [0x1f140b, 0x46321b] },
  [T.EXIT]: { name: 'Way Out', solid: false, hardness: Infinity, minPick: 99, light: 150, color: [0x111827, 0xfde68a] },
  [T.COBBLE]: { name: 'Cobbles', solid: true, hardness: Infinity, minPick: 99, color: [0x25242a, 0x3d3c44] },
  [T.PLASTER]: { name: 'Plaster', solid: true, hardness: Infinity, minPick: 99, color: [0x35302c, 0x4b453f] },
  [T.ROOF]: { name: 'Roof Tiles', solid: true, hardness: Infinity, minPick: 99, color: [0x2c1411, 0x4f211b] },
  [T.CASTLE]: { name: 'Castle Stone', solid: true, hardness: Infinity, minPick: 99, color: [0x1b1c23, 0x31333d] },
  [T.SEWER]: { name: 'Sewer Brick', solid: true, hardness: Infinity, minPick: 99, color: [0x151e1a, 0x2a3a30] },
  [T.FLESH]: { name: 'Living Stone', solid: true, hardness: Infinity, minPick: 99, color: [0x2a0a14, 0x63142c] },
  [T.STAKE]: { name: 'Stake', solid: false, hardness: Infinity, minPick: 99, light: 60, color: [0x000000, 0x3f2c17] },
  [T.BARS]: { name: 'Iron Bars', solid: false, hardness: Infinity, minPick: 99, color: [0x000000, 0x4b5563] },
  [T.CRATE]: { name: 'Crate', solid: true, hardness: Infinity, minPick: 99, color: [0x3f2b16, 0x5d4525] },
  [T.CANVAS]: { name: 'Canvas', solid: false, hardness: Infinity, minPick: 99, color: [0x3a3429, 0x524a3b] },
  [T.BRUSH]: { name: 'Brush', solid: false, hardness: Infinity, minPick: 99, color: [0x000000, 0x394a22] },
  [T.MUD]: { name: 'Mud', solid: true, hardness: Infinity, minPick: 99, color: [0x1c150e, 0x2c2214] },
  [T.LADDER]: { name: 'Ladder', solid: false, hardness: Infinity, minPick: 99, color: [0x000000, 0x8f6a3a] },
  [T.PALISADE]: { name: 'Palisade', solid: true, hardness: Infinity, minPick: 99, color: [0x2a1c0e, 0x463116] },
  [T.OIL]: { name: 'Spilled Oil', solid: false, hardness: Infinity, minPick: 99, color: [0x000000, 0x2a2410] },
  [T.ROPE]: { name: 'Rope', solid: false, hardness: Infinity, minPick: 99, color: [0x000000, 0xb09a6b] },
  [T.ROTTEN]: { name: 'Rotten Boards', solid: true, hardness: Infinity, minPick: 99, color: [0x241d13, 0x3a3020] },
  [T.OLDSTONE]: { name: 'Flood Stone', solid: false, hardness: Infinity, minPick: 99, light: 70, color: [0x1d242c, 0x6fc3b2] },
  [T.BOUGH]: { name: 'Bough', solid: true, hardness: Infinity, minPick: 99, color: [0x1d1610, 0x3a2c1c] },
  [T.DECK]: { name: 'Deck', solid: true, hardness: Infinity, minPick: 99, color: [0x24180e, 0x4a3522] },
  [T.RAISED]: { name: 'Raised Stone', solid: true, hardness: Infinity, minPick: 99, color: [0x2a2620, 0x5a5346] },
  [T.WEB]: { name: 'Web', solid: false, hardness: Infinity, minPick: 99, color: [0x000000, 0x8d9184] },
  [T.BRAZIER]: { name: 'Brazier', solid: false, hardness: Infinity, minPick: 99, light: 120, color: [0x000000, 0xf97316] },
};

/** tiles you're *in* rather than standing on */
export const LIQUIDS: number[] = [T.LAVA, T.WATER];

export const SOLID_TILES = Object.entries(TILE_INFO).filter(([, t]) => t.solid).map(([id]) => Number(id));

export function isSolid(id: number): boolean {
  return !!TILE_INFO[id]?.solid;
}
