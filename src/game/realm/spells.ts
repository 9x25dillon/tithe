import type { Element } from './elements';

/**
 * The magic of Part III, split across the party. Ysra's spells work the world through
 * `env.apply`, so they light what a brazier lights; Hedra at her side does the direct harm
 * (see the `cast` mode in RealmAllies). Every flood stone she has touched deepens her Breath.
 */
export const SPELLS: Partial<Record<Element, { name: string; cost: number; reach: number }>> = {
  fire: { name: 'Fire', cost: 12, reach: 5 },
  wind: { name: 'Wind', cost: 14, reach: 9 },
  water: { name: 'Water', cost: 10, reach: 6 },
  earth: { name: 'Earth', cost: 16, reach: 2 },
};

const BASE_BREATH = 30;
const BREATH_PER_STONE = 3;
export const BREATH_PER_SECOND = 3;

export const maxBreath = (stones: number): number => BASE_BREATH + stones * BREATH_PER_STONE;
