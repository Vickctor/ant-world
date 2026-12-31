/**
 * Why a heavy loss happened, on its line of the chronicle (M5-03b, ADR-0129): one sentence on
 * the cause in the game, one on the biology, with its source.
 */
export const HU_LOSSES = {
  spider: {
    text: 'A farkaspók azokat kapta el, akik egyedül jártak: rájuk ront, a csoportot viszont kerüli. A pókok a hangyákat sem kedvelik: kísérletben már a fekete kerti hangya lábnyomának szagára is sűrűbben odébbálltak.',
    source: 'Mestre, Bucher és Entling (2014), Journal of Zoology 293: 119–125',
  },
  bird: {
    text: 'A vörösbegy ugrálva keresgél, és azt csípi fel, aki épp a csőre elé kerül. Dél-Spanyolországban ősszel és télen a hangya az egyik fő tápláléka.',
    source: 'Herrera (1984), Ardeola 30: 77–81',
  },
  web: {
    text: 'A törpepók ragadós végű szálakat feszít a földhöz: aki nekimegy, azt a szál felrántja. A parti törpepók zsákmányának nagy része hangya, ezért a járt utak mellé telepszik.',
    source: 'British Arachnological Society: Cryptachaea riparia',
  },
  antlion: {
    text: 'A homok épp olyan meredeken áll a tölcsér falában, hogy a hangya súlya alatt megcsússzon. A lárva a feje egy rántásával homokot dob rá, és az visszasodorja. Kísérletben a csapdaállkapcsú hangyák több mint fele mégis kimenekült a tölcsérből.',
    source: 'Larabee és Suarez (2015), PLOS ONE 10: e0124871',
  },
  toad: {
    text: 'A varangy csak azt veszi észre, ami mozog, a hangyák pedig sorban járnak el előtte. Tavasszal elütött varangyok beleiben a zsákmány harmada, máshol háromnegyede hangya volt.',
    source: 'Kolenda és mtsai (2019), European Journal of Wildlife Research',
  },
  lizard: {
    text: 'A felmelegedett gyík gyorsabban lecsap, mint ahogy a hangya kitérhetne. Ritkán teszi: az Olasz-Alpokban a gyíkok feltűnően kerülték a hangyákat, pedig bőven volt belőlük.',
    source: 'Crovetto és Salvidio (2013), Folia Zoologica',
  },
  rottenLog: {
    text: 'A százlábú a kéreg alatt lapul, és tapintással találja meg a zsákmányát; aki egyedül téved elé, azt elkapja. A barna százlábú apró gerinctelenekre vadászik, és épp a korhadó fa alatt él.',
    source: 'Wikipedia: Lithobius forficatus; Nature 156 (1945)',
  },
  sandSlope: {
    text: 'A csupasz homokot a déli nap sokkal jobban felhevíti, mint a levegőt, és a hangya egészen a talaj fölött jár. Meleg napokon 11 és 16 óra között veszélyes ott gyűjteni. A határ a játék becslése.',
    source: 'a játék becslése',
  },
  mossHollow: {
    text: 'Az esővíz a mélyedésben fut össze, és még órákig ott áll. A hangyát elsodorja, ezért eső után 3 óráig veszélyes ott gyűjteni. Az időtartam a játék becslése.',
    source: 'a játék becslése',
  },
  cloudburst: {
    text: 'A nyitott bejáraton gyorsabban folyt be a víz, mint ahogy a felső kamrákból el lehetett menekülni. A faj mégis szívós: egy nagy nyári árvíz után a fekete kerti hangya nem lett ritkább az elöntött réten.',
    source: 'Hertzog és mtsai (2016), PLoS ONE 11',
  },
  hunger: {
    text: 'Több élelem fogyott, mint amennyit a gyűjtők hazahordtak, és kiürült a készlet. Koplaláskor előbb a fiókák fogynak, aztán a dolgozók, és a királynő bírja a legtovább; ezt egy rokon hangyafaj 21 kolóniáján mérték ki.',
    source: 'Rueppell és Kirkman (2005), Insectes Sociaux 52: 282–290',
  },
  thirst: {
    text: 'Több víz fogyott, mint amennyit a hangyák ittak és hazahordtak. A kis testű hangya gyorsan kiszárad: a talajlakó fajok rosszabbul bírják a szárazságot, mint a fán élők.',
    source: 'Hood és Tschinkel (1990), Physiological Entomology 15: 23–35',
  },
  huntLoss: {
    text: 'A zsákmány védekezett, és kevés hangya fogta egyszerre, hogy hamar legyűrje. A veszélyes préda a valóságban is sebesüléssel jár: egy afrikai termeszvadász hangya ezért hazaviszi a sérült társait.',
    source: 'Frank és mtsai (2017), Science Advances 3: e1602187',
  },
  aphidsEaten: {
    text: 'Egy katicalárva órákon át ette a tetveket, és senki sem kergette el. A hangyák őrizte telepen a katicák ritkábban jutnak tetűhöz, mert a hangyák elviszik, lelökik vagy megölik őket.',
    source: 'Majerus és mtsai (2007), Population Ecology 49: 15–27',
  },
  aphidsGone: {
    text: 'A hideg végzett az utolsó levéltetvekkel, de előbb még petéket raktak. A pete jobban bírja a telet: a petéknek nagyjából 70%-a, az élő tetveknek viszont akár mindegyike elpusztulhat.',
    source: 'Leather (1993), Journal of Applied Entomology 116: 217–233',
  },
} as const;
