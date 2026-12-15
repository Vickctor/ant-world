/**
 * The field journal's statistics (M2-07e, ADR-0040, ADR-0045): five charts, what the data shows
 * and an estimate under them. Kid mode has its own, shorter sentences.
 */
export const HU_STATS = {
  label: 'Statisztika',
  ranges: {
    label: 'Időtáv',
    week: '7 nap',
    month: '30 nap',
    all: 'Teljes történet',
  },
  charts: {
    population: 'Létszám',
    brood: 'Fiókák',
    stores: 'Készletek',
    life: 'Kikelés és elhullás',
    weather: 'Eső',
  },
  lines: {
    workers: 'dolgozó',
    eggs: 'pete',
    larvae: 'lárva',
    pupae: 'báb',
    sugarMg: 'cukor',
    proteinMg: 'fehérje',
    waterMg: 'víz',
    hatched: 'kikelt',
    departed: 'elpusztult vagy elment',
    rainMinutes: 'esős perc',
  },
  stores: { sugar: 'cukor', protein: 'fehérje', water: 'víz' },
  // "dec. 14.: 12 dolgozó"
  point: '{day}: {value} {line}',
  pointMg: '{day}: {line} {value} mg',
  today: 'ma',
  early: 'Az első kerti nap végén kerül ide az első egész nap; addig csak a mai látszik.',
  few: 'Kevés még az adat ahhoz, hogy a napló trendet lásson.',
  estimate: 'becslés',
  trend: {
    population: {
      rose: 'A létszám az elmúlt {days} napban nőtt: {from} helyett most {to} dolgozó van.',
      fell: 'A létszám az elmúlt {days} napban csökkent: {from} helyett most {to} dolgozó van.',
      steady: 'A létszám az elmúlt {days} napban alig változott: most {to} dolgozó van.',
    },
    brood: {
      rose: 'A fiókák száma az elmúlt {days} napban nőtt: {from} helyett most {to}.',
      fell: 'A fiókák száma az elmúlt {days} napban csökkent: {from} helyett most {to}.',
      steady: 'A fiókák száma az elmúlt {days} napban alig változott: most {to}.',
    },
    storeFell: 'Az elmúlt {days} napban a {store} {percent}%-a elfogyott.',
    storesHeld: 'A készletek az elmúlt {days} napban nem fogytak számottevően.',
    lifeTotals:
      'Az elmúlt {days} napban {hatched} hangya kelt ki, és {departed} pusztult el vagy ment el.',
    rainDays: 'Az elmúlt {days} napból {rainy} napon esett.',
    noRainDays: 'Az elmúlt {days} napban nem esett.',
  },
  trendKid: {
    population: {
      rose: 'Egyre több hangya van: most {to} dolgozó.',
      fell: 'Kevesebb hangya van, mint régebben: most {to} dolgozó.',
      steady: 'Nagyjából ugyanannyi hangya van: {to} dolgozó.',
    },
    brood: {
      rose: 'Egyre több a fióka: most {to}.',
      fell: 'Kevesebb a fióka, mint régebben: most {to}.',
      steady: 'Nagyjából ugyanannyi a fióka: {to}.',
    },
    storeFell: 'Fogy a {store}!',
    storesHeld: 'A kamra rendben van.',
    lifeTotals: '{hatched} új hangya kelt ki, {departed} elbúcsúzott.',
    rainDays: '{rainy} napon esett az eső.',
    noRainDays: 'Mostanában nem esett.',
  },
  forecast: {
    population: 'Ha így megy tovább, {days} nap múlva kb. {lo}–{hi} dolgozó lehet.',
    hatching: 'A mostani {count} fiókából a következő kb. {days} napban kelhetnek ki új dolgozók.',
    noHatching: 'Most nincs fióka, így a következő napokban nem kel ki új hangya.',
    storeLasts: 'A mostani fogyással a {store} kb. {time} múlva fogy el, ha nem hoznak újat.',
    rainAt: 'Eső várható {time} körül.',
    dryAt: '{kind} várható {time} körül.',
    noRain: 'A következő {hours} órában nem várható eső.',
  },
  forecastKid: {
    population: 'Egy hónap múlva kb. {lo}–{hi} hangya lehet.',
    hatching: 'Hamarosan kb. {count} új hangya kelhet ki.',
    noHatching: 'Most nincs fióka.',
    storeLasts: 'A {store} kb. {time} múlva fogy el, ha nem hoznak újat.',
    rainAt: '{time} körül eshet az eső.',
    dryAt: '{time} körül {kind} jöhet.',
    noRain: 'Egy darabig nem lesz eső.',
  },
  dryKinds: { drought: 'Szárazság', heat: 'Kánikula' },
  dryKindsKid: { drought: 'szárazság', heat: 'kánikula' },
} as const;
