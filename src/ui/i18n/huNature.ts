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
  things: {
    tree: {
      name: 'Öreg fenyő',
      short:
        'Egy idős fenyő vastag törzse, a lábánál tobozok és avar. Ágain levéltetvek élhetnek, és sok hangyafaj felmászik hozzájuk a mézharmatért.',
      kid: 'Hatalmas, öreg fenyőfa. A hangyák felmásznak rá, mert fent édes mézharmatot találnak.',
      long: 'A svájci hegyi erdők vöröshangyái (Formica paralugubris) megkeményedett fenyőgyantát gyűjtenek, és nagy mennyiségben beépítik a bolyukba. A gyanta gátolja a baktériumok és a gombák szaporodását, így védi a kolóniát a betegségektől.',
      source: 'Christe és mtsai 2003, Ecology Letters',
    },
    sapling: {
      name: 'Csemete',
      short:
        'Egy fiatal lombos fa, amely a nagy fák árnyékában nő. Ha levéltetvek telepednek a hajtásaira, a hangyák gyakran őrzik és fejik őket.',
      kid: 'Kis fa, ami még nő. Néha levéltetvek élnek rajta, és a hangyák vigyáznak rájuk.',
      long: 'A levéltetveket gondozó hangyák elkergetik a tetvek ellenségeit, például a katicabogarakat és a lárváikat, cserébe az édes mézharmatért. Ez a kölcsönös haszon a rovarvilág egyik legismertebb együttélése.',
      source: 'Way 1963, Annual Review of Entomology',
    },
    log: {
      name: 'Korhadó farönk',
      short:
        'Kidőlt, lassan korhadó fatörzs. Alatta és a kérge alatt rovarlárvák, ászkák és ugróvillások élnek, ezért jó vadászterület.',
      kid: 'Régen kidőlt, puha, korhadt fa. Alatta sok apró állat bújik meg.',
      long: 'A lóhangyák (Camponotus) és a Lasius brunneus nevű hangya a korhadó fában rágják ki a fészküket. A lóhangyák nem eszik meg a fát: csak a járataikat vájják bele, a forgácsot pedig kihordják.',
      source: 'Seifert 2018, The Ants of Central and North Europe',
    },
    bush: {
      name: 'Bokor',
      short: 'Alacsony, sűrű lombú cserje. Árnyékot ad, és alatta tovább marad nyirkos a talaj.',
      kid: 'Kicsi, sűrű növény sok levéllel. Alatta árnyék van.',
      long: 'Sok fás növény levelén vagy levélnyelén apró nektármirigyek vannak, amelyek a virágoktól függetlenül édes nedvet adnak. A hangyák ezt nyalogatják, és közben elriasztják a leveleket rágó rovarokat.',
      source: 'Heil és McKey 2003, Annual Review of Ecology, Evolution, and Systematics',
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
    },
    protein: 'Fehérje',
    sugar: 'Cukor',
    water: 'Víz',
    amount: '{left} / {whole} mg',
    fresh: 'Friss',
    freshFor: 'még kb. {hours} órán át',
    freshSoon: 'már nem sokáig',
    spoiled: 'Megromlott: a hangyák már otthagyják.',
    gone: 'Eltűnik',
    goneIn: 'kb. {hours} óra múlva',
    goneSoon: 'hamarosan',
    send: 'Csapatot küldök érte',
    sendHint: 'A szabad hangyákból csapatot tervez, amely hazahordja.',
  },
} as const;
