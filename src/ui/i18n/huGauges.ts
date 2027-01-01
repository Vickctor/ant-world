/**
 * The colony card's gauges explained (M2-07e, ADR-0045): what the journal sees, since when,
 * what moves it (MS-01d), what it may lead to, what may cause it ("lehetséges ok" where the
 * model only suspects it), and what the player can do.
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
  fine: 'A mérő rendben van, most nincs teendőd vele.',
  moves: 'Mitől változik',
  movedBy: {
    sugar:
      'A mézharmat, a gyümölcs és a morzsa tölti. Minden hangya fogyasztja; aki pihen, kevesebbet.',
    protein: 'Főleg az elhullott rovarok töltik. A lárvák és a petéző királynő fogyasztják.',
    water:
      'A hangyák a kamrák nedves földjéből isznak, a többit a harmat és az esőcseppek adják. Ha kevés az eső, a föld kiszárad. Szárazságban és kánikulában többet isznak, és harmat sincs.',
    humidity:
      'Azt mutatja, milyen nedves a föld a petéknél és a lárváknál. Az eső nedvesíti, aztán lassan szárad; mélyebben tovább nedves marad.',
    cleanliness: 'Az ételmaradék, a romlott fehérje és a holtak rontják, a takarítók javítják.',
  },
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
  /** The same in simpler words, where an ant can die (M11-03). */
  risksSimple: {
    sugar: 'Ha a cukor elfogy, a hangyák éheznek, és a legöregebbek el is pusztulhatnak.',
    protein: 'Fehérje nélkül kevesebb a pete, és a lárvák nem nőnek.',
    water: 'Víz nélkül a hangyák szomjaznak, és a legöregebbek el is pusztulhatnak.',
    humidity: 'Száraz kamrában a fiókák lassabban nőnek.',
    cleanliness: 'A szemét gyűlik a fészekben, és a takarítóknak sok lesz a dolguk.',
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
    raiseForage: 'Ossz be több hangyát gyűjtésre a munkamegosztásban.',
    raiseTend: 'Ossz be több hangyát levéltetű-gondozásra: ők hozzák a mézharmatot.',
    gatherMark: 'Jelölj meg gyűjtőhelyet az erdőben, ahol élelmet látsz.',
    squad: 'Küldj osztagot egy nagy falathoz: a szabad hangyák gyorsabban behordják.',
    digDeeper:
      'Jelölj ki mélyebb készlet- vagy fiókakamrát, még a szárazság előtt: lent nedvesebb a föld, így tovább tart a víz.',
    dewWalk:
      'Napkelte körül a kint járó hangyák harmatot isznak. Ha többen járnak kint, kicsit több víz jut haza.',
    restMore:
      'Hagyj több hangyát szabadon: aki pihen, kevesebbet iszik. Ez csak kicsit lassítja a fogyást.',
    gatherDrops:
      'Eső után pár óráig vízcseppek vannak az erdőben: küldj értük gyűjtőket vagy osztagot.',
    digDeepBrood:
      'Jelölj ki mélyebb fiókakamrát: a dajkák maguktól a nedvesebb kamrába viszik a petéket és a lárvákat.',
    waitRain: 'A talajt csak az eső nedvesíti át; az előrejelzés hat órára előre mutatja.',
    raiseClean: 'Ossz be több hangyát takarításra a munkamegosztásban.',
  },
  news: '{need}: {level}. Kattints a mérőre, hogy lásd, mi lehet az oka.',
} as const;
