/**
 * The field journal's observations (M2-07b, ADR-0042): what to look for and where, and the
 * fact each one rewards, in two levels (a short sentence, and more on request) with its source.
 * Every fact was checked against the paper named; a fact from another ant than the black
 * garden ant (Lasius niger) names the species.
 */
export const HU_OBSERVATIONS = {
  label: 'Megfigyelések',
  intro: 'Keress egy hangyát, amelyik épp ezt csinálja, és kattints rá.',
  open: 'Nyitott feladatok',
  // "Keress egy hangyát, amelyik lárvát etet."
  task: 'Keress egy hangyát, amelyik {what}.',
  where: 'Hol: {place}',
  waits: 'Holnap új feladat érkezik ide.',
  empty: 'Most nincs olyan feladat, amit a kolónia meg tudna mutatni. Később újra nézd meg!',
  swap: 'Másikat kérek',
  swapHint: 'Naponta egy feladatot cserélhetsz.',
  swapped: 'A mai cserét már felhasználtad.',
  refusal: {
    used: 'A mai cserét már felhasználtad.',
    none: 'Most nincs másik feladat, amit a kolónia meg tudna mutatni.',
  },
  made: 'Megfigyeléseid',
  // "4 / 15 megfigyelés"
  count: '{made} / {total} megfigyelés',
  none: 'Még nincs megfigyelésed.',
  // "Megfigyelve: 2026. december 15., 14:05"
  when: 'Megfigyelve: {date}',
  fresh: 'új',
  more: 'Bővebben',
  less: 'Kevesebbet',
  source: 'Forrás: {source}',
  allDone: 'Minden megfigyelést elvégeztél. Újabbak később jönnek.',
  card: {
    title: 'Megfigyelted:',
  },
  name: {
    feedLarva: 'Lárvaetetés',
    feedQueen: 'A királynő etetése',
    carryEgg: 'Petecipelés',
    carryPupa: 'Bábcipelés',
    drawFromStores: 'A készlet',
    rest: 'Pihenő',
    doze: 'Szunyókálás',
    carryWaste: 'Hulladékhordás',
    carryCorpse: 'Az elhullt társ',
    scout: 'Felderítés',
    tendAphids: 'Levéltetű-fejés',
    carryHoneydew: 'Mézharmat',
    carryInsect: 'Rovarzsákmány',
    carrySeed: 'Magcipelés',
    drinkRain: 'Esőcsepp',
  },
  what: {
    feedLarva: 'lárvát etet',
    feedQueen: 'a királynőt eteti',
    carryEgg: 'petét cipel',
    carryPupa: 'bábot cipel',
    drawFromStores: 'a készletből tölti meg a begyét',
    rest: 'éppen pihen',
    doze: 'szunyókál',
    carryWaste: 'hulladékot visz ki',
    carryCorpse: 'egy elhullt társát viszi ki',
    scout: 'felderíti az erdőt',
    tendAphids: 'levéltetveket fej',
    carryHoneydew: 'mézharmatot visz haza',
    carryInsect: 'rovart cipel haza',
    carrySeed: 'magot cipel haza',
    drinkRain: 'esőcseppből iszik, vagy vizet visz haza',
  },
  place: {
    feedLarva: 'a fiókakamrában',
    feedQueen: 'a királynő mellett, a fiókakamrában',
    carryEgg: 'a fészekben, a fiókakamrák között',
    carryPupa: 'a fészekben, a fiókakamrák között',
    drawFromStores: 'a készletkamrában',
    rest: 'a fészekben',
    doze: 'a fészekben, éjjel vagy a déli pihenőben',
    carryWaste: 'a fészek és a szemétdomb között',
    carryCorpse: 'a fészek és a szemétdomb között',
    scout: 'az erdőben',
    tendAphids: 'az erdőben, a növényeken',
    carryHoneydew: 'az erdőben, a növények és a fészek között',
    carryInsect: 'az erdőben, a fészek felé',
    carrySeed: 'az erdőben, a fészek felé',
    drinkRain: 'az erdőben, eső után',
  },
  short: {
    feedLarva:
      'Egy rokon fajnál az éhes lárva „kéreget”: felfelé hajlítja és ringatja a testét, hogy a dajkák megetessék.',
    feedQueen:
      'A királynő testén egy különleges illatanyag jelzi a dolgozóknak, hogy van termékeny királynő, ezért ők nem kezdenek saját petéket rakni.',
    carryEgg:
      'Egy rokon fajnál a királynő petéin az ő illata van, és a dolgozók elpusztítják azokat a petéket, amelyeket nem a királynő rakott.',
    carryPupa:
      'Egy rokon fajnál a dajkák naponta költöztetik a bábokat: délután melegebb, este hűvösebb helyre, és ez a napi ingadozás jót tesz a fejlődő agynak.',
    drawFromStores:
      'Egy rokon fajnál a fiatal hangyák bent, a fiókák mellett dolgoznak, és csak idősebb korukban mennek ki élelemért.',
    rest: 'Egy rokon fajnál a dolgozók idejük több mint felében pihennek, és ezek a pihenők munkába állnak, ha a szorgalmas társak eltűnnek.',
    doze: 'Egy rokon fajnál a hangyák napközben is sokszor szunyókálnak: egy dolgozó naponta több százszor alszik el, de mindig csak körülbelül egy percre.',
    carryWaste:
      'A szilárd hulladékot a fészken kívül halmozzák fel, a folyékony ürüléküket viszont bent, a kamrák sarkában, egy külön „vécésarokban” gyűjtik.',
    carryCorpse:
      'Egy rokon fajnál az elhullt társukat messzebbre viszik a fészektől, mint a többi hulladékot, így a betegség nehezebben terjed.',
    scout:
      'Nincsenek külön felderítő hangyák: bármelyik gyűjtő letérhet az illatnyomról, legközelebb pedig már ő is követi.',
    tendAphids:
      'A hangya nemcsak őrzi a levéltetveit: néha meg is eszik közülük néhányat, főleg ha máshonnan is jut neki édesség.',
    carryHoneydew:
      'A hazafelé tartó hangya ritkán tölti tele a begyét: a kutatók szerint így hamarabb hazaér, és hamarabb szólhat a többieknek.',
    carryInsect:
      'A fekete kerti hangya nemcsak elhullott rovarokat hord haza, hanem vadászik is: apró poloskalárvákat is el tud ejteni.',
    carrySeed:
      'Magokért a hangya nem hív segítséget: minden magot egyedül talál meg és visz haza, illatnyomot nem húz utána.',
    drinkRain:
      'Egy rokon fajnál a megitatott hangyák többször indulnak gyűjtőútra, főleg száraz, meleg időben: egy korty víz is számít.',
  },
  long: {
    feedLarva:
      'A kutatók egy rokon fajnál (Formica fusca) egy napig nem etették a frissen kikelt lárvákat, majd tíz percig filmezték őket. Az éhes lárvák jóval többet ringatóztak, mint a frissen kikeltek, tehát a jelzés valóban az éhséget mutatta. Nem minden rokon fajnál van így: a négy vizsgált faj közül az egyiknél épp a jóllakott lárvák ringatóztak többet.',
    feedQueen:
      'A fekete kerti hangya királynőjén ez a leggyakoribb anyag (3-metilhentriakontán), arányában hatszor annyi, mint a dolgozókon. A kutatók mesterségesen előállították, és a kolóniák egy részébe tették: 478 dolgozót megvizsgálva kiderült, hogy mellette kevésbé fejlődtek a petefészkeik. Az ezzel bekent üvegcsöveket a dolgozók ritkábban támadták meg.',
    carryEgg:
      'Egy rokon fajnál (Camponotus floridanus) a királynő petéinek felszíni illatanyagai eltérnek a dolgozók által rakott petékéitől. Ha a dolgozók választhattak, a dolgozói petéket elpusztították, pedig azokból is kikelhetett volna utód. Amikor a kutatók a királynő testéről vett illatanyagot vitték át ezekre a petékre, a dolgozók sokkal kevesebbet pusztítottak el belőlük.',
    carryPupa:
      'Egy rokon fajnál (Camponotus mus) a dajkák délután kb. 31 °C-os helyre viszik a bábokat, majd 8 órával később kb. 27,5 °C-os helyre vissza. A kutatók különféle napi hőingadozással nevelték a bábokat: a dajkákéval azonos, 3,3 fokos ingadozásnál lett a legtöbb idegi kapcsolódási pont a felnőtt hangya agyának gombatestében, abban a részében, amely a tanulásban fontos.',
    drawFromStores:
      'Egy rokon fajnál (Camponotus fellah) hat kolónia minden dolgozóját egyedi vonalkóddal jelölték meg, és kamerák 41 napon át követték őket, több mint 9 millió találkozást rögzítve. Három csoport rajzolódott ki: dajkák, takarítók és élelemgyűjtők, és a hangyák koruk előrehaladtával egyik csoportból a másikba léptek át. A csoportokon belül sokkal gyakrabban találkoztak egymással, mint a csoportok között.',
    rest: 'Egy rokon fajnál (Temnothorax rugatulus) a dolgozók idejük átlagosan 61%-át töltötték tétlenül. Amikor a kutatók elvették a legszorgalmasabb 20%-ot, a korábban pihenők kb. egy héten belül munkába álltak, és a kolónia munkája helyreállt. Ha viszont a leglustábbakat vették el, őket senki nem pótolta.',
    doze: 'Egy rokon fajnál (Solenopsis invicta) a dolgozók naponta átlagosan 253-szor aludtak el, egyenként alig több mint egy percre, összesen kb. 4,8 órát. A királynők ritkábban, de hosszabban aludtak: naponta kb. 92-szer, egyenként 6 percig, összesen kb. 9,4 órát. Mély alvásban a hangya behajtja a csápjait, és akkor sem mozdul, ha egy társa megérinti.',
    carryWaste:
      'Kutatók 21 laborfészket figyeltek, mindegyikben 150–300 dolgozóval, és színezett cukoroldattal etették a hangyákat. A színes foltok 41 esetből 34-szer a kamrák sarkában jelentek meg, és soha nem volt bennük hulladék vagy elhullt hangya. A szilárd hulladékot mind a 21 kolónia a fészken kívül, külön kupacokba hordta.',
    carryCorpse:
      'Egy rokon fajnál (Myrmica rubra) kutatók összehasonlították, hová viszik a dolgozók a tetemeket és a hulladékot. A tetemet vivő hangyák távolabbi, ritkábban járt helyen tették le a terhüket. A szabadban nagyjából egyenesen, bármelyik irányba távolodtak a bejárattól, így a tetemek nem egy kupacba, hanem szétszórva kerültek a fészek köré.',
    scout:
      'A fekete kerti hangya gyűjtőinek kb. 20%-a nem követi az illatnyomot. A kutatók megnézték, ugyanazok a hangyák térnek-e le újra: aki elsőre nem követte a nyomot, egy órával később sem hagyta figyelmen kívül nagyobb eséllyel, mint a nyomkövetők. Szerintük ennek oka lehet a közepes kolóniaméret, és hogy ez a faj erősen támaszkodik a saját útvonal-emlékezetére.',
    tendAphids:
      'Egy laborkísérletben fekete kerti hangyák egy levéltetű-kolóniát (Aphis fabae) gondoztak. Ha a hangyák cukoroldatot is kaptak, átlagosan nyolcszor annyi levéltetvet zsákmányoltak, és kevésbé gondozták a kolóniát. A pluszban adott rovarzsákmány viszont nem változtatott ezen.',
    carryHoneydew:
      'A kísérletben 0,7 mikroliteres cukorcseppeket kínáltak; ennyi nagyjából egy levéltetű legnagyobb mézharmatcseppje. A hangyák az elsőből átlag kb. 0,5 mikrolitert ittak, és a hazaúton talált második cseppből még ittak: ez a teljes rakomány kb. 37%-a volt. Azok is ittak, amelyek már illatnyomot jelölve siettek haza, tehát a begyük nem volt tele.',
    carryInsect:
      'Egy laborkísérletben a fekete kerti hangya a márványos poloska (Halyomorpha halys) második és harmadik lárvastádiumának túlélését 56, illetve 58%-kal csökkentette. A petékkel, a legkisebb és a nagyobb lárvákkal viszont nem boldogult. Olasz körtésekben ez a leggyakoribb hangyafaj, ezért a kártevő elleni segítőként is számításba jöhet.',
    carrySeed:
      'A kutatók laborban fekete kerti hangya és egy rokon faj (Myrmica rubra) kolóniáinak kínáltak vérehulló fecskefű- és illatos ibolyamagokat. Bár mindkét faj tömegesen hívja a társait az élelemhez, a magokhoz egyszer sem jelöltek nyomot. Leggyakrabban megtapogatták a magot, aztán otthagyták; a kis fecskefűmagot gyakrabban vitték el, mint az ibolyáét.',
    drinkRain:
      'Egy új-mexikói terepkísérletben egy aratóhangyafaj (Pogonomyrmex barbatus) gyűjtőinek 0,2 mikroliter vizet adtak inni, a fészektársaikat pedig itatás nélkül jelölték meg. Az itatott hangyák 1,18-szor annyi gyűjtőutat tettek (3125-öt 2652 helyett), és minél szárazabb volt a levegő, annál nagyobb lett a különbség.',
  },
  sourceOf: {
    feedLarva:
      'Peignier és mtsai (2019), Frontiers in Ecology and Evolution 7: 398, egy rokon fajon (Formica fusca)',
    feedQueen:
      'Holman, Jørgensen, Nielsen és d’Ettorre (2010), Proceedings of the Royal Society B 277: 3793–3800',
    carryEgg:
      'Endler és mtsai (2004), Proceedings of the National Academy of Sciences USA 101: 2945–2950, egy rokon fajon (Camponotus floridanus)',
    carryPupa:
      'Falibene, Roces, Rössler és Groh (2016), Frontiers in Behavioral Neuroscience 10: 73, egy rokon fajon (Camponotus mus)',
    drawFromStores:
      'Mersch, Crespi és Keller (2013), Science 340: 1090–1093, egy rokon fajon (Camponotus fellah)',
    rest: 'Charbonneau, Sasaki és Dornhaus (2017), PLoS ONE 12: e0184074, egy rokon fajon (Temnothorax rugatulus)',
    doze: 'Cassill, Brown, Swick és Yanev (2009), Journal of Insect Behavior 22: 313–323, egy rokon fajon (Solenopsis invicta)',
    carryWaste: 'Czaczkes, Heinze és Ruther (2015), PLoS ONE 10: e0118376',
    carryCorpse:
      'Diez, Deneubourg és Detrain (2012), Naturwissenschaften 99: 833–842, egy rokon fajon (Myrmica rubra)',
    scout: 'Koch és Czaczkes (2021), Ecological Entomology 46: 677–680',
    tendAphids: 'Offenberg (2001), Behavioral Ecology and Sociobiology 49: 304–310',
    carryHoneydew: 'Mailleux, Deneubourg és Detrain (2009), Comptes Rendus Biologies 332: 500–506',
    carryInsect: 'Bulgarini és mtsai (2021), Entomologia Experimentalis et Applicata 169: 799–806',
    carrySeed: 'Servigne és Detrain (2008), Insectes Sociaux 55: 220–230',
    drinkRain:
      'Friedman, Greene és Gordon (2019), Scientific Reports 9: 5126, egy rokon fajon (Pogonomyrmex barbatus)',
  },
} as const;
