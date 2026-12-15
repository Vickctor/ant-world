# ADR-0044: Királynő-oldal, látható öregedés és kedvencek

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-15

## Kontextus

Az M2-07d lépés a `docs/MILESTONES.md` szerint a királynő saját naplóoldala, az öregedése és a kedvenc hangyák. Az [ADR-0040](0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md) rögzítette a keretet: a királynő kora évek alatt lassan csökkenti a petézést, a fajprofil forrással ellátott görbéje szerint; öt kedvenc lehet, a jelölés nem hat a viselkedésre, és az emlékük a 60-as korláton felül megmarad. A krónika az [ADR-0043](0043-kronika-sorai-es-a-napi-adatsor.md) óta kóddal és paraméterekkel írja a sorait.

A biológia a játékban gyorsabb a valós időnél: normál tempóban egy valós nap 20 biológiai nap (`TIME_BALANCE.phases.established.bioScale`). A kezdő királynő kb. 420 napos. A fajprofil görbéje (`lasiusNiger.brood.laying`) 3650 naptól 9125 napig csökkenti a petézést 40%-ra. Ez a játékban kb. 5 valós hónap után kezdődik, és kb. 14 hónap alatt ér le.

A tulajdonos döntései (2026-12-15):

- **A királynő oldala** új lap a terepnaplóban (nem a hangyakártyán).
- **Öregedés:** „játékosabb, láthatóbb”, vagyis néhány hónap alatt érezhetően kevesebb pete. Ez eltér az ADR-0040 forrásolt görbéjétől; a tulajdonos választása.
- **Valósághű mód:** ott a forrásolt görbe marad, és a királynő öregségtől elpusztulhat.
- **A mélység:** a tulajdonos rám bízta („döntsd el te, hogyan illik a játékba”).
- **Krónika:** a királynőről a petézés határainál (pl. 90%, 70%, 50%), a legyengülésnél és a felépülésnél ír.
- **Kedvencek:** csillag a hangyakártyán, az öt helyes lista a kolónia kártyáján (HUD); egy kattintás kijelöli és követi a hangyát.
- **Elpusztult kedvenc:** kikerül az öt hely közül, az emlékkártyája végleg megmarad, és a krónika bővebb sort ír róla.

## Döntés

### Látható öregedés (gyerek- és normál mód)

- A mód adatai közé új mező kerül: `queenAgeing` (`DifficultyData`). Gyerek- és normál módban ez a látható görbe (`VISIBLE_QUEEN_AGEING`): 1000 biológiai naptól 7700 napig csökken a petézés 50%-ra, és ott megáll.
- Ez a játékban kb. egy valós hónap után kezdődik. Fél év után a királynő kb. háromnegyed annyit petézik, egy év után a felét, és ennyi is marad. A kolónia kicsit lassabban nő, de ettől nem fogy el, és a királynő ezekben a módokban öregségtől nem pusztul el (mint eddig).
- Valósághű módban a mező `null`: a fajprofil forrásolt görbéje marad. Itt a királynő élettartama (`lifespan.queen`, kb. 18 biológiai év, ez a játékban kb. egy valós év) után el is pusztulhat.
- A `QueenLaying.ageFactor` a fiatalkori felfutást továbbra is a fajprofilból veszi, az öregkori csökkenést a mód görbéjéből vagy a fajprofilból. A szabály ugyanaz élőben és távollétben, és lépésméret-független (a biológiai időből számol).

### A királynő a krónikában

- Új sorfajták, a fontossági sorrendben az ínség után: `queenWeakened`, `queenRecovered`, `queenAgeing`.
- Új kategória (`queen`), ezzel új „Királynő” szűrő is jár.
- A `ChronicleSystem` másodpercenként nézi a királynőt:
  - **Öregedés:** sort ír, ha a korából adódó petézése egy határ (`CHRONICLE_BALANCE.queen.ageMarks`: 90, 70, 50%) alá esik.
  - **Legyengülés és felépülés:** sort ír, ha az állapota 0,8 alá esik, és ha újra teljes.
  - **Első találkozás:** amit akkor talál, azt ismertnek veszi. Így egy betöltött régi mentés nem kezdődik hamis sorokkal.
- A figyelő (`ChronicleWatch`) új mezői: `queenMark`, a legutóbb elmondott határ, és `queenWeak`.

