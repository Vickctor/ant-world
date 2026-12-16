/** The garden's living insects (MS-08, ADR-0065). The facts' sources are in the ADR. */
export const HU_PREY = {
  label: 'A kiválasztott rovar',
  close: 'Bezárom',
  name: {
    beetle: 'Kis futóbogár',
    nymph: 'Poloskalárva',
    larva: 'Katicalárva',
    caterpillar: 'Hernyó',
    spider: 'Farkaspók',
  },
  about: {
    beetle: 'Gyors és kemény páncélú. Ha hangya kerül a közelébe, elszalad.',
    nymph: 'Fiatal poloska. A hangyák elől lassan hátrál.',
    larva: 'A levéltetveket eszi. A hangyákkal nem törődik.',
    caterpillar: 'Lassú és puha. Ha hangya ér a közelébe, összegömbölyödik.',
    spider:
      'A magányos hangyákra vadászik. Néhány hangyától nem ijed meg, egy nagy csapattól igen.',
  },
  now: 'Most',
  foe: 'Ellenfélnek',
  rank: { easy: 'könnyű', medium: 'közepes', hard: 'nehéz', fearsome: 'félelmetes' },
  /** Over the insect clicked, beside its one to four jaws. */
  nickname: {
    easy: 'Könnyű falat',
    medium: 'Kemény dió',
    hard: 'Keserű ellenfél',
    fearsome: 'A kert réme',
  },
  /** Over the insect the selected squad points at. */
  odds: {
    squad: '{slot}. osztag · {count} hangya',
    few: 'Szinte esélytelen',
    risky: 'Kockázatos, könnyen rajtaveszthettek',
    good: 'Jó eséllyel legyőzhető',
    sure: 'Biztos győzelem',
    spiderGood: 'Jó eséllyel elűzhető',
    spiderSure: 'Biztosan elűzitek',
    advice: 'Legalább {count} hangya kellene a jó esélyhez.',
  },
  doing: {
    walking: 'sétál',
    resting: 'pihen',
    fleeing: 'menekül',
    curled: 'összegömbölyödött',
    climbing: 'a levéltetvekhez tart',
    eating: 'levéltetveket eszik',
    leaving: 'elindult kifelé',
    struggling: 'a hangyákkal viaskodik',
    hunting: 'egy hangyára ront',
    lurking: 'lesben áll',
    feeding: 'a zsákmányát eszi',
  },
  hunt: 'Vadászat',
  fightOff: 'Elűzzük',
  huntHint: 'Új osztagot küldesz rá. Ha már van kijelölt osztagod, kattints vele a rovarra.',
  leaves: 'Elmegy',
  hours: '{hours} órán belül',
  soon: 'hamarosan',
  fact: {
    beetle: 'A futóbogarak többsége a talajon vadászik, és repülés helyett futva menekül.',
    nymph:
      'Egy kísérletben fekete kertihangyák mellett kevesebb mint feleannyi fiatal ázsiai márványospoloska maradt életben.',
    larva: 'A hétpettyes katica lárvája a levél szélén gyorsabban halad, mint a közepén.',
    caterpillar: 'A hernyó hátulról előre futó hullámokkal lépked: egyszerre csak pár lába mozdul.',
    spider: 'A farkaspók nem sző hálót: többnyire lesben áll, és gyakran vált helyet.',
  },
} as const;
