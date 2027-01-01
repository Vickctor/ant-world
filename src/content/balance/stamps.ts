/**
 * The field journal's stamps (M2-07, ADR-0041), in the journal's order: what earns each. The
 * owner chose the four rows (the young, the colony's size, the garden, the time in the garden)
 * and these firsts. A stamp's name, goal, fact and source are UI text (src/ui/i18n), its
 * drawing a UI component.
 */
export const STAMP_BOOK = [
  { id: 'firstEgg', group: 'brood', when: { kind: 'laid' } },
  { id: 'firstPupa', group: 'brood', when: { kind: 'pupated' } },
  { id: 'firstWorker', group: 'brood', when: { kind: 'hatched' } },
  // The colony's goal (M6-02): its young queens fly off to found colonies of their own.
  { id: 'firstFlight', group: 'brood', when: { kind: 'flown' } },
  // 10 is left out: a new colony starts with 12 workers. 300 waits for the bigger nest of M3:
  // the nest has room for about 300 ants and their young together (COLONY_ROOM).
  { id: 'workers25', group: 'size', when: { kind: 'workers', count: 25 } },
  { id: 'workers50', group: 'size', when: { kind: 'workers', count: 50 } },
  { id: 'workers100', group: 'size', when: { kind: 'workers', count: 100 } },
  { id: 'workers200', group: 'size', when: { kind: 'workers', count: 200 } },
  { id: 'aphids', group: 'garden', when: { kind: 'aphids' } },
  // Honeydew from a plant's aphids or a drop of it in the grass.
  { id: 'honeydew', group: 'garden', when: { kind: 'tasted', food: 'honeydew' } },
  { id: 'insect', group: 'garden', when: { kind: 'tasted', food: 'insect' } },
  { id: 'seeds', group: 'garden', when: { kind: 'tasted', food: 'seeds' } },
  // Since M5-02f (ADR-0093) no biscuit or apple slice comes: these two stamps are the forest's
  // nuts and fallen fruit now; an old save's crumb or slice still counts.
  {
    id: 'biscuit',
    group: 'garden',
    when: { kind: 'tasted', food: ['acorn', 'hazelnut', 'biscuit'] },
  },
  {
    id: 'apple',
    group: 'garden',
    when: {
      kind: 'tasted',
      food: [
        'strawberry',
        'raspberry',
        'blackberry',
        'bilberry',
        'sloe',
        'wildApple',
        'wildPear',
        'apple',
      ],
    },
  },
  { id: 'rain', group: 'garden', when: { kind: 'rainOver' } },
  // The garden's time since the journal began (real days, unless the debug panel hurries it).
  { id: 'day', group: 'time', when: { kind: 'gardenDays', days: 1 } },
  { id: 'week', group: 'time', when: { kind: 'gardenDays', days: 7 } },
  { id: 'month', group: 'time', when: { kind: 'gardenDays', days: 30 } },
  // The first anniversary: ADR-0040 adds it to the time stamps.
  { id: 'year', group: 'time', when: { kind: 'gardenDays', days: 365 } },
  // The player's observations (M2-07b, ADR-0042): the first, five, and all fifteen.
  { id: 'observed1', group: 'observer', when: { kind: 'observed', count: 1 } },
  { id: 'observed5', group: 'observer', when: { kind: 'observed', count: 5 } },
  { id: 'observed15', group: 'observer', when: { kind: 'observed', count: 15 } },
] as const;
