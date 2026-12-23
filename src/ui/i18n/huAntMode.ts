/** The player in an ant (M9, ADR-0124). */
export const HU_ANT_MODE = {
  take: 'Irányítom',
  takeHint: 'Beülsz a hangya szemébe, és te vezeted (I)',
  label: 'Hangyaszemmel',
  nest: 'A fészek {cm} cm-re',
  out: 'A kijárat {cm} cm-re',
  store: 'A raktár {cm} cm-re',
  offer: {
    bite: 'harapsz belőle egy falatot',
    drink: 'teleiszod a begyed',
    milk: 'megfejed a levéltetveket',
    store: 'leteszed a raktárba',
  },
  doing: {
    bite: 'Falatot vágsz le…',
    drink: 'Iszol…',
    milk: 'Fejed a levéltetveket…',
    store: 'Átadod a terhed…',
  },
  dry: 'Még nincs mézharmat, dobolj tovább…',
  fight: {
    seize: 'belekapaszkodsz',
    letGo: 'elengeded',
    helped: 'A közeli osztagod veled támad',
  },
  fought: {
    killed: 'Elejtettétek! Vigyetek haza a húsából',
    escaped: 'Kiszabadult és elmenekült',
    drivenOff: 'Elűztétek!',
  },
  scent: {
    ready: 'szagnyomot húzol hazáig',
    laying: 'Szagnyomot húzol, menj haza a bejáratig',
    stop: 'abbahagyod',
    full: 'Mindhárom szagnyom foglalt, most nem húzhatsz újat',
    laid: 'Kész a szagnyom, a társaid követni fogják',
  },
  smells: {
    food: 'élelem',
    trail: 'szagnyom',
    nest: 'fészek',
    queen: 'királynő',
    danger: 'veszély',
  },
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
    smell: 'szaglás',
    leave: 'kiszállás',
  },
  ended: {
    died: '{name} elpusztult. A kolónia emlékszik rá.',
    hurt: '{name} megsérült, és hazament meggyógyulni.',
  },
} as const;
