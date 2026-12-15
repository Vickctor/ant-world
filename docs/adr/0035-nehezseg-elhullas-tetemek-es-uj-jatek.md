# ADR-0035: Nehézség, elhullás, tetemek, búcsú, életrajz és új játék

- **Állapot:** Elfogadva (M2-03)
- **Dátum:** 2026-12-14

## Kontextus

Az M2-02-ig a kolóniában senki nem halt meg: üres készletnél a fogyasztás egyszerűen megállt, a hangyák örökké éltek, és a játéknak egyetlen, rögzített tempója volt. Az M2-03 feladata a három nehézségi mód, az elhullás, a tetemek kihordása és az új játék párbeszéd, az [ADR-0034](0034-fejlesztesek-megfigyelesek-es-kerti-ev.md) szerint az életrajzzal együtt.

A tulajdonos a lépés előtt egy kérdéssorozatban döntött; ezek a döntések kötnek:

- egy lépésben készül el minden;
- az élettartam valósághű, több tényezőből: átlag kb. másfél biológiai év (a ×20-as tempóval kb. négy valós hét), széles szórással; a kinti munka koptat; láthatatlan ragadozó nincs;
- éhínségben a valós sorrend érvényes: előbb lassulás és kevesebb pete, aztán a dolgozók megeszik a petéket és a lárvákat, végül a legidősebb dolgozók pusztulnak el; a királynőt etetik utoljára;
- a tetem látszik, és a takarítók kihordják; a kertben néhány óra alatt eltűnik;
- a nehézség a kolónia egész életére szól;
- gyerekmódban senki nem hal meg: a nagyon öreg hangya elbúcsúzik, és kisétál a kertből;
- gyerekmódban a kolónia feleannyit eszik, a másik két módban a valós becslés szerint;
- normál módban kb. egy valós nap a türelem, utána naponta a dolgozók kb. negyede hullik el, a legidősebbek előbb; valósághű módban kb. fele ennyi a türelem;
- egy ismerős hangya haláláról a naplóig (M2-06) egy csendes, magától elhalványuló sor szól a kolónia kártyája alatt, és az adatlapja emlékkártyaként megmarad;
- új kolónia a beállításokból indítható, megerősítéssel; a régi kolónia utolsó mentése biztonsági másolatként megmarad.

## Döntés

### 1. A nehézség adat, és a kolónia egész életére szól

A `DifficultyPolicy` (`domain/difficulty`) a `content/balance/difficulty.ts` három sorából épül. A faj számai minden módban a valós becslések; a mód azt mondja meg, mennyit használ belőlük a kolónia, és mit tesz vele az üres készlet.

| | Gyerek | Normál | Valósághű |
| --- | --- | --- | --- |
| Fogyasztás (`consumptionScale`) | a valós fele | valós | valós |
| Öregség (`oldAge`) | búcsú | elhullás | elhullás |
| Éhség és szomjúság öl (`privationKills`) | nem | igen | igen |
| A királynő legyengül / elpusztulhat | nem / nem | igen / nem | igen / igen |
| Türelem (`graceScale`) | – | 1 | 0,5 |
| Az elhullás üteme (`deathRateScale`) | 0 | 1 | 1,5 |
| Megmaradó utolsó dolgozók (`lastWorkers`) | – | 3 | 0 |

A mód a `GameConfig` része (`seed`, `difficulty`, `colonyName`), a mentésben és az állapot-hash-ben is benne van, és nincs parancs, ami átírná. A távollét módonkénti korlátja az M2-05-ben kerül a szabályzatba.

### 2. A szabályok vesznek el a főkönyvből, a munka utánamegy

Három új szabály fut az `economy` rendszerben, ugyanazzal a kóddal élőben és távollétben:

- **`Privation`** (a `Hydration` után): három órát vezet a `Hardship` főkönyvben (éhség: üres cukorkészlet; szomjúság: üres vízkészlet és száraz föld; fehérjehiány). A `Metabolism` és a `Hydration` minden lépésben megmondja, a szükséglet mekkora részét nem tudta kiadni; az óra ennyivel jár előre, jóllakott időben a többszörösével vissza.
  1. A türelmen belül a hangyák csak lassulnak (`PrivationPace`: a türelem végére 40%-kal), és a királynő kevesebbet rak (a készletjelzők eddig is szorzói a petézésnek).
  2. Hat valós óra ínség után a dolgozók megeszik a fiókákat: előbb a petéket, aztán a legkisebb lárvákat; a bábokat nem. A megevett fióka anyagának egy része visszakerül a készletbe.
  3. A türelem után a dolgozók várható értékben hullanak (a tört rész a főkönyvben megy tovább, így a szabály lépésméret-független), mindig a legidősebb. A mód által megkímélt utolsó dolgozók megmaradnak.
  4. A királynőt etetik utoljára: a türelem után három valós nap alatt gyengül el teljesen (`Queen.condition`), a petézés új tényezője ez az erőnlét. Valósághű módban nullánál elpusztul; egy valós nap ellátás után újra a régi.
