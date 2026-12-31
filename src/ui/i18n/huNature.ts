/**
 * The forest's things and food on their cards (M5-02e, ADR-0091; the owner's choices): what a
 * thing is and what it means to ants in nature, or that it means nothing to them, never a use
 * in the game. A short text, a simpler one in kid mode, and a real fact behind „Bővebben”,
 * with its source.
 */
export const HU_NATURE = {
  label: 'A kiválasztott dolog',
  close: 'Bezárom',
  more: 'Bővebben',
  less: 'Kevesebbet',
  source: 'Forrás: {source}',
  // What a thing fills of the colony's stores (M5-02h), by the top meters' drawings.
  gives: {
    lead: 'Ezt adja:',
    sugar: 'cukor',
    protein: 'fehérje',
    water: 'víz',
  },
  things: {
    tree: {
      name: 'Öreg fenyő',
      short:
        'Egy idős fenyő vastag törzse, a lábánál tobozok és avar. Ágain levéltetvek élhetnek, és sok hangyafaj felmászik hozzájuk a mézharmatért.',
      kid: 'Hatalmas, öreg fenyőfa. A hangyák felmásznak rá, mert fent édes mézharmatot találnak.',
      long: 'A svájci hegyi erdők vöröshangyái (Formica paralugubris) megkeményedett fenyőgyantát gyűjtenek, és nagy mennyiségben beépítik a bolyukba. A gyanta gátolja a baktériumok és a gombák szaporodását, így védi a kolóniát a betegségektől.',
      source: 'Christe és mtsai 2003, Ecology Letters',
    },
    oak: {
      name: 'Öreg tölgy',
      short:
        'Egy idős tölgy vastag törzse. Ősszel a makkjai a lábánál hullanak le, a hangyák csak a megrepedt makk belét rágják.',
      kid: 'Hatalmas, öreg tölgyfa. Ősszel makkok potyognak róla.',
      long: 'A fényes faódúhangya idős fák, gyakran tölgyek üregében fészkel. A fészkét faforgácsból és mézharmatból építi, mint a papírmasét, és egy gomba fonalai tartják össze.',
      source: 'Seifert 2018, The Ants of Central and North Europe',
    },
    sapling: {
      name: 'Fenyőcsemete',
      short:
        'Egy fiatal erdeifenyő a nagy fák között. A fenyőkön óriás-levéltetvek élnek, és a hangyák szorgalmasan fejik őket.',
      kid: 'Kis fenyőfa, ami még nő. Néha levéltetvek élnek rajta, és a hangyák vigyáznak rájuk.',
      long: 'A levéltetveket gondozó hangyák elkergetik a tetvek ellenségeit, például a katicabogarakat és a lárváikat, cserébe az édes mézharmatért. Ez a kölcsönös haszon a rovarvilág egyik legismertebb együttélése.',
      source: 'Way 1963, Annual Review of Entomology',
    },
    oakSapling: {
      name: 'Tölgycsemete',
      short:
        'Egy fiatal tölgy. Még nem hoz makkot: a tölgy csak sok évesen kezd teremni. A hajtásain levéltetvek élhetnek.',
      kid: 'Kis tölgyfa. Makkot még nem terem, de egyszer nagy fa lesz belőle.',
      long: 'A hangyák a levéltetvek édes ürülékét, a mézharmatot isszák, és cserébe megvédik a tetveket. Sok tetűfaj annyira hozzászokott ehhez, hogy hangyák nélkül rosszabbul boldogul.',
      source: 'Way 1963, Annual Review of Entomology',
    },
    appleTree: {
      name: 'Vadalmafa',
      short:
        'Egy fiatal vadalmafa. Ősszel apró, savanykás almái a fa alá hullanak, és a hangyák a felrepedt héjú almák levét isszák.',
      kid: 'Kis almafa az erdőben. Ősszel apró almák esnek le róla, a hangyák isszák a levüket.',
      long: 'A mai almák fő őse a közép-ázsiai vadalma. Az európai vadalma később keveredett belé, és sok örökítőanyagot adott a termesztett fajtáknak.',
      source: 'Cornille és mtsai 2012, PLoS Genetics',
    },
    pearTree: {
      name: 'Vadkörtefa',
      short:
        'Egy fiatal vadkörtefa. Kemény, fanyar körtéi ősszel hullanak le, és a földön puhulnak meg.',
      kid: 'Kis körtefa az erdőben. A leesett körték levét a hangyák megisszák.',
      long: 'A hangyák a gyümölcs levét a begyükben viszik haza, és a fészekben szájról szájra adják tovább a társaiknak. Így az egész kolónia jut belőle.',
      source: 'Hölldobler és Wilson 1990, The Ants',
    },
    log: {
      name: 'Korhadó farönk',
      short:
        'Kidőlt, lassan korhadó fatörzs. Alatta és a kérge alatt rovarlárvák, ászkák és ugróvillások élnek, ezért jó vadászterület.',
      kid: 'Régen kidőlt, puha, korhadt fa. Alatta sok apró állat bújik meg.',
      long: 'A lóhangyák (Camponotus) és a Lasius brunneus nevű hangya a korhadó fában rágják ki a fészküket. A lóhangyák nem eszik meg a fát: csak a járataikat vájják bele, a forgácsot pedig kihordják.',
      source: 'Seifert 2018, The Ants of Central and North Europe',
    },
    raspberryBush: {
      name: 'Málnabokor',
      short:
        'Tüskés vesszejű erdei málna. Nyáron érett szemei a bokor alá hullanak, és a hangyák az édes levüket isszák.',
      kid: 'Málnabokor. Nyáron finom, piros málna potyog le róla.',
      long: 'A málnaszem sok apró, egymáshoz tapadó csonthéjas termésből áll, mindegyikben egy kis maggal. Leszedéskor a kúpos vacok a bokron marad, ezért üreges a málna.',
      source: 'Strasburger: Lehrbuch der Pflanzenwissenschaften, 2014',
    },
    blackberryBush: {
      name: 'Szederbokor',
      short:
        'Tüskés indájú erdei szeder. Nyár végén és ősszel feketére érő szemei lehullanak a bokor alá.',
      kid: 'Szúrós szederbokor. A fekete szedrek leesnek, a hangyák isszák a levüket.',
      long: 'A „szeder” nem egyetlen faj: Európában több száz, alig elkülöníthető kisfaja él. Sokuk magja megtermékenyítés nélkül fejlődik, ezért minden kisfaj az anyanövény pontos mása.',
      source: 'Weber 1995, Hegi: Illustrierte Flora von Mitteleuropa',
    },
    bilberryBush: {
      name: 'Fekete áfonya',
      short:
        'Alacsony törpecserje a savanyú erdei talajon. Nyáron kék, hamvas bogyókat hoz, amelyek a földre hullanak.',
      kid: 'Kicsi, bokros növény. Kék bogyói a földre hullanak.',
      long: 'A fekete áfonya bogyójának a húsa is sötétlila, a boltban kapható amerikai kék áfonyáé viszont világos. A színt adó festékanyagból, az antocianinból a vadon termő bogyóban sokkal több van.',
      source: 'Nestby és mtsai 2011, European Journal of Plant Science and Biotechnology',
    },
    hazelBush: {
      name: 'Mogyoróbokor',
      short:
        'Magas mogyoróbokor. Ősszel a termései lehullanak; a hangyák csak a megrepedt mogyoró olajos belét tudják rágni.',
      kid: 'Nagy bokor, amin mogyoró terem. A hangyák nem tudják feltörni.',
      long: 'A mogyorót a mogyorós pele, a mókus és az egerek is eszik, és mindegyik másképp rágja meg a héjat. A rágásnyomokból a kutatók meg tudják mondani, él-e pele az erdőben.',
      source: 'Bright, Morris és Mitchell-Jones 2006, The Dormouse Conservation Handbook',
    },
    sloeBush: {
      name: 'Kökénybokor',
      short:
        'Sűrű, tüskés kökénybokor. Kék, hamvas termései ősszel érnek, és sokáig, gyakran télen is a bokor alatt maradnak.',
      kid: 'Tüskés bokor kék bogyókkal. Ősszel és télen is találni alatta kökényt.',
      long: 'A háziszilva valószínűleg a kökény és a cseresznyeszilva kereszteződéséből jött létre. A kökény tehát a szilva egyik őse.',
      source: 'Zohary, Hopf és Weiss 2012, Domestication of Plants in the Old World',
    },
    stone: {
      name: 'Kő',
      short:
        'Egy kő a talajon. A nap gyorsan átmelegíti, alatta pedig sokáig meleg és nyirkos marad a föld.',
      kid: 'Egy kő. A napon felmelegszik, alatta jó meleg van.',
      long: 'Sok hangyafaj szívesen fészkel kövek alá. A napsütötte kő alatt melegebb van, ezért a dolgozók napközben oda hordják a fiasítást, hogy gyorsabban fejlődjön.',
      source: 'Hölldobler és Wilson 1990, The Ants',
    },
    flowers: {
      name: 'Vadvirágok',
      short:
        'Egy csokornyi erdei vadvirág. A nektárjuk édes, de a virágok a méheknek és a legyeknek nyílnak, nem a hangyáknak.',
      kid: 'Szép erdei virágok. A méhek szeretik őket, a hangyák ritkán járnak rajtuk.',
      long: 'A hangyák rossz beporzók: a testükön lévő mirigyváladék károsítja a virágport. Sok növény ragacsos szárral vagy szőrökkel tartja távol őket a virágaitól.',
      source: 'Beattie és mtsai 1984, American Journal of Botany',
    },
    strawberryPatch: {
      name: 'Erdei szamóca',
      short:
        'Alacsony, háromlevelű erdei szamóca fehér virágokkal. Nyáron apró, piros termései a földre hajolnak vagy lehullanak.',
      kid: 'Kis növény fehér virággal és piros szamócával.',
      long: 'Amit a szamóca termésének hívunk, az valójában a megvastagodott virágvacok. Az igazi termések a rajta ülő apró, sárgás pöttyök, mindegyikben egy mag.',
      source: 'Strasburger: Lehrbuch der Pflanzenwissenschaften, 2014',
    },
    mushroom: {
      name: 'Gomba',
      short:
        'Egy erdei gomba termőteste. A fekete kerti hangya nem eszik gombát, de körülötte nyirkos az avar.',
      kid: 'Egy gomba. A hangyák nem eszik meg.',
      long: 'Az amerikai levélvágó hangyák levéldarabokat hordanak a fészkükbe, és azokon gombát termesztenek: a kolónia ebből a gombából él. A hangyák gombakertészete több tízmillió éve tart.',
      source: 'Mueller és mtsai 2005, Annual Review of Ecology, Evolution, and Systematics',
    },
    fern: {
      name: 'Páfrány',
      short:
        'Erdei páfrány. Nem virágzik és nem hoz magot: a levelei fonákán érő spórákkal szaporodik.',
      kid: 'Nagy, csipkés levelű növény. Virága nincs.',
      long: 'Néhány páfránynak, például a saspáfránynak a fiatal levelei tövén nektármirigyei vannak. Tavasszal hangyák járják ezeket, és közben elriaszthatják a páfrányt rágó rovarokat.',
      source: 'Heads és Lawton 1985, Ecological Entomology',
    },
    butterfly: {
      name: 'Lepke',
      short:
        'Napos időben virágról virágra száll, és a nektárjukat szívja. Este, esőben és télen nem látod. A hangyák nem törődnek vele, amíg repül.',
      kid: 'Színes lepke. Napsütésben virágról virágra száll, és édes nektárt iszik.',
      long: 'A hangyaboglárka-fajok hernyói a hangyák fészkében nőnek fel. Az egyik faj hernyója és bábja a hangyakirálynő hangját utánozza, ezért a dolgozók különösen jól gondoskodnak róla.',
      source: 'Barbero és mtsai 2009, Science',
    },
    ladybird: {
      name: 'Katicabogár',
      short:
        'Hétpettyes katicabogár. Levéltetvekre vadászik, ezért a tetveket őrző hangyák elkergetik. Van, amelyik csak a virágok körül sétál, más egyenesen a tetvekre száll.',
      kid: 'Piros katicabogár hét pettyel. Levéltetveket eszik, ezért a hangyák nem szeretik a közelben.',
      long: 'Ha megijesztik, a lába ízületeiből keserű, sárga folyadékot ereszt ki. A benne lévő méreg, a kokcinellin elveszi a támadók étvágyát.',
      source: 'Holloway és mtsai 1991, Chemoecology',
    },
    snail: {
      name: 'Csiga',
      short:
        'Nyirkos helyeken, moha és gombák körül mászik. Esőben és harmatban bújik elő, szárazságban visszahúzódik a házába.',
      kid: 'Lassú csiga, a hátán viszi a házát. Esőben szeret sétálni.',
      long: 'Az éti csiga az év 5–6 hónapját téli álomban tölti. Ilyenkor mészfedővel zárja le a háza bejáratát.',
      source: 'Nicolai és Ansart 2017, Conservation Physiology',
    },
    bumblebee: {
      name: 'Földi poszméh',
      short:
        'Nagy, bundás méhféle. Hűvösben és borúban is jár a virágokra, amikor a legtöbb rovar még pihen. A hangyák nem bántják.',
      kid: 'Bundás, kövér poszméh. Zúgva repül virágról virágra.',
      long: 'Egyes virágok csak rázásra engedik ki a virágport. A poszméh ezért megmarkolja őket, és a repülőizmaival rezegteti. Ezt tanulás nélkül is tudja, de gyakorlással egyre jobban csinálja.',
      source: 'Morgan és mtsai 2016, Journal of Insect Behavior',
    },
    bee: {
      name: 'Házi méh',
      short:
        'Napsütésben nektárt és virágport gyűjt, és közben beporozza a virágokat. A közeli kaptárból vagy egy odvas fából jár ide.',
      kid: 'Szorgos méhecske. Édes nektárt gyűjt, abból lesz a méz.',
      long: 'A méh tánccal mondja el a társainak, merre van a virágos hely. Radarral követték az így útnak indított méheket: a tánc szerinti irányba repültek, és közben a szelet is kiegyenlítették.',
      source: 'Riley és mtsai 2005, Nature',
    },
    dragonfly: {
      name: 'Szitakötő',
      short:
        'A tócsa fölött lebeg, majd hirtelen odébb cikázik: apró repülő rovarokra vadászik. A földön járó hangyát békén hagyja.',
      kid: 'Négyszárnyú, gyors repülő. A víz fölött szúnyogokra vadászik.',
      long: 'Nem a zsákmánya után repül, hanem oda, ahol az a következő pillanatban lesz: úgy kormányoz, hogy a préda képe ne mozduljon el a szemében.',
      source: 'Olberg és mtsai 2000, Journal of Comparative Physiology A',
    },
    midges: {
      name: 'Árvaszúnyograj',
      short:
        'Szürkületkor egy hely fölött táncoló apró szúnyogok. Nem csípnek. A hangyák csak a lehullottakat találják meg.',
      kid: 'Pici szúnyogok táncolnak a levegőben. Ezek nem csípnek.',
      long: 'A raj kívülről zűrzavarosnak látszik, mégis összefügg: a kutatók térben követték az egyes szúnyogokat, és kiderült, hogy a mozgásuk erősen hat egymásra, bár nem repülnek egy irányba.',
      source: 'Attanasi és mtsai 2014, PLoS Computational Biology',
    },
    firefly: {
      name: 'Szentjánosbogár',
      short:
        'Meleg nyáréjszakákon világít a fű fölött. A nőstény nem tud repülni, a fényével hívja a párját. A lárvája csigákra vadászik.',
      kid: 'Világító bogár. A fényével keresi a párját a sötétben.',
      long: 'A kis szentjánosbogárnál terepkísérlettel mutatták ki, hogy a párkeresésben a fény mellett az illat is szerepet kap: a két jelzés együtt működik.',
      source: 'Zoological Journal of the Linnean Society, 2024',
    },
    earthworm: {
      name: 'Földigiliszta',
      short:
        'Eső után a felszínre jön, és a nedves talajon mászik. A járatai lazítják és szellőztetik a földet, amelyben a hangyák is ásnak.',
      kid: 'Hosszú, nyúlós giliszta. Eső után bújik ki a földből.',
      long: 'Nem minden giliszta jön elő az esőben. Két faj összevetésekor az bújt ki, amelyik éjjel több oxigént fogyaszt, és ezért rosszabbul tűri, ha a járatát elönti a víz.',
      source: 'Chuang és Chen 2008, Invertebrate Biology',
    },
    woodlice: {
      name: 'Ászkák',
      short:
        'Korhadó fánál élnek, és elhalt növényeket esznek. Nem rovarok, hanem szárazföldi rákok. A páncéljuk megvédi őket a hangyáktól.',
      kid: 'Kis páncélos állatok a korhadt fa mellett. A rákok rokonai.',
      long: 'Azért bújnak össze, hogy ne száradjanak ki. Nagy csoportban egy-egy ászka kevesebb mint feleannyi vizet veszít, mint egyedül.',
      source: 'Broly és mtsai 2014, Physiological Entomology',
    },
    millipede: {
      name: 'Ezerlábú',
      short:
        'Nyirkos avarban és korhadt fánál él, elhalt leveleket eszik. Lassú, de rossz ízű, ezért a hangyák elkerülik.',
      kid: 'Rengeteg lába van, de nem ezer. Korhadt leveleket eszik.',
      long: 'Sok ezerlábú csípős szagú benzokinonokkal védekezik. A csuklyásmajmok ezért ezerlábúval dörzsölik be a bundájukat: a váladék távol tartja a szúnyogokat.',
      source: 'Weldon és mtsai 2003, Naturwissenschaften',
    },
    springtails: {
      name: 'Ugróvillások',
      short:
        'Két milliméteres állatkák a moha és az avar között. Gombákat és korhadékot esznek. A hangyák gyakran vadásznak rájuk.',
      kid: 'Parányi állatkák. Ha megijednek, nagyot ugranak.',
      long: 'A hasuk alá hajtott villa lök nagyot rajtuk. Egy gömb alakú fajnál az elrugaszkodás kevesebb mint két ezredmásodpercig tart, és másodpercenként egy méteres sebességet ad.',
      source: 'Smith és Harrison 2024, Integrative Organismal Biology',
    },
    bushCricket: {
      name: 'Szöcske',
      short:
        'Nyár végén és ősszel ül a fűben. Hosszú csápjával figyel, és ha valami közeledik, messzire ugrik.',
      kid: 'Zöld szöcske hosszú csáppal. Hatalmasat tud ugrani.',
      long: 'A sáskának ugrás előtt teljesen be kell hajlítania a hátsó lábát, hogy megfeszítse. A szöcskének erre nincs szüksége: a hosszú lába emelőként löki el.',
      source: 'Burrows és Morris 2003, Journal of Experimental Biology',
    },
    feather: {
      name: 'Elhullajtott toll',
      short: 'Egy vörösbegy hagyta itt. A hangyáknak nem táplálék, a szél hamar továbbviszi.',
      kid: 'Egy kismadár elhagyott tolla. Nagyon könnyű, elfújja a szél.',
      long: 'A narancssárga tollak üzenetet hordoznak: egy kísérletben a hím vörösbegy a területére kitett tollcsomót is megtámadta, mintha betolakodó lenne.',
      source: 'Lack 1943, The Life of the Robin',
    },
    antlion: {
      name: 'Hangyaleső',
      short:
        'Homoktölcsér, az alján egy szárnyas rovar lárvája lapul. Aki a peremén megcsúszik, azt homokkal dobálja, amíg le nem gurul az állkapcsa közé. Eső után újra kell ásnia.',
      kid: 'Homoktölcsér, az alján egy éhes lárva bújik el. A hangyáknak jobb kikerülni!',
      long: 'A homokdobálás kis lavinákat indít a tölcsér falán, és a lecsúszó homok a zsákmányt is lejjebb sodorja. A finom szemű, száraz homok a legjobb a csapdához.',
      source: 'Devetak és mtsai 2020, Journal of Experimental Biology',
    },
    toad: {
      name: 'Barna varangy',
      short:
        'Nyirkos estéken jön elő. Mozdulatlanul ül, és csak azt veszi észre, ami mozog: azt a ragadós nyelvével kapja be. A hátát borító szemölcsök keserű váladéka védi.',
      kid: 'Ül, és meg sem moccan. Aztán hopp: kinyújtja a hosszú, ragadós nyelvét!',
      long: 'A nyelvét rugóként lövi ki: az állkapocsnyitó izom előre megfeszül, és az elraktározott energia egyszerre szabadul fel.',
      source: 'Lappin és mtsai 2006, Journal of Experimental Biology',
    },
    lizard: {
      name: 'Fürge gyík',
      short:
        'Reggelente a napos kövön melegszik fel, mert a teste a környezetétől kap meleget. Pókra, bogárra és sáskára vadászik; a hím oldala tavasszal élénkzöld.',
      kid: 'A meleg kövön napozik. Ha felmelegedett, olyan gyors, hogy alig látod!',
      long: 'Az Olasz-Alpokban a fürge gyíkok nagyjából azt ették, ami akadt, a hangyákat viszont feltűnően kerülték.',
      source: 'Crovetto és Salvidio 2013, Folia Zoologica',
    },
    hedgehog: {
      name: 'Keleti sün',
      short:
        'Éjszaka jár, és hangosan szuszogva túrja az avart. A hangyák szétszaladnak előle, de nem értük jön. A telet összegömbölyödve átalussza.',
      kid: 'Tüskés éjszakai vándor. Ha megijed, gombóccá gömbölyödik!',
      long: 'Egy angliai vizsgálatban 177 sün gyomrában a hernyók, a bogarak és a földigiliszták tették ki a táplálék több mint felét.',
      source: 'Yalden 1976, Acta Theriologica',
    },
    squirrel: {
      name: 'Vörös mókus',
      short:
        'Ősszel egyenként ássa el a makkot és a mogyorót a téli napokra. Amit elejt vagy nem talál meg, azon más lakik jól, vagy fa nő belőle.',
      kid: 'Elássa a makkot télire. Néha elejt egyet, és azt a hangyák is megkóstolják!',
      long: 'Egy varsói parkban a mókusok elásott mogyoróinak nagyjából a fele tűnt el a megfigyelés alatt: a mókusok és mások is megtalálták.',
      source: 'Urban Ecosystems 2023, 10.1007/s11252-023-01360-w',
    },
    robin: {
      name: 'Vörösbegy',
      short:
        'Az erdő kis énekese. A talajon ugrálva keresi a rovarokat, pókokat és férgeket; ősszel és télen bogyót is eszik. A hangyát sem veti meg.',
      kid: 'Piros mellű kismadár. Ugrálva keresgél, és közben szépen énekel.',
      long: 'A vörösbegy érzékeli a Föld mágneses terét: a vándorláskor belső iránytű segíti a tájékozódásban.',
      source: 'Wiltschko és Wiltschko 1972, Science',
    },
    moss: {
      name: 'Mohapárna',
      short:
        'Puha mohapárna. Szivacsként szívja magába az esőt, ezért körülötte sokáig nyirkos marad a talaj. A hangyáknak nem táplálék.',
      kid: 'Puha, zöld moha. Sok vizet tárol.',
      long: 'A mohapárnákban medveállatkák élnek. Ezek a fél milliméteres állatkák kiszáradva évekig életben maradnak, és egy kis víztől újra feléledhetnek.',
      source: 'Guidetti és Jönsson 2002, Journal of Zoology',
    },
    leaf: {
      name: 'Lehullott levél',
      short:
        'Egy lehullott falevél. A hangyáknak nem táplálék, de alatta apró ízeltlábúak rejtőznek.',
      kid: 'Egy lehullott levél. Alatta kis bogarak bújnak meg.',
      long: 'Az erdő avarjában egyetlen négyzetméteren több tízezer ugróvillás is élhet. Ezek a parányi ízeltlábúak a hangyák gyakori zsákmányai.',
      source: 'Hopkin 1997, Biology of the Springtails',
    },
    midden: {
      name: 'Szemétdomb',
      short:
        'A kolónia szemétdombja a bejárat közelében. Ide hordják a dolgozók a hulladékot és az elpusztult társaikat.',
      kid: 'Ide viszik a hangyák a szemetet. Így tiszta marad a fészek.',
      long: 'A levélvágó hangyáknál a szemetet külön dolgozók kezelik, és ők nem járnak be a fészek többi részébe. Így a kórokozók nem jutnak el a fiasításhoz és a gombakerthez.',
      source: 'Hart és Ratnieks 2001, Behavioral Ecology and Sociobiology',
    },
    dandelion: {
      name: 'Pitypang',
      short:
        'Gyakori, sárga virágú növény. Ami egy virágnak látszik, az valójában sok apró virágból álló fészekvirágzat.',
      kid: 'Sárga virág. Később fehér, pihés gömb lesz belőle, amit a szél szétfúj.',
      long: 'A pitypang termése a szélben repül. Az ernyője mögött a levegő egy különleges, leváló örvénygyűrűt alkot, és ez tartja a magot sokáig a levegőben.',
      source: 'Cummins és mtsai 2018, Nature',
    },
  },
  food: {
    label: 'A kiválasztott élelem',
    name: {
      honeydew: 'Mézharmatcsepp',
      insect: 'Elhullott légy',
      seeds: 'Magok',
      biscuit: 'Kekszmorzsa',
      apple: 'Almaszelet',
      water: 'Vízcsepp',
      preyBeetle: 'Elejtett futóbogár',
      preyNymph: 'Elejtett poloskalárva',
      preyLarva: 'Elejtett katicalárva',
      preyCaterpillar: 'Elejtett hernyó',
      preySpider: 'Elejtett farkaspók',
      puddle: 'Tócsa',
      strawberry: 'Erdei szamóca',
      raspberry: 'Málna',
      blackberry: 'Szeder',
      bilberry: 'Fekete áfonya',
      sloe: 'Kökény',
      wildApple: 'Vadalma',
      wildPear: 'Vadkörte',
      acorn: 'Makk',
      hazelnut: 'Mogyoró',
      resin: 'Gyanta',
      needles: 'Fenyőtű',
      violetSeed: 'Ibolyamag',
      preyCarabus: 'Elejtett aranyos futrinka',
      preyGrub: 'Elejtett szarvasbogárlárva',
      preyElater: 'Elejtett pattanóbogár',
      chitin: 'Csillogó kitin',
      bigCaterpillar: 'Hatalmas hernyó',
      woodGrubs: 'Szúlárvák',
      nectar: 'Bükkönynektár',
      earthworm: 'Földigiliszta',
      depot: 'Előretolt raktár',
    },
    about: {
      honeydew: 'A levéltetvek édes ürüléke. A hangyák a begyükbe isszák, és otthon szétosztják.',
      insect:
        'Egy elpusztult légy. A hangyák feldarabolják, és darabonként hordják haza: a fehérje a lárváknak és a királynőnek kell.',
      seeds:
        'Növényi magok zsíros, fehérjedús függelékkel. A hangyák a függeléket megeszik, a magot kidobják, és így terjesztik a növényt.',
      biscuit: 'Egy elejtett kekszmorzsa. Főleg cukor, a hangyák darabokban hordják haza.',
      apple: 'Egy vékony almaszelet. Édes lé van benne, a hangyák a begyükbe isszák.',
      water: 'Esőcsepp a földön vagy egy fűszálon. A hangyák megisszák, de hamar felszárad.',
      preyBeetle: 'A vadászok zsákmánya. Darabonként hordják haza, sok fehérje van benne.',
      preyNymph: 'A vadászok zsákmánya. Darabonként hordják haza a fiasításnak.',
      preyLarva:
        'A levéltetveket pusztító katicalárva, most a vadászok zsákmánya. Sok fehérjét ad a fiasításnak.',
      preyCaterpillar: 'A vadászok zsákmánya: egy hernyó puha teste. Darabonként hordják haza.',
      preySpider: 'A legnagyobb zsákmány. Sok forduló kell, mire mind hazakerül.',
      puddle:
        'Apró tócsa, amelyet az eső hagyott egy mélyedésben. Sok hangya ihat belőle, de fél nap alatt felszárad vagy beszivárog.',
      strawberry: 'Egy lehullott erdei szamóca. Édes leve van, a hangyák a begyükbe isszák.',
      raspberry:
        'Egy lehullott szem málna. Ahol a bogyócskák felszakadtak, a hangyák isszák az édes levét.',
      blackberry:
        'Egy szem szeder a szederbokor alól. Édes, a hangyák a levét a begyükben viszik haza.',
      bilberry:
        'Egy fekete áfonya a törpecserje alól. Kicsi, de édes: a hangyák kiszívják a levét.',
      sloe: 'A kökénybokor termése. Fanyar, az első fagy után édesebb, és télen is a bokor alatt marad.',
      wildApple:
        'Lehullott vadalma a fa alól. Ahol a héja felrepedt, a hangyák lakomáznak a levén.',
      wildPear:
        'Lehullott vadkörte. Ahol a héja felrepedt, a hangyák a begyükbe isszák az édes levét.',
      acorn:
        'A tölgy termése. Kemény: a hangyák csak ott rágják a belét, ahol a héja megrepedt, vagy egy makkormányos kifúrta.',
      hazelnut:
        'A mogyoróbokor termése. Kemény héjú, a hangyák csak a megrepedt mogyoró olajos belét rágják.',
      // M5-05a: the rare materials, fetched by squads only.
      resin:
        'Fenyőgyanta, ami a kéreg sebéből szivárgott ki és megkeményedett. Az erdei hangyák darabkáit behordják a fészekbe, mert visszaszorítja a baktériumokat és a gombákat. Nem élelem: a kincskamrába kerül.',
      needles:
        'Lehullott fenyőtű és famorzsa a fenyő alatt. Az erdei hangyák ebből rakják a kupacukat. Nem élelem: a kincskamrába kerül.',
      violetSeed:
        'Az ibolya magja, rajta egy olajos függelékkel, az elaioszómával. A hangyák hazaviszik, így terjed az ibolya. Nem élelem: a kincskamrába kerül.',
      // M5-05b: the rare prey and what they leave.
      preyCarabus:
        'Ritka és nagy zsákmány. Sok fehérje van benne, darabonként hordják haza a fiasításnak.',
      preyGrub: 'Ritka zsákmány: egy vastag, puha lárva. Sok forduló kell, mire mind hazakerül.',
      preyElater: 'Ritka zsákmány. Kemény páncélját a hangyák az ízületeknél bontják meg.',
      chitin:
        'Egy ritka rovar kemény, fénylő páncéldarabja. A rovarok páncélját kitin és fehérjék építik fel. Csak osztag hozza el. Nem élelem: a kincskamrába kerül, és a legerősebb fejlesztésekhez kell.',
      nectar:
        'A bükköny nemcsak a virágában ad nektárt, hanem a levelek tövén is. Az édes cseppek hangyákat csalogatnak, amelyek közben a növény kártevőit is zavarják.',
      earthworm:
        'Eső után a földigiliszta a felszínre jön. Egy elpusztult giliszta rengeteg fehérje: a hangyák darabonként hordják haza.',
      depot:
        'Amit a gyűjtők a közelben találtak, ide hordták össze. Innen viszik haza, darabonként. Ha sokáig itt marad, megromlik.',
      woodGrubs:
        'Kis bogárlárvák a korhadó rönkből. A fát rágják, puha testük csupa fehérje és zsír. A hangyák darabonként viszik haza a fiókáknak.',
      bigCaterpillar:
        'Egy lepke nagyra nőtt hernyója, ami a fáról pottyant le. Puha teste csupa fehérje: a hangyák napokig etethetik belőle a fiókákat, ha hazahordják.',
    },
    kid: {
      honeydew: 'Édes csepp, amit a levéltetvek adnak. A hangyák megisszák.',
      insect: 'Egy döglött légy. A hangyák apró darabokban hazaviszik a kicsiknek.',
      seeds:
        'Magok, rajtuk finom falat a hangyáknak. A magot otthagyják, és új növény nőhet belőle.',
      biscuit: 'Egy kekszmorzsa. Édes, a hangyák szeretik.',
      apple: 'Egy almaszelet. Édes leve van, a hangyák megisszák.',
      water: 'Egy esőcsepp. A hangyák megisszák.',
      preyBeetle: 'A vadászok elkapták. Most darabonként hazaviszik.',
      preyNymph: 'A vadászok elkapták. Most darabonként hazaviszik.',
      preyLarva: 'A vadászok elkapták. Most darabonként hazaviszik.',
      preyCaterpillar: 'A vadászok elkapták. Most darabonként hazaviszik.',
      preySpider: 'Nagy zsákmány! Sokáig tart, mire mind hazaviszik.',
      puddle: 'Kis tócsa az eső után. Sok hangya iszik belőle.',
      strawberry: 'Egy piros szamóca. Édes, a hangyák megisszák a levét.',
      raspberry: 'Egy szem málna. A hangyák isszák az édes levét.',
      blackberry: 'Egy szem szeder. Édes, a hangyák szeretik.',
      bilberry: 'Egy kis kék bogyó. Édes, a hangyák kiszívják.',
      sloe: 'Egy kökény. Kicsit savanyú, de a hangyák megisszák a levét.',
      wildApple: 'Egy leesett kis alma. Ahol megrepedt, a hangyák isszák a levét.',
      wildPear: 'Egy leesett kis körte. A hangyák isszák az édes levét.',
      acorn: 'Egy makk a tölgyfáról. Kemény, csak egy kicsit tudnak rágni belőle.',
      hazelnut: 'Egy mogyoró. Kemény, csak a repedésnél tudnak belőle enni.',
      resin: 'Ragacsos fenyőgyanta. Nem eszik meg: a fészekben tisztán tartja a kamrákat.',
      needles: 'Fenyőtűk. A hangyák ebből építenek.',
      violetSeed: 'Ibolyamag. A hangyák hazaviszik, és új ibolya nőhet belőle.',
      preyCarabus: 'Ritka, nagy zsákmány! Darabonként hazaviszik.',
      preyGrub: 'Ritka, kövér zsákmány! Sokáig tart, mire mind hazaviszik.',
      preyElater: 'Ritka zsákmány! Darabonként hazaviszik.',
      chitin: 'Csillogó páncéldarab. Küldj érte osztagot, és a kincskamrába viszik!',
      woodGrubs: 'Kövér kis lárvák a rönkből. A kicsik nagyon szeretik!',
      nectar: 'Édes csepp a bükköny levelén. A hangyák ezért látogatják!',
      earthworm: 'Egy hosszú giliszta! Sok hangya kell hozzá.',
      depot: 'A hangyák erdei kamrája. Innen viszik haza a finomságokat!',
      bigCaterpillar: 'Egy óriási hernyó! A hangyák darabonként hazaviszik a kicsiknek.',
    },
    protein: 'Fehérje',
    sugar: 'Cukor',
    water: 'Víz',
    // "120 / 500 mg (+30%)" (M5-02g): the share is what is left, of the HUD meter.
    amount: '{left} / {whole} mg ({share})',
    amountHint: 'A zárójelben: ennyivel nőne a fenti készletsáv, ha a maradék mind hazakerülne.',
    fresh: 'Friss',
    freshFor: 'még kb. {hours} órán át',
    freshSoon: 'már nem sokáig',
    spoiled: 'Megromlott: a hangyák már otthagyják.',
    rotting: 'Rothad: puha és barna, de a hangyák továbbra is isszák a levét.',
    rottingKid: 'Már rothad, de a hangyák még megisszák a levét.',
    // "Most nem hordják: a cukor már nem fér el a raktárkamrákban." (M3-02c)
    storeFull:
      'Most nem hordják: a fő tápanyaga ({nutrient}) már nem fér el a raktárkamrákban. Áss új raktárkamrát, vagy várd meg, amíg a kolónia felél a készletből.',
    gone: 'Eltűnik',
    goneIn: 'kb. {hours} óra múlva',
    goneSoon: 'hamarosan',
    send: 'Csapatot küldök érte',
    sendHint: 'A szabad hangyákból csapatot tervez, amely hazahordja.',
  },
} as const;
