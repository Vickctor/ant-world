/** The player in an ant (M9, ADR-0124). */
export const HU_ANT_MODE = {
  take: 'Irányítom',
  takeHint: 'Beülsz a hangya szemébe, és te vezeted (I)',
  /** Until the nest can be walked too (M9-03). */
  takeInside: 'Most a fészekben van. Az erdőben tudod irányítani.',
  label: 'Hangyaszemmel',
  nest: 'A fészek {cm} cm-re',
  danger: {
    spider: 'Pók jár az erdőben!',
    alarm: 'Riadó: mindenki haza!',
  },
  waiting: 'Kattints a folytatáshoz',
  keys: {
    walk: 'járás',
    look: 'egér: nézés',
    run: 'futás',
    behind: 'görgő: hátulnézet',
    leave: 'kiszállás',
  },
  ended: {
    died: '{name} elpusztult. A kolónia emlékszik rá.',
    hurt: '{name} megsérült, és hazament meggyógyulni.',
  },
} as const;
