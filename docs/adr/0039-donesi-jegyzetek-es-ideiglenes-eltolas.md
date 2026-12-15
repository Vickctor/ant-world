# ADR-0039: Döntési jegyzetek: három alkalom, ideiglenes eltolás a modellben, a jegyzet a felületé

- **Állapot:** Elfogadva (M2-06b); az emelés a kinti hangyákon belül hat, a mozgósítás a tartalékot küldi ki: [ADR-0046](0046-a-kolonia-teljes-munkamegosztasa.md)
- **Dátum:** 2026-12-15

## Kontextus

Az [ADR-0034](0034-fejlesztesek-megfigyelesek-es-kerti-ev.md) 4. pontja szerint a napló egy alkalomnál csendes jegyzetet ad két-három lehetőséggel. A választás a meglévő eszközök ideiglenes eltolása, válasz nélkül pedig nem történik semmi. Az M2-06b lépés ezt valósítja meg. Nyitva maradt, mely alkalmak legyenek, mit tegyenek a lehetőségek, meddig tartson egy eltolás, és milyen gyakran kérdezzen a napló.

A tulajdonos döntései (2026-12-15):

- **Alkalmak:** közelgő eső, sok lárva és kevés fehérje, sok hulladék.
- **Nincs jegyzet az élelemről.** „A falatokat ne mondjuk meg usernek, fel kell derítenie az élelmet hangyákkal.” Az ADR-0034 almás példája ezzel elmarad.
- **A választás hatása:** a választott munka aránya legalább 70%-ra nő, a többi arányosan csökken. Ehhez jön a mozgósítás: a kint dolgozók felső korlátja a legmagasabb.
- **Eső:**
  - „Hordjanak be még gyorsan”: gyűjtés, mozgósítással, az eső kezdetéig;
  - „Jöjjenek haza már most”: mindenki bent marad az eső kezdetéig;
  - „Fejjenek még gyorsan”: levéltetű-gondozás, mozgósítással;
  - „Maradjon így”.
- **Fehérje:**
  - „Keressenek fehérjét többen”: gyűjtés, mozgósítással, amíg a fehérje vissza nem töltődik;
  - „A levéltetvek várjanak”: a fejés aránya a gyűjtéshez kerül, mozgósítás nélkül;
  - „Maradjon így”.
- **A jegyzet élete:** 2 valós percig vár a válaszra, utána elmegy.
- **Gyakoriság:** egy alkalom egyszer kérdez, újra csak akkor, ha közben véget ért. Két jegyzet között legalább 1 kerti óra telik el, és egyszerre egy jegyzet lehet.
- **Csúszkák:** ha a játékos kézzel mozgatja őket, az eltolás véget ér.
- **Időtartam:** legfeljebb 3 kerti óra. Nincs visszavonó gomb.
- **Helye:** kis kártya a csendes hírek helyén, a kolónia kártyája alatt.

## Döntés

Az eltolás **a modellé**, a jegyzet **a felületé**.

### Az eltolás a modellben

A `ChooseNote { option }` parancs a `TemporaryDirectives`-be írja a választást, a kezdetét és a legkésőbbi végét, kerti időben (`domain/notes`). Ez a mentés része (16-os séma, `directives.shift`). A hash-be csak akkor kerül, amíg eltolás fut, így eltolás nélkül az állapot-hash ugyanaz, mint az M2-06-ban.

A játékos saját aránya érintetlen marad. A munka egy lencsén át olvassa (`DirectiveLens`): amíg az eltolás tart, a lencse az eltolt arányt adja, utána újra a játékosét. Az élő munka (`NpcSystem`) és a távolléti munka (`ThroughputLabor`) ugyanazt a lencsét kapja, ezért egy eltolás mindkettőben ugyanúgy hat.

Az eltolás három dolgot tehet:

- **Emelés:** a választott munka legalább 70%-ot kap. A többi a maradékon osztozik, a saját arányában, egész százalékokra kerekítve (legnagyobb maradék), így az összeg 100 marad.
- **Szünet:** a fejés aránya a gyűjtéshez kerül („A levéltetvek várjanak”).
- **Mozgósítás vagy bent maradás:** mozgósításkor a kint dolgozók felső korlátja olyan, mintha a kolónia a legjobban szorulna (a `maxShare`). Az éjszakai arány megmarad. Bent maradáskor a hangyák úgy viselkednek, mint esőben.

Hogy melyik lehetőség mit tesz, adat (`content/balance/notes.ts`).

**Az eltolás vége szabály** (`ShiftSystem`, másodpercenként, a pótlás minden lépésében is):

