import type { ItemId } from './items';

/**
 * Everything that hunts Ysra. Overworld creatures spawn around the player
 * off-screen by depth and time of day; men-at-arms mostly come from a
 * level's authored waves (see story/chapters.ts).
 */
export type RealmEnemyId = 'slime' | 'crawler' | 'shade' | 'eel' | 'thug' | 'soldier' | 'hunter' | 'guard' | 'spawn' | 'hound' | 'houndknight' | 'gnawer' | 'stonewalker' | 'whiterider' | 'mothguard' | 'corsair' | 'drowned' | 'ashkar' | 'ashkarbow' | 'warbeast' | 'vatthing' | 'paleflock' | 'chainknight' | 'penitent' | 'rat' | 'cultist';

/** hop: leaps at you · walk: closes, warns, strikes (only the strike hurts), jumps walls · fly: drifts at you · swim: only moves through water · shoot: keeps its distance and fires */
export type RealmEnemyAi = 'hop' | 'walk' | 'fly' | 'swim' | 'shoot';

export interface RealmEnemyDef {
  id: RealmEnemyId;
  name: string;
  texture: string;
  hp: number;
  damage: number;
  speed: number;
  ai: RealmEnemyAi;
  /** drifts through rock (shades); everything else collides with the tiles */
  phasing: boolean;
  drop: ItemId;
  dropMax: number;
}