- **`Aging`**: minden hangyának saját élettartama van, a faj Weibull-görbéjének kvantilise egy seedből és a hangya azonosítójából számolt szerencsénél (nem tárolt érték: ugyanaz a seed ugyanazt adja). A kopott kor a kor plusz a kint töltött idő; aki eléri az élettartamát, elpusztul. Gyerekmódban ehelyett búcsút vesz (`Ant.takeLeave`).
- **`CorpseDecay`**: a kerti tetem három biológiai nap (a ×20-as tempóval kb. 3,6 valós óra) után eltűnik; a fészekben legfeljebb 48 tetem fér el, az azon túli legrégebbi hulladékká esik szét.

A halál egyetlen kapun megy át: `Colony.lose(ant, cause, …)`. Ez kiveszi a hangyát a `Population`-ből, tetemet ír a `Corpses` főkönyvbe (búcsúnál nem), az ismerős hangyát és mindig a királynőt felírja a `Departed` emlékei közé (legfeljebb 60), és `AntDeparted` eseményt ad; az utolsó hangyánál `ColonyEnded` is megy.

A szabályok nem tudnak a hangyák helyéről. Az `AgentLabor` a `Population` verziószámából veszi észre a változást: felszabadítja az eltűnt hangya helyét (`removeSlot`), a munkáját és a terhét, a tetemet pedig oda teszi, ahol a hangya állt. Ehhez a rendszerek sorrendje megváltozott: **az `economy` a munka előtt fut**, így egy tick végén (és minden mentésben) a főkönyv és a hangyák tömbjei egyeznek.

### 3. Tetemek és kihordás

- A tetem ott fekszik, ahol a hangya meghalt, a hangyamodell új `dead` klipjével (az oldalán, behúzott lábakkal). A pillanatképben az élő hangyák után jön, saját nemzedékszámmal, így a nézetnek nem kell külön réteg.
- A fészekben a tetem tömege (dolgozó 1,2 mg, királynő 25 mg) hulladéknak számít a tisztaságmérőn, és takarítót hív. A takarító előbb a tetemet viszi (`toCorpse` → `carryingCorpse`), a szemétdombon rakja le; az út a takarítóutak közé számít.
- A növényen elpusztult hangya leesik: nem marad tetem.

### 4. Búcsú gyerekmódban

A búcsúzó hangya a `Farewell` megbízással a kert egyik legtávolabbi pontjára sétál (az őrjárat pontjainak legtávolabbi negyede közül), ott eltűnik, tetem nélkül; a halálhír sora azt mondja: „elbúcsúzott, és kisétált a kertből”. Esőben, éjjel megvárja, míg ki lehet menni. A valóságban is ismert, hogy a haldokló hangya elhagyja a fészket (Heinze és Walter 2010).

### 5. Életrajz és ismerős hangyák

- Az `AntLife` számolja, amit a hangya tett: hazahordott falat, fejőút, etetés a fészekben, takarítóút, a kint töltött idő, és három „első” (első kinti út, első falat, első fejés). A számlálókat a megbízások a munka végén írják.
- Az adatlap ezt mutatja; a soha nem végzett munka sora kimarad. Az „elsők” csak a játékban kikelt hangyáknál látszanak: a kezdő kolónia hangyái a játék előtt is jártak kint, azt senki nem számolta. A királynő lapján az áll, hogy ő rakja a petéket.
- Ismerős az a hangya, akit a játékos átnevezett, kijelölt vagy követett (`MeetAnt` parancs a kijelöléskor). Az ismerős hangya halálakor a `DeparturesPresenter` egy csendes sort mutat a kolónia kártyája alatt (45 másodperc, legfeljebb három egyszerre); a sorra kattintva megnyílik az adatlap. Az elhunyt hangya nyitott adatlapja emlékkártya lesz: nem nevezhető át, nem követhető, és az életét mutatja. Az emlékek mentve vannak, az M2-06 naplója ebből dolgozik.
- Távolléti pár: az elhullás szabály; az életrajz számlálói távollétben a `ThroughputLabor` arányában nőnek (M2-05).

### 6. Új játék

- Mentés nélkül a játék az **új játék párbeszéddel** indul: a kolónia és a királynő neve (mindkettőhöz kedves szót ajánl, „másik név” gombbal, átírható) és a három mód a leírásával.
- A beállításokban látszik a kolónia neve és módja, és onnan indítható **új kolónia**, két lépésben megerősítve. A futó játék előbb ment, a választás a lap munkamenet-tárolójában várja meg az újratöltést, és az új játék tiszta lappal indul. A régi kolónia utolsó mentése a háromtagú gyűrű régebbi másolata marad, amíg az új mentések ki nem szorítják (a helyreállító képernyő az M2-04-ben jön). *Megjegyzés (2026-12-15, M2-04):* a régi kolónia azóta csere előtti állapotként marad meg, a következő cseréig, és a mentések oldaláról visszahozható ([ADR-0036](0036-mentesek-napi-masolat-es-helyreallitas.md)).
- A debug URL (`&seed=`, `&phase=`, `&ants=`, új: `&difficulty=`) párbeszéd és név nélkül indít új játékot, hogy ugyanaz az URL ugyanazt a játékot adja.
- Ha a kolónia kihal (valósághű mód), a kolónia kártyája alatt „A kolónia kihalt” áll, új kolónia gombbal. A napló lezáró oldala az M2-06-ban készül.

