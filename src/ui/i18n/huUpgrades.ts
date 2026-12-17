/**
 * The colony's upgrades (M2-08, ADR-0049): what each one is, what the real ants do then, and
 * where that comes from. The numbers behind them are estimates, and the texts say so.
 */
export const HU_UPGRADES = {
  title: 'Fejlesztések',
  label: 'A kolónia fejlesztései',
  openHint: 'Mire fordítsa a kolónia a többletét',
  surplus: 'Többlet: {sugar} mg cukor, {protein} mg fehérje',
  surplusHint:
    'A készletnek az a része, ami a kolónia kb. tíz napi szükségletén felül van. Fejlesztés csak ebből épülhet, a kolónia a maga élelmét nem költi el.',
  intro:
    'A fejlesztést a hangyák valósítják meg: a legtöbbre a dolgozók idejének egy része és a többlet megy rá, a földből épülőkre a fordulóik. Egyszerre egy készül.',
  area: {
    nest: 'Fészek és építmények',
    aphids: 'Levéltetű-gazdálkodás',
    workers: 'Dolgozók és fiókák',
    foraging: 'Gyűjtés és útvonalak',
  },
  cost: 'Anyag: {sugar} mg cukor, {protein} mg fehérje',
  soil: {
    carrying: 'Földből épül: a tetvekhez járó hangyák viszik, fordulónként egy golyót.',
    digging: 'Az ásók ássák ki, a kijelölt kamrák után. Amíg nem játszol, az ásás áll.',
  },
  state: {
    locked: 'Nyitja: „{stamp}” bélyeg',
    lockedRainSealed: 'Nyitja: egyszer zárd le a bejáratot eső elől',
    open: 'Elkezdhető',
    waiting: 'Előbb a mostani készül el',
    building: 'Készül: {percent}%',
    done: 'Kész',
  },
  // The missions' points (MS-22a, ADR-0068).
  points: 'Fejlesztési pont: {points}',
  pointsHint:
    'Küldetésekért kapod. Egy pont a többletből készülő fejlesztés negyedét adja: anyagot és munkát is.',
  spend: 'Egy pontot ráadok (+25%)',
  starving: 'Nincs többlet: a munka áll, amíg a készlet fel nem töltődik.',
  start: 'Elkezdjük',
  more: 'Bővebben',
  less: 'Kevesebb',
  source: 'Forrás: {source}',
  item: {
    larvaFeast: {
      name: 'Bőven etetett lárvák',
      short:
        'A dajkák több fehérjét adnak a lárváknak. Belőlük nagyobb dolgozók kelnek, akik többet visznek.',
      more: 'A hangyáknál a lárva táplálása dönti el, mekkora dolgozó lesz belőle: a jobban etetett lárvából nagyobb hangya kel. A hatás a következő nemzedéknél látszik, és amíg tart, a lárvák több fehérjét esznek. A mértékek becslések.',
      source:
        'Wheeler, D. E. (1986): Developmental and physiological determinants of caste in social Hymenoptera. American Naturalist 128.',
    },
    queenCare: {
      name: 'A királynő kiemelt ellátása',
      short: 'Több dajka marad a királynő mellett, és több ételt kap. Így többet petézik.',
      more: 'A királynőt a dolgozók etetik, és hogy hány petét rak, az attól is függ, mennyi és milyen ételt kap, főleg fehérjét. A kiemelt ellátás állandó többletfogyasztással jár: ha a készlet elfogy, a hatás is. A mértékek becslések.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    aphidColony: {
      name: 'Új levéltetű-telep',
      short:
        'A hangyák néhány levéltetvet átvisznek a másik pitypangra. Ott új telep nő, és az is mézharmatot ad.',
      more: 'A levéltetveket gondozó hangyák a tetveket a növény új részeire, sőt új növényekre is áthordják, és ott is gondozzák őket. Az új telep kicsiben kezd, és nő, amíg a növény eltartja. Ha az első telepen kevés a tetű, a hangyák megvárják, amíg elég lesz. A mértékek becslések.',
      source:
        'Way, M. J. (1963): Mutualism between ants and honeydew-producing Homoptera. Annual Review of Entomology 8; Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    aphidBarn: {
      name: 'Tetűistálló',
      short:
        'A hangyák földből burkot építenek a pitypang szárán a levéltetvek köré. Az eső kevesebbet mos le közülük, és több mézharmat jut a kolóniának.',
      more: 'A nagy esők a levéltetvek egy részét lemossák a növényről. Vannak hangyák, amelyek földből sátrat építenek a gondozott tetvek köré; a játékban a fekete kertihangya is megteszi. A burok minden fordulóval nő, és már félkészen is véd valamennyit. A mértékek becslések.',
      source:
        'Way, M. J. (1963): Mutualism between ants and honeydew-producing Homoptera. Annual Review of Entomology 8; von Berg, K. és mtsai (2008): Impact of abiotic factors on predator-prey interactions. Bulletin of Entomological Research 98.',
    },
    sunChamber: {
      name: 'Napkamra',
      short:
        'A hangyák sekély kamrát ásnak a bejárat melletti lapos kő alá. Napos időben ott melegebb van, és gyorsabban kikelnek a bábok.',
      more: 'A lapos kő napsütésben gyorsan felmelegszik, ezért a hangyák szívesen fészkelnek alatta. Egy kutatásban, ahol a fekete kertihangya is szerepelt, a fiókák a napsütötte kövek alatt fejlődtek a leggyorsabban. Nagy hőségben a túlmelegedett kő alól elköltöznek. Felhős időben a kamra olyan, mint a többi. A mértékek becslések.',
      source:
        'Characteristics of thermal processes in ant nests built under stones. Fragmenta entomologica (2021).',
    },
    autoSeal: {
      name: 'Magától záródó bejárat',
      short:
        'Ha eső jön, vagy a pók a bejárat közelében jár, a kolónia magától lezárja a bejáratot, és utána ki is nyitja. Eső előtt a sekély kamrából a fiókákat is lemenekíti.',
      more: 'Több hangyafaj földdel védekezik a víz ellen: a monszun idején több fészek bejárata köré épül földgát, és ez elég, hogy a víz ne jusson a fészek föld alatti részébe. Hogy a hangyák előre megérzik-e az esőt, nem tudjuk; a játékban az időjárás-előrejelzés szól nekik. A fejlesztés a bejárat paneljén kikapcsolható. A pók elleni zárás és az idők a játék saját becslései.',
      source:
        'Response to nest flooding during monsoon in Diacamma indicum (2015); Convergent evolution of levee building behavior among distantly related ant species in a floodplain ant assemblage (Smithsonian).',
    },
    strongRecruit: {
      name: 'Erősebb toborzás',
      short: 'Egy nagy ételhez több gyűjtő indul egyszerre, így hamarabb hazakerül.',
      more: 'A fekete kertihangya illatnyommal toborozza a társait. A jobb és nagyobb ételhez erősebb nyomot húz, és több gyűjtő követi. A játékban egy étel körül több hordó dolgozhat egyszerre. A mérték becslés.',
      source:
        'Beckers, R., Deneubourg, J.-L. és Goss, S. (1993): Modulation of trail laying in the ant Lasius niger according to food quality. Journal of Insect Behavior 6; Mailleux, A.-C., Deneubourg, J.-L. és Detrain, C. (2000): How do ants assess food volume? Animal Behaviour 59.',
    },
  },
} as const;
