/** The colony's year (M10-10, ADR-0140). */
export const HU_YEAR = {
  none: 'Az év naptára a kolónia első pillanatai után indul.',
  title: '{year}. év – {season}',
  season: { spring: 'tavasz', summer: 'nyár', autumn: 'ősz', winter: 'tél' },
  goal: {
    springWorkers: 'Tavasz végére legyen elég dolgozó',
    summerWorkers: 'Nyár végére nőjön nagyra a kolónia',
    winterStore: 'Ősz végére töltsétek fel a telelő készletet',
    winterSurvive: 'A királynő éljen a tél végén',
  },
  met: 'Teljesült: {goal}',
  missed: 'Nem jött össze: {goal}',
  workers: 'Dolgozók az évszak végén: {count}',
  springPlan:
    'Tavaszi terv: jelöld ki az új kamrákat (Építmények), és nézd meg, melyik fejlesztést készítenétek elő (Fejlesztések).',
  album: 'Évkönyv',
  albumEmpty: 'Az első évszak végén kerül ide az első lap.',
  card: 'Vége egy évszaknak',
  openAlbum: 'Megnézem az évkönyvet',
  dismiss: 'Rendben',
} as const;