### Kedvencek

- **A jelölés a hangya része** (`Ant.favourite`, a mentésben `world.colony.ants[].favourite`).
- **Parancs:** `SetFavourite { antId, on }`, a kolónia parancsai között.
  - Legfeljebb öt élő kedvenc lehet (`JOURNAL_BALANCE.favourites`); a hatodiknál `too-many` az elutasítás.
  - A jelölt hangya ismerős lesz (`familiar`), ahogy a kijelölt is.
- **A jelölés nem hat a szimulációra.** Csak az állapot-hash-ben és a mentésben látszik.
  - Teszt: két lockstepben futó játék közül az egyikben megjelölünk egy hangyát, egy perc múlva levesszük a jelölést, és utána a két állapot-hash újra egyezik.
- **Elpusztult kedvenc:**
  - Kikerül a listáról, mert a lista az élő hangyákból áll.
  - Az emléke `favourite: true` jelöléssel marad meg. A `Departed` a 60-as korláton felül tartja: ha telik a lista, a legrégebbi nem kedvenc emlék megy.
  - A krónika `favourite` sort ír a napokkal együtt, amennyit a hangya élt („Elment Galagonya, az egyik kedvenced: 77 napot élt, és megöregedett.”).
  - Az `AntDeparted` esemény új mezője: `favourite`.

### Mentés (20-as séma)

- **Új mezők:** az ants és a departed listák elemeinek `favourite` mezője, és a `chronicle.watch` `queenMark` és `queenWeak` mezője.
- **Migráció:** a `V19_TO_V20` mindenkit jelöletlennek vesz, és a figyelő újra találkozik a királynővel.
- **Golden save:** új `v20.hvsave`, benne egy élő és egy elpusztult kedvenccel.

### A felületen

- **Port:**
  - `Queen` lekérdezés: az élő királynő, vagy elpusztulása után az emléke.
  - `Favourites` lekérdezés: az élő kedvencek; ugyanazt az objektumot adja vissza, amíg nem változik.
  - Az `AntDetail` megmondja, hogy a hangya kedvenc-e.
- **Királynő lap** (`QueenPresenter`, `QueenTab`):
  - Név, kor (napban, egy év fölött évben és napban), a kolónia napja.
  - Állapot szavakkal: jó erőben, elfáradt, legyengült.
  - Petézés: hány pete naponta, és a kor szerinti szakasz (fiatal, ereje teljében, öregszik, idős), a fiatalkori petézés százalékával.
  - Élettörténet a krónikából: a királynő sorai, a létszámcsúcsok és a fiókák bélyegei.
  - Elpusztult királynőnél a búcsúmondat.
- **Csillag:** a hangyakártyán a név mellett. Öt kedvencnél letiltva, magyarázó szöveggel. Egy emlékkártyán csak jelzi, hogy kedvenc volt.
- **Kedvencek listája** (`FavouritesList`): a kolónia kártyáján, a hírek fölött. Egy név kattintásra kijelöli és követi a hangyát; üresen nem látszik.
- **Szövegek:** `src/ui/i18n/huQueen.ts`, a krónika új sorai a `huChronicle.ts`-ben.

## Eltérés

- **A látható öregedés** eltér az ADR-0040 „forrásolt görbe” szabályától. Ez a tulajdonos döntése: gyerek- és normál módban a játékosnak látnia kell, hogy a királynő öregszik. A görbe határait én választottam (fél év után kb. 75%, egy év után 50%, és ott megáll); játék közben hangolhatók.
- **A kedvencek eseményei** nem a távolléti összefoglaló számlálóiból jönnek, ahogy a lépés leírása írta, hanem ugyanabból az eseményből (`AntDeparted`), élőben és távollétben egyformán (ADR-0043).

## Következmények

- A királynő oldala és a krónika együtt adja a kolónia „történetét”. A grafikonok (M2-07e) a napi adatsorból jönnek.
- Valósághű módban a királynő öregségtől kb. egy valós év után pusztulhat el; ezt a nehézség leírása már eddig is mondta.
- Ha egy új szabály a kedvencekre is hatna (például a vadászatnál), az ellentmondana ennek az ADR-nek; a jelölés a játékosé, nem a hangyáé.
