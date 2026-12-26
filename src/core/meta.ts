import type { GameState, PrestigeCurrency, RegardBreakdown, TraitName, UpgradeDef } from './types.ts';
import { CONSTANTS, PIP_UPGRADES, REGARD } from '../config/meta.ts';
import { geo } from './math.ts';

const pipDefs: UpgradeDef[] = PIP_UPGRADES.map((p) => ({
  id: p.id,
  name: p.name,
  description: '+1 attention.',
  kind: 'prestige',
  currency: p.currency,
  cost: () => p.cost,
  max: 1,
  visible: (_s, ctx) => p.after === null || ctx.owned(p.after) > 0,
}));

const gift = (id: string, name: string, description: string, cost: (n: number) => number, max: number): UpgradeDef => ({
  id, name, description, kind: 'prestige', currency: 'regard', cost, max,
});

const giftDefs: UpgradeDef[] = [
  gift('regard.muscle', 'Muscle Memory', 'Every layer starts with one more free level of its primary multiplier.',
    geo(REGARD.muscleMemory.base, REGARD.muscleMemory.growth), REGARD.muscleMemory.max),
  gift('regard.room', 'A Little More Room', '+1 permanent attention pip.',
    geo(REGARD.moreRoom.base, REGARD.moreRoom.growth), REGARD.moreRoom.max),
  gift('regard.study', 'Quick Study', 'Game speed x1.25 in layers you have cleared before.',
    geo(REGARD.quickStudy.base, REGARD.quickStudy.growth), REGARD.quickStudy.max),
  gift('regard.archives', 'Better Archives', 'Choose which three ghosts you meet in the war.', () => REGARD.archives, 1),
  gift('regard.kindness', 'Kindness of Strangers', 'The first failure in each layer arrives 60 s later.', () => REGARD.kindness.cost, 1),
  gift('regard.constants', 'Constants of Nature', 'Before each loop, shift one global constant by 25%.', () => REGARD.constants.cost, 1),
];

export const sharedUpgrades: readonly UpgradeDef[] = [...pipDefs, ...giftDefs];
export const pipUpgradeIds: readonly string[] = PIP_UPGRADES.map((p) => p.id);

export const PRESTIGE_LABELS: Record<PrestigeCurrency | 'regard', string> = {
  lessons: 'Lessons', precepts: 'Precepts', perspective: 'Perspective', fossils: 'Fossils', regard: 'Regard',
};
export const isPrestige = (c: string): c is PrestigeCurrency =>
  c === 'lessons' || c === 'precepts' || c === 'perspective' || c === 'fossils';

export function strongTraits(state: GameState): TraitName[] {
  const t = state.legacy.nextTraits;
  return t ? (Object.keys(t) as TraitName[]).filter((k) => Math.abs(t[k]) >= REGARD.strongTrait) : [];
}

/** Regard for ending the current loop (design 5.1). */
export function regardGain(state: GameState): RegardBreakdown {
  const lines: RegardBreakdown['lines'] = [{ label: 'You looked', amount: REGARD.base }];
  const add = (label: string, amount: number) => { if (amount !== 0) lines.push({ label, amount }); };
  add('A light touch', Math.max(0, Math.floor((100 - state.legacy.contamination) / 20)));
  add('Concords', REGARD.perConcord * state.legacy.concords);
  add('Variations', REGARD.perVariation * state.meta.variations.length);
  add('Challenges', REGARD.perChallenge * state.meta.challengesThisLoop);
  for (const c of CONSTANTS) {
    const shift = Math.sign((state.meta.constants[c.id] ?? 1) - 1);
    add(c.name, shift * c.harder * REGARD.perConstant);
  }
  const fresh = strongTraits(state).filter((t) => !state.meta.strongTraitsSeen.includes(t));
  add('Something new', REGARD.perStrongTrait * fresh.length);
  return { total: lines.reduce((a, l) => a + l.amount, 0), lines };
}