- **Eső:** amikor elered (a `rainStart`, a lehetőség választásakor kiszámolva, a legkésőbbi vége is), vagy ha nem maradt dolgozó;
- **Fehérje:** amikor a mérője eléri az 50-et;
- **Hulladék:** amikor a tisztaság eléri a 75-öt;
- **Legkésőbb:** 3 kerti óra után.

A `SetWorkShares` parancs is véget vet neki: ez a csúszkák mozgatása.

A modell elutasítja a választást, ha az alkalom már elmúlt (`no-occasion`; késve érkező válasz), vagy ha ugyanez az eltolás fut már (`no-change`).

### A jegyzet a felületen

A `DecisionNotePresenter` (`application`) a port válaszaiból látja az alkalmakat:

- **időjárás:** az előrejelzés;
- **szükségletek:** a fehérje és a tisztaság mérője;
- **fiókák:** a lárvák száma;
- **kolónia:** a dolgozók száma.

Az alkalmak szintjei:

- **Eső:** a következő 2 órában esik, de most még nem.
- **Fehérje:** a mérő 35 alatt van (ahol a HUD is „kevés”-t mutat), és legalább max(5, 0,2 × dolgozó) lárva van. Akkor ér véget, ha a mérő eléri az 50-et.
- **Hulladék:** a tisztaság 35 alatt van, és akkor ér véget, ha eléri a 75-öt.

A két szint között az alkalom nem kérdez újra, így egy mérő a határ körül sem kérdez újra meg újra.

A jegyzet sorsa:

- 2 valós perc után (`TimeInfo.wallMs`) válasz nélkül elmegy;
- akkor is elmegy, ha az alkalma közben véget ért;
- a válasz egy `ChooseNote` parancs.

Mikor nem kérdez a napló:

- amíg eltolás fut;
- amíg pótlás fut, vagy nyitva van a távollét összefoglalója;
- ha a gép beállításaiban ki van kapcsolva (`DeviceSettings.notes`, alapból be).

A jegyzet nincs mentve, és nincs a hash-ben. Egy újratöltés után a napló újra kérdezhet. Távollétben nem keletkezik jegyzet, mert a pótlás alatt a felület nem kérdez.

### Amit javasoltam, és a tulajdonos nem döntötte el külön

- **Hulladék:** „Takarítsanak többen” (takarítás legalább 70%-on, mozgósítással), valamint „Maradjon így”.
- **Szintek:** a fenti küszöbök.
- **Kapcsoló:** a gép beállításaiban, nem a kolóniáéban, mert a jegyzet a felületé.
- **Módok:** jegyzet minden módban van, a gyerekmódban is.

## Következmények

- **Felület:** a kolónia paneljén, amíg eltolás fut, egy sor mondja meg, mit tesz, meddig tart legfeljebb, és hogy a csúszkák mozgatása véget vet neki. A csukott panel gombján egy pötty jelzi.
- **Csúszkák:** a csúszkák közben is a játékos arányát mutatják. Hogy mennyien végzik az egyes munkákat, az már az eltolt arányból adódik.
- **Előrejelzés:** az esős eltolás vége a választáskor rögzül, és a lánc determinisztikus, így élőben és távollétben ugyanakkor ér véget. A debug panel kényszerített időjárása az előrejelzést is átírja.
- **Mentés és távollét:** a mentésben futó eltolás a pótlásban tovább hat, és ott is véget ér. A távolléti munka ugyanazt az eltolt arányt és mozgósítást kapja.
- **Gyakoriság:** az alkalmak gyakoriságát és a szinteket az M2-09 kiegyensúlyozása hangolja.

## Elvetett lehetőségek

- **Jegyzet az élelemről** (ADR-0034 almás példája): a tulajdonos elvetette, mert az élelmet a hangyáknak kell felderíteniük.
- **A jegyzet a modellben (`DecisionNotes` rendszer):** a jegyzet csak a felületen látszik, és válasz nélkül nem változtat semmit. Ha a modellben élne, a nyitása és a lejárata is a mentés és a hash része lenne. Akkor viszont a „válasz nélkül ugyanaz a hash” csak külön kivétellel teljesülne. A modellnek így is ellenőriznie kell, hogy az alkalom még tart-e (`no-occasion`).
- **A játékos arányának átírása, és visszaállítás a végén:** a vége előtti kézi változtatás elveszne vagy összekeveredne. A lencse a játékos arányát érintetlenül hagyja.
- **Visszavonó gomb:** a tulajdonos nem kérte. A csúszkák mozgatása így is véget vet az eltolásnak.
- **A jelölések eltolása** (ADR-0034): egyik alkalomhoz sem kellett. A jelölésekről a játékos dönt.
