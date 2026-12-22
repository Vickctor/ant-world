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
    carabus: 'Aranyos futrinka',
    grub: 'Szarvasbogár lárvája',
    elater: 'Pattanóbogár',
  },
  about: {
    beetle: 'Gyors és kemény páncélú. Ha hangya kerül a közelébe, elszalad.',
    nymph: 'Fiatal poloska. A hangyák elől lassan hátrál.',
    larva: 'A levéltetveket eszi. A hangyákkal nem törődik.',
    caterpillar: 'Lassú és puha. Ha hangya ér a közelébe, összegömbölyödik.',
    spider:
      'A magányos hangyákra vadászik. Néhány hangyától nem ijed meg, egy nagy csapattól igen.',
    carabus:
      'Ritka vendég: nagy, gyors és erős állkapcsú. Ha elejtitek, csillogó kitint hagy a kincskamrának.',
    grub: 'Ritka vendég: kövér és lassú, és összegömbölyödik. Ha elejtitek, csillogó kitint hagy a kincskamrának.',
    elater:
      'Ritka vendég: könnyen kipattan a hangyák fogásából. Ha elejtitek, csillogó kitint hagy a kincskamrának.',
  },
  now: 'Most',
  foe: 'Ellenfélnek',
  rank: { easy: 'könnyű', medium: 'közepes', hard: 'nehéz', fearsome: 'félelmetes' },
  /** Over the insect clicked, beside its one to four jaws. */
  nickname: {
    easy: 'Könnyű falat',
    medium: 'Kemény dió',
    hard: 'Keserű ellenfél',
    fearsome: 'Az erdő réme',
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
    attack: 'Kattints, és támadnak',
    hunting: 'Már rá vadásznak',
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
  attackers: 'Osztagaid',
  attack: 'Támadás',
  attackHint: '{slot}. osztag azonnal elindul rá. Útközben is visszahívhatod.',
  newSquad: 'Új osztag ellene',
  huntHint: 'Szabad hangyákból új osztagot küldesz rá.',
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
    carabus:
      'Az aranyos futrinka mezőkön és bokrok között él, és más rovarokat eszik, köztük a burgonyabogarat.',
    grub: 'A szarvasbogár lárvája évekig korhadó fában él a föld alatt, és a talajban bábozódik be.',
    elater:
      'A hátára esett pattanóbogár hangos kattanással a levegőbe dobja magát. Nagyjából minden második ugrás után ér talpra.',
  },
} as const;
