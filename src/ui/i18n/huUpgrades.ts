import { HU_ANT_UPGRADES } from './huAntUpgrades';
import { HU_WILD_UPGRADES } from './huWilds';

/**
 * The colony's upgrades (M2-08, ADR-0049; the tree M5-04, ADR-0094): what each one is, what
 * the real ants do then, and where that comes from. The numbers behind them are estimates, and
 * the texts say so.
 */
export const HU_UPGRADES = {
  title: 'Fejlesztések',
  label: 'A kolónia fejlesztései',
  surplus: 'Többlet: {sugar} mg cukor, {protein} mg fehérje',
  surplusHint:
    'A készletnek az a része, ami a kolónia kb. tíz napi szükségletén felül van. Fejlesztés csak ebből épülhet, a kolónia a maga élelmét nem költi el.',
  intro:
    'Minden ág fentről lefelé nyílik. Kattints egy kártyára: a jobb oldalon látod, mit tud, mennyibe kerül, és mi kell még hozzá.',
  /** The two trees' tabs (M5-04b). */
  trees: 'Fejlesztési fák',
  tree: {
    colony: 'Kolónia',
    ants: 'Hangyák',
  },
  branch: {
    workers: 'Dolgozók',
    brood: 'Királynő és fiókák',
    aphids: 'Levéltetvek',
    nest: 'Fészek',
    surface: 'Felszín és harc',
    forest: 'Erdőrészek',
    body: 'Testi adottságok',
    team: 'Csapatmunka',
    gatherers: 'Gyűjtögetők',
    nurses: 'Dajkák',
    builders: 'Ásók és takarítók',
    fighters: 'Őrök és harcosok',
  },
  sugarCost: '{mg} mg cukor',
  proteinCost: '{mg} mg fehérje',
  work: '{days} munkanap',
  pointCost: '{count} pont',
  /** A third level's rare materials (M5-05b): "12 mg gyanta". */
  rareCost: '{mg} mg {material}',
  soil: {
    carrying: 'Földből épül: a tetvekhez járó hangyák viszik, fordulónként egy golyót.',
    digging: 'Az ásók ássák ki, a kijelölt kamrák után. Amíg nem játszol, az ásás áll.',
  },
  level: 'Szint: {level}/{levels}',
  nextLevel: 'Ár, {level}. szint',
  state: {
    locked: 'Zárva',
    passage: 'Átjáró és feromonút kell',
    open: 'Elkezdhető',
    waiting: 'Sorra vár',
    building: 'Készül: {percent}%',
    done: 'Kész',
  },
  /** What can be begun now, over the tree (M8-27). */
  now: {
    title: 'Most elkezdheted',
    making: 'Most készül: {name}, {percent}%. Egyszerre egy fejlesztés készülhet.',
    noPoints: 'Most egyikre sincs elég pontod. A legolcsóbb ára {count} pont.',
    nothing: 'Most nincs elkezdhető fejlesztés. A kártyákon látod, melyikhez mi kell még.',
  },
  /** Where the points come from (M8-27). */
  earn: {
    title: 'Így szerzel fejlesztési pontot',
    gain: '+{points}',
    mission: 'Küldetés: {name} ({count}/{goal})',
    noMission: 'Küldetés: most egyik nyitott küldetés sem ad pontot',
    stamp: 'Új bélyeg a terepnaplóban',
    observation: 'Megfigyelések: a következő pontig még {left}',
    hunt: 'Elejtett rovar',
    spider: 'Elűzött farkaspók',
    web: 'Szétszedett pókháló',
  },
  missing: {
    title: 'Mi kell még hozzá',
    parent: 'előbb: {name}',
    stamp: '„{stamp}” bélyeg',
    rainSealed: 'egyszer zárd le a bejáratot eső elől',
    workers: '{count} dolgozó (még {missing})',
    season: 'csak {season} építhető',
    passage: 'a felderítők találják meg az átjáróját, és vezessen oda feromonút',
    points: 'még {missing} fejlesztési pont',
    rare: 'még {missing} mg {material} a kincskamrába',
  },
  season: {
    spring: 'tavasszal',
    summer: 'nyáron',
    autumn: 'ősszel',
    winter: 'télen',
  },
  points: 'Fejlesztési pont: {points}',
  pointsHint:
    'Ez a szintek ára. Pontot ad egy küldetés, egy új bélyeg, minden ötödik megfigyelés, egy sikeres vadászat és a pók elűzése.',
  starving: 'Nincs többlet: a munka áll, amíg a készlet fel nem töltődik.',
  start: 'Elkezdjük',
  startLevel: 'A {level}. szintet kezdjük',
  /** In the details, over the list of what is missing. */
  short: 'Még hiányzik hozzá valami',
  close: 'Bezárás',
  more: 'Bővebben',
  less: 'Kevesebb',
  source: 'Forrás: {source}',
  item: {
    larvaFeast: {
      name: 'Lárvalakoma',
      short:
        'A dajkák több fehérjét adnak a lárváknak. Belőlük nagyobb dolgozók kelnek, akik többet visznek.',
      more: 'A hangyáknál a lárva táplálása dönti el, mekkora dolgozó lesz belőle: a jobban etetett lárvából nagyobb hangya kel. A hatás a következő nemzedéknél látszik, és amíg tart, a lárvák több fehérjét esznek. A mértékek becslések.',
      source:
        'Wheeler, D. E. (1986): Developmental and physiological determinants of caste in social Hymenoptera. American Naturalist 128.',
    },
    queenCare: {
      name: 'Királynői udvartartás',
      short: 'Több dajka marad a királynő mellett, és több ételt kap. Így többet petézik.',
      more: 'A királynőt a dolgozók etetik, és hogy hány petét rak, az attól is függ, mennyi és milyen ételt kap, főleg fehérjét. A kiemelt ellátás állandó többletfogyasztással jár: ha a készlet elfogy, a hatás is. A mértékek becslések.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    aphidColony: {
      name: 'Második tetűlegelő',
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
      name: 'Önzáró kapu',
      short:
        'Ha eső jön, vagy a pók a bejárat közelében jár, a kolónia magától lezárja a bejáratot, és utána ki is nyitja. Eső előtt a sekély kamrából a fiókákat is lemenekíti.',
      more: 'Több hangyafaj földdel védekezik a víz ellen: a monszun idején több fészek bejárata köré épül földgát, és ez elég, hogy a víz ne jusson a fészek föld alatti részébe. Hogy a hangyák előre megérzik-e az esőt, nem tudjuk; a játékban az időjárás-előrejelzés szól nekik. A fejlesztés a bejárat paneljén kikapcsolható. A pók elleni zárás és az idők a játék saját becslései.',
      source:
        'Response to nest flooding during monsoon in Diacamma indicum (2015); Convergent evolution of levee building behavior among distantly related ant species in a floodplain ant assemblage (Smithsonian).',
    },
    strongRecruit: {
      name: 'Hívó illatjel',
      short: 'Egy nagy ételhez több gyűjtő indul egyszerre, így hamarabb hazakerül.',
      more: 'A fekete kertihangya illatnyommal toborozza a társait. A jobb és nagyobb ételhez erősebb nyomot húz, és több gyűjtő követi. A játékban egy étel körül több hordó dolgozhat egyszerre. A mérték becslés.',
      source:
        'Beckers, R., Deneubourg, J.-L. és Goss, S. (1993): Modulation of trail laying in the ant Lasius niger according to food quality. Journal of Insect Behavior 6; Mailleux, A.-C., Deneubourg, J.-L. és Detrain, C. (2000): How do ants assess food volume? Animal Behaviour 59.',
    },
    ruleSlots: {
      name: 'Kolóniaszabályok',
      short: 'Eggyel több „ha… akkor…” szabály fér a kolóniába.',
      more: 'A hangyáknál nincs parancsnok: a dolgozók a helyzetből döntik el, melyik munkába állnak be, és ha valamiből hiány van, többen látnak neki. A játékban ezt a te szabályaid mutatják: induláskor egy, fejlesztéssel legfeljebb négy. A szabályok száma játékbeli.',
      source:
        'Gordon, D. M. (1996): The organization of work in social insect colonies. Nature 380.',
    },
    fullCrop: {
      name: 'Feneketlen begy',
      short:
        'Gazdag mézharmatnál és víznél a gyűjtők jobban teleszívják a begyüket, így egy fordulóval többet hoznak.',
      more: 'A fekete kertihangya gyűjtője annál többet szív a begyébe, minél gazdagabb a forrás. A játékban szintenként 20, 35, majd 50%-kal több folyadék fér egy fordulóba. A mértékek becslések.',
      source:
        'Mailleux, A.-C., Deneubourg, J.-L. és Detrain, C. (2000): How do ants assess food volume? Animal Behaviour 59; Mailleux, A.-C., Detrain, C. és Deneubourg, J.-L. (2003): Regulation of ants’ foraging to resource productivity. Proceedings of the Royal Society B 270.',
    },
    routeKnowledge: {
      name: 'Fejben hordott térkép',
      short:
        'A gyűjtők megtanulják az illatnyom mentén a tereptárgyakat, és gyorsabban járják az utat.',
      more: 'A fekete kertihangya a feromonnyom mellett a látott tereptárgyakra is emlékszik, és a kettőt együtt használja. A tapasztalt gyűjtő egyenesebben és gyorsabban halad. A játékban a nyomon a megrakott hangyák szintenként 10, majd 20%-kal gyorsabbak. A mértékek becslések.',
      source:
        'Evison, S. E. F. és mtsai (2008): Combined use of pheromone trails and visual landmarks by the common garden ant Lasius niger. Behavioral Ecology and Sociobiology 63; Czaczkes, T. J. és mtsai (2013): Ant foraging on complex trails: route learning and the role of trail pheromones in Lasius niger. Journal of Experimental Biology 216.',
    },
    lastingTrail: {
      name: 'Tartós illatfonal',
      short:
        'Erősebb illatnyomot húznak, így az út tovább megmarad akkor is, ha épp senki nem jár rajta.',
      more: 'A feromonnyom idővel elpárolog, ha nem frissítik. A fekete kertihangya jó forráshoz erősebb nyomot húz. A játékban a nyom szintenként másfélszer, majd kétszer tovább marad meg. A mértékek becslések.',
      source:
        'Beckers, R., Deneubourg, J.-L. és Goss, S. (1993): Modulation of trail laying in the ant Lasius niger according to food quality. Journal of Insect Behavior 6.',
    },
    widerScouting: {
      name: 'Távoli felfedezők',
      short: 'A szabad gyűjtők messzebbre is elmennek élelmet keresni a bejárattól.',
      more: 'A felderítő hangyák a fészek körül egyre táguló körökben keresnek. A játékban a tétlen gyűjtők 10 cm helyett szintenként 15, majd 20 cm-ig mennek el. A mértékek becslések.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    cutting: {
      name: 'Szeletelőmesterek',
      short: 'A nagy falatokból nagyobb darabot vágnak le és visznek egyszerre.',
      more: 'A hangyák a túl nagy ételt a rágójukkal darabokra vágják, és darabonként hordják haza. A gyakorlott dolgozók nagyobb darabot visznek. A játékban szintenként 25, majd 50%-kal nagyobb a darab. A mértékek becslések.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    broodCarrying: {
      name: 'Vándorbölcső',
      short:
        'A dajkák naponta a fészek legmelegebb részébe viszik a fiókákat, így azok gyorsabban fejlődnek.',
      more: 'A hangyák a fiókáikat a fészekben oda viszik, ahol a hőmérséklet a legjobb: reggel a felszín közelébe, éjjel mélyebbre. Melegben a peték, a lárvák és a bábok gyorsabban fejlődnek. A játékban szintenként 10, majd 20%-kal gyorsabban. A kutatás egy rokon fajról szól, a mértékek becslések.',
      source:
        'Roces, F. és Núñez, J. A. (1989): Brood translocation and circadian variation of temperature preference in the ant Camponotus mus. Oecologia 81.',
    },
    trophicEggs: {
      name: 'Éléskamra-peték',
      short:
        'Ha fogy a fehérje, a királynő tápláló petéket is rak. Ezekből nem kel ki semmi, de a lárvák megeszik őket, így kevesebb fióka vész el.',
      more: 'Sok hangyafajnál a királynő vagy a dolgozók terméketlen, tápláló petéket raknak, és ezekkel etetik a lárvákat vagy egymást. A játékban fehérjehiányban szintenként 30, majd 60%-kal kevesebb fióka vész el. A mértékek becslések.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    carefulNurses: {
      name: 'Fáradhatatlan dajkák',
      short: 'Egy dajka több fiókát lát el, így kevesebb dajkával is jut gondozás mindegyiknek.',
      more: 'A dajkák etetik, tisztítják és hordozzák a fiókákat. A gyakorlott dajka több fiókával végez. A játékban szintenként 20, majd 40%-kal több fiókát lát el egy dajka. A mértékek becslések.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    winterFat: {
      name: 'Téli zsírpárna',
      short:
        'Ősszel a dolgozók zsírt gyűjtenek a testükben, ezért a hidegben kevesebbet fogyasztanak.',
      more: 'A telelő rovarok ősszel feltöltik a zsírtestüket, és ebből élnek a hideg hónapokban. A játékban hidegben szintenként 15, majd 30%-kal kevesebb ételt fogy. Csak ősszel építhető. A mértékek becslések.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    frequentMilking: {
      name: 'Fejőmesterek',
      short: 'A hangyák gyakrabban simogatják meg a levéltetveket, és azok több mézharmatot adnak.',
      more: 'A fekete kertihangya csápjával megérinti a levéltetvet, és az ekkor ad egy cseppet. A gondozott fekete babtetű többet szív és többet ürít, mint a magára hagyott. A játékban szintenként 15, 25, majd 35%-kal több a mézharmat. A mértékek becslések.',
      source:
        'Banks, C. J. és Nixon, H. L. (1958): Effects of the ant, Lasius niger L., on the feeding and excretion of the bean aphid, Aphis fabae Scop. Journal of Experimental Biology 35.',
    },
    aphidGuard: {
      name: 'Tetűpásztorok',
      short:
        'A tetvekhez járó hangyák elkergetik a katicalárvát, így az kevesebb levéltetvet eszik meg.',
      more: 'A fekete kertihangya megtámadja és elűzi a levéltetvek ragadozóit, például a katicabogár lárváit. Ahol hangyák gondozzák a telepet, ott kevesebb tetvet esznek meg. A játékban szintenként 30, majd 50%-kal kevesebb tetű vész el a katicalárva miatt. A mértékek becslések.',
      source:
        'Banks, C. J. (1962): Effects of the ant Lasius niger (L.) on insects preying on small populations of Aphis fabae Scop. on bean plants. Annals of Applied Biology 50.',
    },
    aphidEggs: {
      name: 'Téli tetűbölcső',
      short:
        'A hangyák jobban gondozzák a fészekbe hordott tetűpetéket, és tavasszal több tetű kel ki belőlük.',
      more: 'Néhány hangyafaj télire a fészkébe viszi a gondozott tetvek petéit, és tavasszal kiviszi a kikelt tetveket a növényre. A gondosabb ápolással a behordott petékből másfélszer annyi él meg, de legfeljebb mind. A kutatás egy rokon fajról szól. Csak ősszel építhető; a mérték becslés.',
      source:
        'Pontin, A. J. (1960): Field experiments on colony foundation by Lasius niger (L.) and L. flavus (F.). Insectes Sociaux 7.',
    },
    deepChamber: {
      name: 'Fagybiztos mélykamra',
      short: 'A hangyák egy kamrát mélyen, a fagyhatár alá ásnak. Télen ott a legmelegebb.',
      more: 'A talaj mélyebb rétegei télen melegebbek, mint a felszín. A hangyák a hideg évszakban a fészek mélyére húzódnak. A játékban hidegben a legmelegebb kamra 2 °C-kal melegebb. Csak ősszel építhető; a mérték becslés.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    wasteChamber: {
      name: 'Föld alatti szemétlerakó',
      short:
        'A dolgozók elkülönítik a hulladékot, így kevésbé rontja a fészek tisztaságát. Hulladékkamrát is kijelölhetsz.',
      more: 'A hangyák elkülönítik a hulladékot: kiviszik a szemétdombra, vagy külön kamrába rakják, és ott csak néhány dolgozó foglalkozik vele. Így a betegség kevésbé terjed. A játékban a hulladék szintenként feleannyira, majd negyedannyira rontja a tisztaságot. Az első szinttől hulladékkamrát is kijelölhetsz: ott a hulladéktól nem penészedik az élelem. A kutatás egy rokon fajról szól, a mértékek becslések.',
      source:
        'Hart, A. G. és Ratnieks, F. L. W. (2001): Task partitioning, division of labour and nest compartmentalisation collectively isolate hazardous waste in the leafcutting ant Atta cephalotes. Behavioral Ecology and Sociobiology 49.',
    },
    humidChamber: {
      name: 'Páradús bölcsőde',
      short:
        'A hangyák nedves földdel tartják párásan a fiókakamrát, így a fiókák kevésbé érzik a szárazságot.',
      more: 'A fiókáknak, főleg a petéknek és a lárváknak nedves levegő kell. A hangyák a fiókákat a fészek nedvesebb részére viszik, és a falakat nedves földdel rakják. A játékban a fiókák a kamrájuk szárazságának szintenként 25, majd 50%-kal kisebb részét érzik. A mértékek becslések.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    roomierChambers: {
      name: 'Táguló termek',
      short: 'A hangyák kitágítják a kamrákat, így több hangya és fióka fér el bennük.',
      more: 'A kolónia a növekedésével folyamatosan bővíti a fészkét. A játékban a kamrák szintenként 15, majd 30%-kal több helyet adnak. A mértékek becslések.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    formicAcid: {
      name: 'Savpermet',
      short:
        'Harc közben a hangyák hangyasavat permeteznek, ezért a vadászaton és a pók ellen kevesebben vesznek oda.',
      more: 'A fekete kertihangya a hangyaformák alcsaládjába tartozik: méregmirigyükben hangyasav van, és ezt a támadóra permetezik. A játékban vadászaton és a pók ellen szintenként 15, 25, majd 35%-kal kevesebb hangya vész el. A mértékek becslések.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    alarmScent: {
      name: 'Vészillat',
      short: 'A riasztó illatra a hangyák gyorsabban gyűlnek össze egy csapatba vagy riadóra.',
      more: 'Veszélyben a hangyák riasztó feromont bocsátanak ki, és erre a társaik gyorsan odasietnek. A játékban a csapat tagjai és a riadóra hazaindulók szintenként 25, majd 50%-kal gyorsabban érnek oda. A mértékek becslések.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    braveGuards: {
      name: 'Rettenthetetlen őrök',
      short: 'Az őrhelyen kevesebb hangya is elég, hogy elriassza a pókot.',
      more: 'A hangyák csoportosan támadnak, és egy nagy ragadozót is elűzhetnek, ha elegen vannak. A játékban a pókot 8 helyett szintenként 7, majd 6 őr is elriasztja. A mértékek becslések.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    legHold: {
      name: 'Gáncsvető vadászok',
      short: 'A vadászó hangyák a zsákmány lábát fogják le, így hamarabb legyűrik.',
      more: 'A hangyák a nagyobb zsákmányt úgy győzik le, hogy többen megragadják a lábát és a csápját, és széthúzzák. Így nem tud elmenekülni. A játékban a csapat szintenként 20, majd 40%-kal gyorsabban győzi le a zsákmányt. A mértékek becslések.',
      source: 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.',
    },
    soldierRearing: {
      name: 'Katonaiskola',
      short:
        'A dajkák a lárvák egy részét katonának nevelhetik. A katona nagy dolgozó: harcban és őrségben két hangyának számít.',
      more: 'A fekete kertihangyának nincs külön katonája, de a dolgozói nem egyformák: a bővebben etetett lárvából nagyobb hangya kel. A játékban ezeket hívjuk katonának. Elsőként mennek osztagba és őrségbe, különben dolgoznak, mint a többi. A felnevelésük kétszer annyi fehérje és több idő, és később is többet esznek. A királynő lapján állítod be, mennyi legyen; a lárvák legfeljebb 20, 35, majd 50%-ából lehet katona. A mértékek becslések.',
      source:
        'Wheeler, D. E. (1986): Developmental and physiological determinants of caste in social Hymenoptera. American Naturalist 128.',
    },
    treasury: {
      name: 'Kincskamra',
      short: 'Kijelölhetsz egy kincskamrát, ahová az osztagok az erdő ritka anyagait hordják.',
      more: 'Az erdei hangyák fenyőgyantát hordanak a fészekbe, ami visszaszorítja a baktériumokat és a gombákat. A játékban a fejlesztés után kincskamrát jelölhetsz ki a fészekben. Az osztagok oda hordják a gyantát, a fenyőtűt, az ibolyamagot és a ritka rovarok csillogó kitinjét. A fejlesztések 3. szintje ebből a készletből épül. Legalább 40 mg tárolt gyanta 30%-kal csökkenti a hulladék ártalmát. A gyanta lassan elhasználódik, a fele kb. 30 nap alatt. A mértékek becslések.',
      source:
        'Chapuisat, M., Oppliger, A., Magliano, P. és Christe, P. (2007): Wood ants use resin to protect themselves against pathogens. Proceedings of the Royal Society B 274: 2013–2017.',
    },
    ...HU_WILD_UPGRADES,
    ...HU_ANT_UPGRADES,
  },
} as const;
