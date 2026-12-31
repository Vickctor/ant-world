/**
 * The queen's page and the favourites (M2-07d, ADR-0040, ADR-0044). What she does is told
 * from what the model counts; her feelings are not guessed at.
 */
export const HU_QUEEN = {
  none: 'A kolóniának még nincs királynője.',
  title: '{name} királynő',
  age: {
    days: '{days} napos',
    years: '{years} év {days} napos',
    yearsOnly: '{years} éves',
  },
  colonyDay: 'A kolónia {day}. napja',
  condition: {
    label: 'Állapota',
    well: 'Jó erőben van.',
    tired: 'Elfáradt, ezért kevesebbet petézik.',
    weak: 'Legyengült, ezért alig petézik.',
  },
  strength: 'Ereje: {percent}%.',
  /** What wears her down now, and what helps (M8-21). */
  trouble: {
    flood:
      'Vízben áll a kamrája, és nincs szárazabb: ez gyengíti. Ásass egy mélyebb kamrát, esőben pedig zárd le a bejáratot.',
    hunger: 'Éhezik a kolónia: ez gyengíti. Cukor kell a készletkamrába.',
    thirst: 'Szomjazik a kolónia: ez gyengíti. Víz kell a készletbe.',
  },
  heals: 'Már gyógyul: kb. {hours} óra múlva lesz jó erőben.',
  place: {
    label: 'Merre jár',
    at: '{name}, {cm} cm mélyen.',
    moist: 'A talaj nedvessége itt {percent}%.',
    hint: 'A királynő kamráról kamrára jár. Az elázott kamrát elkerüli, ha van szárazabb.',
  },
  /** What holds her laying back (M8-21): each with what helps. */
  limits: {
    label: 'Mi fogja vissza a petézést?',
    none: 'Semmi: annyit petézik, amennyit ekkora kolóniában lehet.',
    less: '{percent}%-kal kevesebb',
    stops: 'miatta nem petézik',
    hint: 'A szám azt mutatja, mennyivel kevesebb petét rak miatta.',
    health: { name: 'Gyenge', help: 'Etetéssel és kísérettel gyorsabban felépül.' },
    growth: {
      name: 'A kolónia elérte a mostani méretét',
      help: 'A Fejlesztések lapon látod, mi kell a következő szinthez.',
    },
    protein: { name: 'Kevés a fehérje', help: 'Rovar kell: küldj gyűjtőket vagy vadászokat.' },
    sugar: { name: 'Kevés a cukor', help: 'Több gyűjtő vagy tetűgondozó segít.' },
    water: { name: 'Kevés a víz', help: 'Eső után a gyűjtők vizet is hoznak.' },
    humidity: { name: 'Száraz a fészek', help: 'Egy mélyebb fiókakamra nyirkosabb.' },
    warmth: { name: 'Hűvös a kamrája', help: 'Melegebb időben magától gyorsul.' },
    load: { name: 'Sok a fióka egy dolgozóra', help: 'Enyhül, ahogy a bábok kikelnek.' },
    care: { name: 'Kevés a dajka', help: 'Adj több hangyát a dajkáláshoz.' },
    room: {
      name: 'Telik a fészek',
      help: 'A hangyák helyének {percent}%-a foglalt ({ants} / {room}). Minél több a szabad hely, annál többet petézik.',
    },
    // From 70% on it is really short.
    tight: {
      name: 'Szűk a fészek a hangyáknak',
      help: 'A hangyák helyének {percent}%-a foglalt ({ants} / {room}). Ásass új kamrát.',
    },
    crowding: { name: 'Zsúfoltak a fiókakamrák', help: 'Ásass új fiókakamrát.' },
    ration: { name: 'Takarékos fejadag', help: 'Teljes fejadaggal többet petézik.' },
  },
  /** She eats first in need (M8-21). */
  first: {
    label: 'Ki egyen előbb, ha fogy az élelem?',
    even: { label: 'Mindenki egyformán', hint: 'A királynő és a dolgozók együtt éheznek.' },
    queen: {
      label: 'A királynő',
      hint: 'Éhínségben kétszer olyan sokáig bírja, de a dolgozók ötödével hamarabb pusztulnak.',
    },
  },
  /** The nurses who keep with her (M8-21). */
  escort: {
    label: 'Kíséret',
    count: '{nurses} dajka gondozza',
    fewer: 'Kisebb kíséret',
    more: 'Nagyobb kíséret',
    hint: 'Minden plusz dajkától gyorsabban épül fel, de kevesebb jut a lárvákra.',
    few: 'Most kevés a dajka: a kíséret a lárváktól vesz el.',
  },
  panel: { title: 'Királynő', open: 'Beállítások a királynő lapján' },
  laying: {
    label: 'Petézés',
    perDay: 'Most kb. {eggs} petét rak naponta.',
    none: 'Most nem rak petét.',
    ageing: {
      young: 'Fiatal királynő: még erősödik, a petézése az első évében nő.',
      prime: 'Ereje teljében van: a kora még nem lassítja.',
      slowing: 'Öregszik: fiatalkori petéi {percent}%-át rakja.',
      old: 'Idős királynő: már csak fiatalkori petéi {percent}%-át rakja.',
    },
  },
  pace: {
    label: 'Mennyit petézzen?',
    restrained: {
      label: 'Visszafogottan',
      hint: 'Kevesebb pete, kevesebb éhes lárva: a fehérje jobban kitart, de a kolónia lassabban nő.',
    },
    usual: {
      label: 'Szokásosan',
      hint: 'A királynő annyit petézik, amennyit a kolónia magától nevelne.',
    },
    plentiful: {
      label: 'Bőségesen',
      hint: 'A dajkák többet etetik, ezért több petét rak. A több lárva sok fehérjét kér.',
    },
    extra: 'A királynő ehhez most naponta {protein} µg fehérjét kap pluszban.',
    underfed: 'Most kevés az élelem ahhoz, hogy ennyit petézzen.',
  },
  /** The larvae raised as soldiers (M8-01b). */
  soldiers: {
    label: 'Mi legyen a lárvákból?',
    workers: { label: 'Csak dolgozók', hint: 'Minden lárvából szokásos dolgozó nő.' },
    few: {
      label: 'Néhány katona',
      hint: 'A dajkák néhány lárvát bővebben etetnek, azokból nagy dolgozók, katonák lesznek.',
    },
    many: {
      label: 'Sok katona',
      hint: 'A dajkák annyi lárvát nevelnek katonának, amennyit bírnak. Ez sok fehérjét kér.',
    },
    locked: 'Katonát a „Katonaiskola” fejlesztés után nevelhet a kolónia.',
    grown: 'Most {count} katonád van.',
    raising: 'Nevelődik: {count}.',
    first: 'Az első kb. {days} nap múlva kel ki.',
    none: 'Még egy sem nevelődik: a félig megnőtt lárváknál dől el, és petétől kb. 3–4 nap, mire kikel.',
    short: {
      protein: 'Kevés a fehérje, ezért kevesebb lesz belőlük.',
      care: 'Kevés a dajka, ezért kevesebb lesz belőlük.',
    },
  },
  gone: {
    age: '{name} királynő megöregedett, és elpusztult ({ago}).',
    hunger: '{name} királynő éhen pusztult ({ago}).',
    thirst: '{name} királynő szomjan pusztult ({ago}).',
    fight: '{name} királynő elesett ({ago}).',
    spider: '{name} királynőt elkapta egy pók ({ago}).',
    wild: '{name} királynő egy veszélyes erdőrészben veszett oda ({ago}).',
    bird: '{name} királynőt felcsípte egy madár ({ago}).',
    antlion: '{name} királynő egy hangyaleső tölcsérébe csúszott ({ago}).',
    toad: '{name} királynőt bekapta egy varangy ({ago}).',
    lizard: '{name} királynőt elkapta egy gyík ({ago}).',
    flood: '{name} királynő vízbe fulladt ({ago}).',
    farewell: '{name} királynő elbúcsúzott ({ago}).',
    today: 'ma',
    daysAgo: '{days} napja',
  },
  successor:
    'A dolgozók egy lárvából új királynőt nevelnek: {percent}%. (A játék egyszerűsítése: a kerti hangya a valóságban erre ritkán képes.)',
  story: 'Élettörténet',
  storyEmpty: 'A krónika még nem írt róla.',
} as const;

/** The favourites: the star on the ant card, and the list on the colony's card. */
export const HU_FAVOURITES = {
  label: 'Kedvencek',
  star: 'Kedvencnek jelölöm',
  unstar: 'Leveszem a kedvencek közül',
  full: 'Már öt kedvenced van; előbb vegyél le egyet a listáról.',
  memory: 'Kedvenc volt',
  find: 'Megkeresem és követem: {name}',
  queen: '{name} királynő',
} as const;
