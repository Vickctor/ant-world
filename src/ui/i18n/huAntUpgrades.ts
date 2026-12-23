/** The book most of these traits are described in. */
const THE_ANTS = 'Hölldobler, B. és Wilson, E. O. (1990): The Ants. Harvard University Press.';

/**
 * The ants' own upgrades (M5-04b, ADR-0128): what each trait is, what the real ants do with it,
 * and where that comes from. The numbers behind them are estimates, and the texts say so.
 */
export const HU_ANT_UPGRADES = {
  strongJaws: {
    name: 'Acélos rágók',
    short: 'Keményebb a rágójuk éle. Hamarabb levágnak egy falatot a rovarból vagy a magból.',
    more: 'Sok hangyafaj rágójának élébe fém, főleg cink épül be, ettől keményebb és lassabban kopik. Az éles rágó gyorsabban vág, a kopott sokkal lassabban. A mértékek becslések.',
    source:
      'Schofield, R. M. S. és mtsai (2002): Metal accumulation in ant mandibles. Naturwissenschaften 89.',
  },
  swiftLegs: {
    name: 'Szélvész lábak',
    short: 'Minden hangya gyorsabban jár, a fészekben és kint is. Az is, amelyiket te irányítod.',
    more: 'A hangya hat lába közül egyszerre három van a földön, így futás közben is stabil. A hosszabb lábú és a melegebb hangya gyorsabb. A mértékek becslések.',
    source: THE_ANTS,
  },
  clawGrip: {
    name: 'Hegymászó karmok',
    short: 'Jobban kapaszkodnak: a páfrányos, mohás sűrűben kevésbé lassulnak le.',
    more: 'A hangya lábvégén karmok és egy kis, felfújható tapadópárna van. A durva felületen a karom fog, a simán a párna tapad, lépésenként ki- és behúzva. A mértékek becslések.',
    source:
      'Federle, W. és mtsai (2001): Biomechanics of the movable pretarsal adhesive organ in ants and bees. PNAS 98.',
  },
  warmMuscles: {
    name: 'Fagyálló izmok',
    short:
      'Hűvös időben és hóban kevésbé lassulnak le odakint. A nagy hideg így is bent tartja őket.',
    more: 'A hangya teste olyan meleg, mint a környezete, ezért hidegben lassabb. A fajok és a kolóniák abban is különböznek, mekkora hidegben mozognak még. A mértékek becslések.',
    source: THE_ANTS,
  },
  strongNeck: {
    name: 'Erőművész nyak',
    short: 'Teherrel a szájukban is gyorsabban járnak.',
    more: 'A hangya a rágójában viszi a terhet, a súlyt a nyaka tartja. Egy mérésben a nyakízület a testsúly több ezerszeresét is kibírta, mielőtt elszakadt. A mértékek becslések.',
    source:
      'Nguyen, V. és mtsai (2014): The exoskeletal structure and tensile loading behavior of an ant neck joint. Journal of Biomechanics 47.',
  },
  sharpEyes: {
    name: 'Sasszemek',
    short: 'A keresgélő hangyák messzebbről észreveszik az élelmet és a levéltetveket.',
    more: 'A hangyák szeme sok apró szemből áll. A tájékozódásban a fényt és a tájékozódási pontokat is használják, a táplálékot pedig főleg a szagáról ismerik meg. A játékban a kettő együtt a „látás”. A mértékek becslések.',
    source: THE_ANTS,
  },
  waxCoat: {
    name: 'Viaszkabát',
    short:
      'Vastagabb viaszréteg fedi a testüket. Kevesebb vizet veszítenek, így a kolónia kevesebbet iszik.',
    more: 'A rovarok páncélját vékony viaszos réteg vonja be, ez tartja bent a vizet. A sokat kint járó hangyák viasza a melegben jobban véd a kiszáradástól. A mértékek becslések.',
    source:
      'Gibbs, A. G. (1998): Water-proofing properties of cuticular lipids. American Zoologist 38.',
  },
  toughShell: {
    name: 'Vándorpáncél',
    short: 'A kinti munka kevésbé koptatja őket, ezért a gyűjtögetők tovább élnek.',
    more: 'A kint dolgozó hangya rövidebb ideig él, mint a fészekben maradó: a nap, a szárazság és a kopás is fogyasztja. A keményebb páncél ebből véd meg valamennyit. A mértékek becslések.',
    source: THE_ANTS,
  },
  mouthToMouth: {
    name: 'Szájból szájba',
    short:
      'A hazatérő hangya gyorsabban átadja a zsákmányt a bent várakozóknak, és hamarabb indul újra.',
    more: 'A hangyák a begyükben hozott folyadékot szájból szájba adják tovább. Néhány átadás után az étel az egész kolóniában szétoszlik. A mértékek becslések.',
    source: THE_ANTS,
  },
  sharedStomach: {
    name: 'Közös gyomor',
    short:
      'Szűk időben mindenkinek jut egy csepp: tovább bírják az éhezést, mielőtt bárki elpusztulna.',
    more: 'A hangya begye olyan, mint egy közös éléskamra: amit benne tart, azt megosztja a társaival. Így a kolónia nagyjából egyszerre lakik jól, és egyszerre éhezik. A mértékek becslések.',
    source: THE_ANTS,
  },
  thriftyRest: {
    name: 'Takaréklángon',
    short:
      'Aki éppen nem dolgozik, mozdulatlanul pihen. A felnőtt hangyák kevesebb cukrot égetnek el.',
    more: 'Egy kolóniában egyszerre sok hangya pihen, és a pihenő hangya jóval kevesebb energiát használ, mint a járkáló. A mértékek becslések.',
    source: THE_ANTS,
  },
  mutualGrooming: {
    name: 'Kölcsönös csutakolás',
    short:
      'Tisztogatják egymást, így a hulladék és a tetemek kevésbé rontják a fészek tisztaságát.',
    more: 'A hangyák lenyalják egymásról a gombaspórákat és a koszt. A kutatók ezt a közös védekezést társas immunitásnak hívják. A mértékek becslések.',
    source:
      'Cremer, S., Armitage, S. A. O. és Schmid-Hempel, P. (2007): Social immunity. Current Biology 17.',
  },
  callingScent: {
    name: 'Csalogató illatút',
    short: 'Az általad kijelölt illatutak több hangyát vonzanak a végükön lévő munkához.',
    more: 'A fekete kertihangya illatnyoma annál több társat hív, minél erősebb. A jó táplálékról hazatérők újra meg újra megerősítik. A mértékek becslések.',
    source:
      'Beckers, R., Deneubourg, J. L. és Goss, S. (1993): Modulation of trail laying in the ant Lasius niger. Journal of Insect Behavior 6.',
  },
  jointHaul: {
    name: 'Hórukk-csapat',
    short: 'A csapatok tagjai együtt húznak: fejenként több élelmet visznek haza egy fordulóval.',
    more: 'Ha egy falat túl nagy egy hangyának, többen fogják meg, és együtt vonszolják. Így olyan terhet is hazavisznek, amit darabolva sokkal lassabban lehetne. A mértékek becslések.',
    source:
      'Czaczkes, T. J. és Ratnieks, F. L. W. (2013): Cooperative transport in ants and elsewhere. Myrmecological News 18.',
  },
  moonShift: {
    name: 'Holdfényes műszak',
    short: 'Éjjel és hajnalban is többen járnak ki dolgozni.',
    more: 'A fekete kertihangya meleg éjszakákon is gyűjtöget, főleg a levéltetvekhez jár. Sötétben az illatnyomra és a megszokott útra támaszkodik. A mértékek becslések.',
    source: THE_ANTS,
  },
  quickTongue: {
    name: 'Szivacsnyelv',
    short: 'Gyorsabban teleisszák magukat nektárral, mézharmattal és vízzel.',
    more: 'A hangya vagy felnyalja, vagy felszívja a folyadékot. Hogy melyik a gyorsabb, az a folyadék sűrűségén és a faj szájszervén múlik. A mértékek becslések.',
    source:
      'Paul, J. és Roces, F. (2003): Fluid intake rates in ants correlate with their feeding habits. Journal of Insect Physiology 49.',
  },
  dewBearers: {
    name: 'Harmathordók',
    short: 'Egy fordulóval több vizet hoznak haza a tócsákból és a harmatból.',
    more: 'A víz a begyben és a szájrészek közt tartott cseppben is hazajut. Szárazságban a gyűjtögetők egy része csak vizet hord. A mértékek becslések.',
    source: THE_ANTS,
  },
  drummingFeelers: {
    name: 'Doboló csápok',
    short:
      'A csápjukkal ügyesebben kopogtatják a tetveket, így gyorsabban végeznek egy fejőkörrel.',
    more: 'A hangya a csápjával finoman megütögeti a levéltetvet, az pedig egy csepp mézharmatot enged ki. A gondozott tetvek több cseppet adnak. A mértékek becslések.',
    source:
      'Banks, C. J. és Nixon, H. L. (1958): Effects of the ant, Lasius niger, on the feeding and excretion of the bean aphid, Aphis fabae. Journal of Experimental Biology 35.',
  },
  cleanCut: {
    name: 'Hámozómesterek',
    short:
      'A héj és a páncél nagyját ott hagyják, ahol a zsákmány van. Kevesebb hulladék kerül a fészekbe.',
    more: 'A hangyák a rovarból a puha, tápláló részt keresik, a kemény páncél a szemétbe kerül. Amit már kint levágnak, azt nem kell később kihordani. A mértékek becslések.',
    source: THE_ANTS,
  },
  skyCompass: {
    name: 'Napiránytű',
    short:
      'A felderítők bátrabban indulnak messzire, így az erdő távoli részeit is gyorsabban bejárják.',
    more: 'Több hangyafaj az ég fényéből olvassa ki az irányt, és számon tartja, merre van a fészek. Ezt a sivatagi hangyákon, a kertihangya távoli rokonain vizsgálták a legrészletesebben. A mértékek becslések.',
    source:
      'Wehner, R. (2003): Desert ant navigation: how miniature brains solve complex tasks. Journal of Comparative Physiology A 189.',
  },
  lickedEggs: {
    name: 'Fényesre nyalt peték',
    short: 'A dajkák gyakrabban nyalogatják a petéket. Gyorsabban kelnek ki belőlük a lárvák.',
    more: 'A dajkák nyálukkal tisztán és nedvesen tartják a petéket, így nem penészednek és nem száradnak ki. A játékban ettől gyorsabban is fejlődnek. A mértékek becslések.',
    source: THE_ANTS,
  },
  fullArms: {
    name: 'Bölcsőhordók',
    short: 'Egy dajka egyszerre több fiókát visz át a másik kamrába.',
    more: 'A peték és a kis lárvák összetapadnak, ezért a dajka egy egész csomót is felvehet. Költözéskor és veszélyben ez sok utat megspórol. A mértékek becslések.',
    source: THE_ANTS,
  },
  cocoonHelpers: {
    name: 'Gubóbontó bábák',
    short: 'Segítenek a fiataloknak kibújni a gubóból. Hamarabb kelnek ki az új dolgozók.',
    more: 'A fekete kertihangya bábja selyemgubóban fekszik. A kikelő fiatal gyenge, ezért a dajkák rágják fel a gubót, és ki is segítik belőle. A mértékek becslések.',
    source: THE_ANTS,
  },
  measuredBites: {
    name: 'Kimért falatok',
    short:
      'A dajkák annyit adnak a lárváknak, amennyi kell. Kevesebb ételből is ugyanúgy megnőnek.',
    more: 'Az éhes lárva mozgással és illattal jelez, a dajka pedig ahhoz igazítja az etetést. Így kevesebb étel vész kárba. A mértékek becslések.',
    source: THE_ANTS,
  },
  queenFirst: {
    name: 'Az utolsó csepp a királynőé',
    short: 'Éhínségben is a királynőt etetik először, ezért tovább marad erős.',
    more: 'A királynő pótolhatatlan: ha ő elpusztul, a kolónia lassan kihal. A dolgozók ezért szűk időben is ellátják. A mértékek becslések.',
    source: THE_ANTS,
  },
  shovelJaws: {
    name: 'Lapátrágók',
    short: 'Gyorsabban lazítják fel a földet, így hamarabb elkészülnek a járatok és a kamrák.',
    more: 'A hangya a rágójával harapja ki a földet, golyóvá gyúrja, és úgy viszi ki. A nedves föld jobban összetapad, azt könnyebb hordani. A mértékek becslések.',
    source: THE_ANTS,
  },
  drainWays: {
    name: 'Esővíz-csatornák',
    short: 'A kamrák aljáról elvezetik a vizet. Átázott fészekben kevesebb fióka fullad meg.',
    more: 'A föld alatti fészkek járatai lejtenek, a víz a mélyebb részek felé és a talajba szivárog. A játékban a hangyák ezt külön csatornákkal segítik. A csatornák és a mértékek becslések.',
    source: THE_ANTS,
  },
  bigCleaners: {
    name: 'Nagytakarító brigád',
    short: 'A takarítók egyszerre több hulladékot visznek ki.',
    more: 'A hangyák a hulladékot a fészektől távolabbi szemétdombra hordják, mert a penész és az élősködők onnan terjednek. A mértékek becslések.',
    source: THE_ANTS,
  },
  undertakers: {
    name: 'Temetkezési osztag',
    short:
      'A tetemeket azonnal félrehúzzák. Amíg ki nem viszik őket, kevésbé rontják a tisztaságot.',
    more: 'A hangyák a szagáról ismerik fel a halott társat, és kiviszik a fészekből. Egy híres kísérletben az élő, de „halottszagú” hangyát is kicipelték. A mértékek becslések.',
    source:
      'Wilson, E. O., Durlach, N. I. és Roth, L. M. (1958): Chemical releasers of necrophoric behavior in ants. Psyche 65.',
  },
  moldWatch: {
    name: 'Penészvadászok',
    short:
      'Átválogatják a készletet, és kidobják a romlott darabokat. Lassabban romlik meg az élelem.',
    more: 'A nyirkos fészekben gyorsan terjed a penész. A hangyák nyalogatással, a romlott darabok kihordásával és a mirigyeik váladékával tartják féken. A mértékek becslések.',
    source:
      'Cremer, S., Armitage, S. A. O. és Schmid-Hempel, P. (2007): Social immunity. Current Biology 17.',
  },
  lockedGrip: {
    name: 'Satufogás',
    short: 'Ha egyszer ráharaptak, nem engedik el. A zsákmány ritkábban tépi ki magát.',
    more: 'A hangya rágóját erős izmok zárják, ezek töltik ki a feje nagy részét. A nagyobb rovart többen fogják le a lábainál. A mértékek becslések.',
    source: THE_ANTS,
  },
  farPost: {
    name: 'Kiterjesztett őrjárat',
    short: 'Az őrök nagyobb körben figyelnek a posztjuk körül, és messzebbről kiszúrják a pókot.',
    more: 'A fekete kertihangya védi a fészke és a tetvei környékét. Az idegent csáppal és szagról ismeri fel, és társakat hív ellene. A mértékek becslések.',
    source: THE_ANTS,
  },
  spiderSense: {
    name: 'Pókszimat',
    short: 'Hamarabb megérzik a pók közeledtét. Egy látogatásakor kevesebb hangyát kap el.',
    more: 'A hangyák a talaj rezgését és a szagokat is érzik, és veszélykor gyorsan szétszaladnak. Hogy a pókot milyen messziről érzik meg, nem tudjuk; ez a játék becslése.',
    source: THE_ANTS,
  },
  carryWounded: {
    name: 'Sebesültmentők',
    short: 'A harcban megsérült hangyák egy részét hazaviszik, és azok a fészekben meggyógyulnak.',
    more: 'Egy afrikai termeszvadász hangyafaj hazaviszi a sérültjeit, és a fészekben ápolja őket. A fekete kertihangyánál ezt nem írták le, itt a játék kölcsönözte. A mértékek becslések.',
    source:
      'Frank, E. T. és mtsai (2017): Saving the injured: Rescue behavior in the termite-hunting ant Megaponera analis. Science Advances 3.',
  },
  soldierMight: {
    name: 'Bajvívó katonák',
    short: 'A katonák a harcban és az őrhelyen még több dolgozóval érnek fel.',
    more: 'Több hangyafajnál a nagy fejű katonák erős rágóval védik a kolóniát. A fekete kertihangyánál nincs külön katona, a játékban a nagyra nőtt dolgozók azok. A mértékek becslések.',
    source: THE_ANTS,
  },
} as const;