export const REALM_ENEMIES: Record<RealmEnemyId, RealmEnemyDef> = {
  slime: { id: 'slime', name: 'Grave Slime', texture: 'realm_slime', hp: 24, damage: 8, speed: 70, ai: 'hop', phasing: false, drop: 'gel', dropMax: 2 },
  crawler: { id: 'crawler', name: 'Bone Crawler', texture: 'realm_crawler', hp: 42, damage: 12, speed: 85, ai: 'walk', phasing: false, drop: 'bone', dropMax: 2 },
  // the dead come out after dark
  shade: { id: 'shade', name: 'Tithe-Shade', texture: 'realm_shade', hp: 30, damage: 10, speed: 80, ai: 'fly', phasing: true, drop: 'ecto', dropMax: 1 },
  eel: { id: 'eel', name: 'Drain Eel', texture: 'realm_eel', hp: 30, damage: 12, speed: 100, ai: 'swim', phasing: false, drop: 'gel', dropMax: 1 },
  thug: { id: 'thug', name: 'Road Thug', texture: 'realm_thug', hp: 30, damage: 9, speed: 90, ai: 'walk', phasing: false, drop: 'copper', dropMax: 1 },
  soldier: { id: 'soldier', name: 'Baron\'s Man', texture: 'realm_soldier', hp: 54, damage: 13, speed: 80, ai: 'walk', phasing: false, drop: 'copper', dropMax: 2 },
  hunter: { id: 'hunter', name: 'Heretic-Hunter', texture: 'realm_hunter', hp: 36, damage: 11, speed: 70, ai: 'shoot', phasing: false, drop: 'bone', dropMax: 1 },
  guard: { id: 'guard', name: 'Castle Guard', texture: 'realm_guard', hp: 90, damage: 17, speed: 75, ai: 'walk', phasing: false, drop: 'iron', dropMax: 1 },
  hound: { id: 'hound', name: 'War Hound', texture: 'realm_hound', hp: 22, damage: 9, speed: 170, ai: 'hop', phasing: false, drop: 'bone', dropMax: 1 },
  houndknight: { id: 'houndknight', name: 'Hound Knight', texture: 'realm_houndknight', hp: 76, damage: 15, speed: 95, ai: 'walk', phasing: false, drop: 'iron', dropMax: 1 },
  gnawer: { id: 'gnawer', name: 'Noon-Gnawer', texture: 'realm_gnawer', hp: 58, damage: 15, speed: 115, ai: 'walk', phasing: false, drop: 'ecto', dropMax: 1 },
  // out of the stories, and they don't know the stories are over
  stonewalker: { id: 'stonewalker', name: 'Something from a Story', texture: 'realm_stonewalker', hp: 130, damage: 20, speed: 76, ai: 'walk', phasing: false, drop: 'ecto', dropMax: 2 },
  whiterider: { id: 'whiterider', name: 'Rider in White', texture: 'realm_whiterider', hp: 100, damage: 18, speed: 96, ai: 'walk', phasing: false, drop: 'iron', dropMax: 1 },
  mothguard: { id: 'mothguard', name: 'Court Moth', texture: 'realm_mothguard', hp: 34, damage: 11, speed: 118, ai: 'fly', phasing: true, drop: 'ecto', dropMax: 1 },
  corsair: { id: 'corsair', name: 'Tull\'s Man', texture: 'realm_corsair', hp: 62, damage: 14, speed: 108, ai: 'walk', phasing: false, drop: 'copper', dropMax: 2 },
  drowned: { id: 'drowned', name: 'Drowned Sailor', texture: 'realm_drowned', hp: 74, damage: 15, speed: 86, ai: 'walk', phasing: false, drop: 'bone', dropMax: 1 },
  ashkar: { id: 'ashkar', name: 'Ashkar Spearman', texture: 'realm_ashkar', hp: 84, damage: 16, speed: 92, ai: 'walk', phasing: false, drop: 'iron', dropMax: 1 },
  ashkarbow: { id: 'ashkarbow', name: 'Ashkar Archer', texture: 'realm_ashkarbow', hp: 46, damage: 13, speed: 74, ai: 'shoot', phasing: false, drop: 'bone', dropMax: 1 },
  warbeast: { id: 'warbeast', name: 'War-Beast', texture: 'realm_warbeast', hp: 70, damage: 15, speed: 165, ai: 'hop', phasing: false, drop: 'bone', dropMax: 2 },
  // soldiers, grown ones, before they went in the vat
  vatthing: { id: 'vatthing', name: 'Vat-Grown', texture: 'realm_vatthing', hp: 150, damage: 21, speed: 72, ai: 'walk', phasing: false, drop: 'ecto', dropMax: 2 },
  // grown people, once: the wood has been at them a long time
  paleflock: { id: 'paleflock', name: 'Pale Flock', texture: 'realm_paleflock', hp: 46, damage: 13, speed: 130, ai: 'fly', phasing: true, drop: 'ecto', dropMax: 1 },
  chainknight: { id: 'chainknight', name: 'Assay Guard', texture: 'realm_chainknight', hp: 96, damage: 17, speed: 82, ai: 'walk', phasing: false, drop: 'iron', dropMax: 1 },
  penitent: { id: 'penitent', name: 'Penitent', texture: 'realm_penitent', hp: 32, damage: 10, speed: 112, ai: 'walk', phasing: false, drop: 'gel', dropMax: 1 },
  rat: { id: 'rat', name: 'Plague Rat', texture: 'realm_rat', hp: 14, damage: 7, speed: 150, ai: 'hop', phasing: false, drop: 'bone', dropMax: 1 },
  cultist: { id: 'cultist', name: 'Noon Cultist', texture: 'realm_cultist', hp: 52, damage: 15, speed: 104, ai: 'walk', phasing: false, drop: 'ecto', dropMax: 1 },
  spawn: { id: 'spawn', name: 'Silt Spawn', texture: 'realm_spawn', hp: 28, damage: 12, speed: 100, ai: 'hop', phasing: false, drop: 'ecto', dropMax: 1 },
};

/** which creatures can appear here: depth in tiles below the surface, and whether it's night */
export function spawnTable(depthTiles: number, night: boolean): RealmEnemyId[] {
  if (depthTiles > 60) return ['crawler', 'shade', 'crawler'];
  if (depthTiles > 12) return ['crawler', 'slime'];
  return night ? ['shade', 'slime', 'shade'] : ['slime', 'thug'];
}

export function spawnCap(depthTiles: number, night: boolean): number {
  if (depthTiles > 12) return 6;
  return night ? 7 : 3;
}