### 7. Mentés: 14-es séma

- `config.difficulty`, `config.colonyName`;
- hangyánként `life`, `familiar`, `leaving`, a királynőnél `condition`;
- kolóniánként `hardship`, `corpses`, `departed`.

A 13 → 14 migráció normál módot, üres kolónianevet, újonnan induló életrajzokat és ép királynőt ad. Új arany mentés: valósághű módú, elnevezett kolónia éhínség után, tetemmel és egy megemlékezett hangyával.

### Források és becslések

A hivatkozásokat emlékezetből idéztem, a lépés nem olvasta újra őket; ahol egy szám mellett nincs forrás, az becslés, és a `content` fájlokban is így van jelölve.

- Dolgozók élettartama: a fekete kertihangya dolgozói laboratóriumban egy-két évig élnek (Hölldobler és Wilson 1990, *The Ants*); a szénhidrátban gazdag étrenden élnek a legtovább (Dussutour és Simpson 2012). A görbe alakja (Weibull, 820 nap, alak 3) és az, hogy egy kinti nap kettőt koptat, becslés: aki soha nem megy ki, kb. két évig él, aki többnyire kint van, alig többet egynél.
- A kinti munka az öregeké, és ők halnak előbb (például Moroń, Witek és Woyciechowski 2008).
- Királynő: a rekord 28¾ év mesterséges fészekben (Kutter és Stumper 1969); itt átlag kb. 18 év (becslés).
- Fiókaevés éhínségben: sok hangyafajnál leírt viselkedés (Hölldobler és Wilson 1990; Rueppell és Kirkman 2005 a *Temnothorax*-nál). A megevett fióka tápértéke becslés.
- Tetemkihordás: Wilson, Durlach és Roth 1958 (az olajsav váltja ki); a kihordás növeli a túlélést (Diez, Lejeune és Detrain 2014, *Myrmica rubra*).
- A haldokló hangya elhagyja a fészket: Heinze és Walter 2010 (*Temnothorax unifasciatus*).
- A türelem, az elhullás üteme és a gyerekmód fele fogyasztása a tulajdonos döntése; a szomjúság fele türelme és kétszeres üteme, a királynő háromnapos elgyengülése, a tetemek tömege és a fészek 48-as korlátja becslés.

## Következmények

- A kolónia el tud fogyni: a normál mód megbocsát (a királynő és az utolsó három dolgozó megmarad, tehát mindig van visszaút), a valósághű nem.
- A létszámszabályozás (M2-07) és a kiegyensúlyozás (M2-08) már a születés és a halál egyensúlyával számolhat; az élettartam és a türelem számai ott hangolhatók.
- A tetemek az élő hangyák pillanatkép-helyeiből kapnak helyet; 500 hangya mellett a 48 fészekbeli tetem és a kerti tetemek beleférnek, de egy tömeges elhullásnál a legutolsó tetemek nem látszanak, amíg hely nem szabadul fel.
- A falon vagy mennyezeten elpusztult hangya teteme ott marad abban a pózban, amíg el nem viszik (nem esik le).
- Új rendszersorrend: aki szabályt ír, számíthat rá, hogy a munka ugyanabban a tickben már a szabály utáni főkönyvet látja.
- Az elhunyt, nem ismerős hangyára nem lehet rákattintani (nincs róla mit mutatni); az ismerős teteme körül megmarad a kijelölés gyűrűje, amíg el nem viszik.
- A `LocalSimulationPort`, a `colonyLabor`, a `startGame`, a `SelectionView`, a `tools/assets/validate.ts` és a `tools/assets/build.ts` szétbontva; a régi mérettúllépések listája ennyivel rövidebb.

## Elvetett lehetőségek

- **Egyetlen élettartam-szorzó vagy fix életkor:** minden hangya egyszerre halna meg, és a gyűjtők kopása nem látszana. A tulajdonos több tényezős, valósághű modellt kért.
- **Tárolt élettartam hangyánként:** a seedből és az azonosítóból számolt szerencse ugyanazt adja mentés nélkül, és a faj görbéjének hangolása a meglévő mentésekre is hat.
- **Véletlen halál éhínségben:** a várható értékes, legidősebbtől haladó elhullás lépésméret-független és kiszámítható; a játékos látja, ki van veszélyben.
- **A munka rendszere öli meg a hangyát:** akkor távollétben más kód futna. A szabály a főkönyvből vesz el, a hangyák tömbje követi.
- **Váltható nehézség:** a tulajdonos döntése szerint nem váltható; így a távolléti korlát és a mérleg is egyértelmű.
- **Új kolónia újratöltés nélkül:** a futó játék minden erőforrását (3D nézet, mentés, fülzár) helyben kellene lebontani és újraépíteni; az újratöltés ugyanazt az utat járja, mint egy rendes indulás.
- **A halálhír felugró ablakban:** a tulajdonos csendes sort kért; a napló (M2-06) lesz a helye.
