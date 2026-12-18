/** The player's pheromone trails (MS-06, ADR-0070). */
export const HU_TRAILS = {
  open: 'Új út',
  openHint:
    'Feromonutat rajzolsz a bejárattól (U). Szabad hangyák lerakják, és utána a többiek ezen járnak, gyorsabban.',
  full: 'Már három utad van. Újhoz törölj egyet.',
  none: 'Nincs szabad hangyád, aki lerakná. A Munkamegosztásnál vegyél el valamelyik munkától.',
  armed:
    'Húzz vonalat a kertben, lenyomott egérrel, oda, ahová az út vezessen. A bejárathoz magától csatlakozik.',
  cancel: 'Mégse',
  name: '{slot}. út',
  clear: 'Törlés',
  to: {
    honeydew: 'mézharmatcsepphez',
    insect: 'elhullott rovarhoz',
    seeds: 'magokhoz',
    biscuit: 'kekszmorzsához',
    apple: 'almaszelethez',
    water: 'vízcsepphez',
    preyBeetle: 'elejtett futóbogárhoz',
    preyNymph: 'elejtett poloskalárvához',
    preyLarva: 'elejtett katicalárvához',
    preyCaterpillar: 'elejtett hernyóhoz',
    preySpider: 'elejtett farkaspókhoz',
    puddle: 'tócsához',
    aphids: 'levéltetvekhez',
    place: 'egy helyre, ahol nem ismertek élelmet',
  },
  state: {
    waiting: 'Terv: a lerakók a fészekben várnak',
    laying: 'A hangyák most rakják le ({percent}%)',
    faint: 'Gyenge: hamarosan elhalványul',
    medium: 'Közepesen erős',
    strong: 'Erős',
  },
  strength: 'Az út erőssége',
  news: {
    laid: '{name}: elkészült, a hangyák már ezen járnak. Addig él, amíg élelmet hoznak rajta.',
    faded: '{name}: elhalványult, mert már nem hoztak rajta élelmet.',
    washed: '{name}: elmosta az eső.',
    blocked: '{name}: a hangyák nem jutottak végig rajta, ezért nem készült el.',
  },
  rejected: 'Nem lett belőle út: {reason}.',
} as const;
