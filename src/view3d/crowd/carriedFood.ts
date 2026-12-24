import { carriedKind } from '@application/SnapshotBuffer';

/**
 * How a carried bite looks (M1-06): about a worker's own mass (1 mg, ~1 mm³), so a ball of
 * 0.6 mm, a little flattened; its colour by food kind (sRGB). Liquid food is not drawn here:
 * it fills the crop, and the gaster swells (CrowdMaterial). A young one a nurse carries (M2-02)
 * shows as the same ball in its colour, for now.
 */
export const CARRIED_BITE = {
  radiusMm: 0.6,
  squash: [1, 0.8, 0.9],
  colors: {
    honeydew: '#d9b25a',
    insect: '#5e4c3c',
    seeds: '#efe2b4',
    biscuit: '#d4a35b',
    apple: '#e7d79a',
    water: '#bfe0ee',
    // A piece of a killed insect (MS-09): what is under its shell.
    preyBeetle: '#6d5a3a',
    preyNymph: '#8a6f45',
    preyLarva: '#5c5560',
    preyCaterpillar: '#8fa658',
    preySpider: '#6b543d',
    // Water from a puddle (M5-02d), as from a rain drop.
    puddle: '#bfe0ee',
    // The forest's fruit (M5-02f): juice goes in the crop; a nut's kernel is carried.
    strawberry: '#d8443a',
    raspberry: '#c8324f',
    blackberry: '#3a2236',
    bilberry: '#3b3f6b',
    sloe: '#4a4f7a',
    wildApple: '#e7d79a',
    wildPear: '#e9dfa0',
    acorn: '#e9dcb4',
    hazelnut: '#efe3c2',
    // The rare materials (M5-05a): amber resin, brown needles, a pale violet seed.
    resin: '#d98a22',
    needles: '#8c5c33',
    violetSeed: '#c8a876',
    // The rare prey and their chitin (M5-05b).
    preyCarabus: '#5c6b34',
    preyGrub: '#e6d6b2',
    preyElater: '#6b4a35',
    chitin: '#6f9a2e',
    bigCaterpillar: '#a9bf6a',
    woodGrubs: '#ecdcb6',
    nectar: '#f0c75a',
    earthworm: '#b5705f',
    // Mixed bites out of a depot (M8-03).
    depot: '#b08d57',
    // The nest's waste (M1-10): a dark crumbly clump, like the midden's.
    waste: '#4a3b2c',
    // A dead nestmate on its way to the midden (M2-03): dark as a worker.
    corpse: '#2a2019',
    // An aphid on its way to a new plant (M2-08c), as dark as the ones on the stalk.
    aphid: '#6b3a2a',
    // A pellet of humus and loam (M3-01).
    soil: '#5a4632',
    // The young a nurse carries (M2-02), in their models' colours: pearly eggs, a creamy
    // larva, a straw-coloured cocoon.
    egg: '#f3efe2',
    larva: '#efe6d0',
    pupa: '#d9c493',
  },
} as const;

/** Colours per carried code (code 0 carries nothing), for the material's table. */
export function carriedColors(): string[] {
  const colors: string[] = ['#000000'];
  for (let code = 1; ; code++) {
    const kind = carriedKind(code);
    if (!kind) return colors;
    colors.push(CARRIED_BITE.colors[kind]);
  }
}

/** A full crop widens the gaster by this share, and lengthens it by this. */
export const CROP_SWELL = { across: 0.32, along: 0.18 } as const;
