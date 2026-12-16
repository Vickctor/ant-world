/**
 * The colony card's gauges explained (M2-07e, ADR-0045): what the journal sees, since when,
 * what it may lead to, what may cause it ("lehetséges ok" where the model only suspects it),
 * and what the player can do.
 */
export const HU_GAUGES = {
  open: '{need}: mit jelent?',
  close: 'Bezárom',
  level: {
    fine: 'Rendben',
    watch: 'Figyelendő',
    trouble: 'Gondot okoz',
    urgent: 'Sürgős',
  },
  since: '{time} óta',
  newLevel: 'Új szint',
  sees: 'Mit lát a napló',
  risk: 'Mivel járhat',
  cause: 'Mi lehet az oka',
  possible: 'lehetséges ok',
  advice: 'Mit tehetsz',
  fine: 'A mérő rendben van, nincs teendőd vele.',
  causes: {
    storeFull: 'Megtelt a készletkamra: a hangyák nem tudnak többet eltenni.',
    rain: 'Esik: a gyűjtők a fészekben várják ki.',
    heat: 'Déli pihenő: kánikulában és szárazságban a hangyák délutánig bent maradnak.',
    night: 'Éjszaka van: kevesebb hangya jár ki.',
    noFood: 'Mostanában nem hoztak haza élelmet.',
    fewForagers: 'Kevés a gyűjtő a munkamegosztásban.',
    fewTenders: 'Kevés hangya gondozza a levéltetveket, pedig ők adják a mézharmatot.',
    hungryBrood: 'Több a lárva, mint a dolgozó: sok fehérjét esznek.',
    dryWeather: 'Száraz az idő: mostanában nem esett.',
    fewCleaners: 'Kevés a takarító a munkamegosztásban.',
    none: 'A napló nem lát egyértelmű okot.',
  },
  risks: {
    sugar: 'Ha a cukor elfogy, a dolgozók éheznek; tartós éhségben a legidősebbek elpusztulnak.',
    protein:
      'Fehérje nélkül a királynő kevesebbet petézik, a lárvák nem nőnek, ínségben pedig a kolónia a fiókáiból él.',
    water: 'Víz nélkül a hangyák szomjaznak; tartós szomjúságban a legidősebbek elpusztulnak.',
    humidity: 'Száraz fiókakamrában a peték és a lárvák lassabban fejlődnek.',
    cleanliness: 'A hulladék a fészekben gyűlik, és egyre több munkát ad a takarítóknak.',
  },
  risksKid: {
    sugar: 'Ha a cukor elfogy, a hangyák éhesek lesznek, és lelassulnak.',
    protein: 'Fehérje nélkül a királynő kevesebb petét rak, és a lárvák lassabban nőnek.',
    water: 'Víz nélkül a hangyák szomjasak lesznek, és lelassulnak.',
    humidity: 'Száraz kamrában a fiókák lassabban nőnek.',
    cleanliness: 'A szemét gyűlik a fészekben, és a takarítóknak sok lesz a dolguk.',
  },
  tips: {
    digStore: 'Jelölj ki új készletkamrát a fészekben.',
    raiseForage: 'Állíts nagyobb gyűjtő-részt a munkamegosztásban.',
    raiseTend: 'Több levéltetű-gondozó több mézharmatot hoz.',
    gatherMark: 'Jelölj meg gyűjtőhelyet a kertben, ahol élelmet látsz.',
    waitRain:
      'Vizet az eső és a harmat hoz; addig a kolónia magától a nedvesebb kamrába viszi a fiókákat.',
    raiseClean: 'Állíts nagyobb takarító-részt a munkamegosztásban.',
  },
  news: '{need}: {level}. Kattints a mérőre, hogy lásd, mi lehet az oka.',
  dismiss: 'Rendben',
} as const;
