# ADR-0038: Az „Amíg távol voltál” összefoglaló a mentésben, a kihalt kolóniának lezáró oldal

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-15

## Kontextus

Az M2-05 óta a hosszú távollét eseményei nem a felület buszára mennek, hanem egy naplóba ([ADR-0037](0037-tavollet-visszajatszas-es-atereszto-munka.md)). A napló addig csak fajtánként számolta őket a debug panelnek. A játékos visszatérve semmit nem tudott meg arról, mi történt.

A tulajdonos döntései (2026-12-15):

- csak az összefoglaló készül, napló nem;
- néhány mondat, alatta számok;
- 15 percnél hosszabb távollét vagy fontos esemény után jelenik meg, induláskor és sokáig rejtett fülre visszatérve;
- csak a legutóbbi nézhető vissza a beállításokból, a következő távollétig, és a mentésben marad;
- tartalom:
  - időjárás, talált élelem, kikeltek, elpusztultak, átpihent idő;
  - a készletek és a fiókák előtte és most;
  - levéltetvek és mézharmat;
  - takarítás és kihordott tetemek;
  - az ismerős hangyák nevei nem kerülnek bele;
- a kihalt kolónia lezáró oldalt kap: név, megélt napok, a legtöbb dolgozó, a kikeltek száma, az ismert hangyák, „Új kolónia” és „Mentések” gombbal.

## Döntés

Az összefoglaló **a modell adata**, kódokkal és számokkal (`AbsenceRecord`). A mondatokat a felület írja. A mentés része (15-ös séma), így újratöltés után sem vész el, és egy olvasatlan összefoglaló a következő induláskor is megnyílik.

**Ki írja:** az `application/catchup/AbsenceJournal` (az `AwayTally` helyett). A távollét elején a porton át rögzíti a kolónia állapotát: dolgozók, peték, lárvák, bábok, a három készlet mérője, az ismert levéltetvek, a fészek hulladéka és tetemei, a királynő ereje. Lemásolja a munka számlálóját (`WorkTally`, nincs mentve), és az időjárás óráinak számát (`Weather.hoursSeen`, nincs mentve).

Közben gyűjti az eseményeket:

- a megjelent falatok (`FoodAppeared`);
- a falatok, amelyekből vittek (`FoodFound` és `FoodEaten`, egyedi azonosítóval);
- a felfedezett levéltetvek, a kikeltek;
- az elhullottak okonként, az ismerősök azonosítói;
- a kihalás.

A végén ugyanezekből a különbséget veszi. A királynő akkor „gyengült”, ha az ereje legalább 0,1-gyel csökkent (`content/balance/journal.ts`), és akkor „pusztult el”, ha előtte volt, utána nincs.

**Mikor marad meg:**

- 2 percig nincs összefoglaló: a visszajátszás eseményei élőben jönnek (ADR-0037);
- 2 perc fölött az összefoglaló akkor kerül a modellbe (`Simulation.recordAbsence`), ha a távollét legalább 15 perc, vagy ha fontos dolog történt: ismerős hangya halt meg vagy ment el, a királynő gyengült vagy elpusztult, a kolónia kihalt;
- a rövidebb, csendes távollét (például egy újratöltés) a korábbi összefoglalót érintetlenül hagyja; csak egy új, megjelenítendő összefoglaló lép a helyére.

**A modellben:** a `domain/journal/Chronicle` tartja (`SimState.chronicle`, a hash része). Az olvasottságot a `SeeAbsence` parancs jelzi; a lekérdezés `{ type: 'Absence' }`.

**A felületen:**

- Az `AwaySummaryPresenter` akkor nyitja meg a lapot, ha van olvasatlan összefoglaló, és a pótlás véget ért (indulás, visszatérő fül, debug ugrás).
- Bezáráskor egyszer elküldi a `SeeAbsence`-t. Utána a `DeparturesPresenter.recall` hozza a távollétben elhunyt ismerősök csendes sorait, ugyanúgy, mint élőben (M2-03). Ez a tulajdonos kérése volt: az ismerősök neve ne az összefoglalóba kerüljön.
- A beállításokban az „Amíg távol voltál – Újra elolvasom” sor a legutóbbit nyitja meg; ez már nem küld parancsot, és nem ismétli a sorokat.

**Lezáró oldal:**

- A kolónia rekordja (`ColonyRecord`: a legtöbb dolgozó egyszerre, a játékban kikeltek száma) a mentés része, a `Colony`-ban él, a `Hatchery` és a kolónia létrejötte frissíti.
- A `ColonyLife` lekérdezés adja a nevet, a biológiai napot, a rekordot és az emlékezett hangyákat.
- A `ColonyClosingPresenter` akkor mutatja, amikor nem maradt hangya. Ha a kihalás távollétben történt, előbb az összefoglaló jön, aztán a lezáró oldal.
- A lap bezárható, hogy a kert látsszon. Az új kolónia útja ekkor a hírsávban marad (M2-03).

**Mentés:**

- 15-ös séma: `chronicle.lastAbsence` és `world.colony.record`.
- A 14 → 15 migráció összefoglaló nélkül indul. A rekord a meglévő dolgozók számával indul, kikelt hangya nélkül.
- Új arany mentés: valódi, 8 órás távollét után, olvasatlan összefoglalóval, egy elhunyt ismerőssel és kikelt hangyákkal.

## Következmények

- A visszatérés első képe egy naplólap. A debug panel előreugrása és a napváltást léptető e2e-tesztek ezt a lapot is bezárják.
- Az összefoglaló a mentésbe kerül, ezért a mezői a sémához kötöttek: új mezőhöz migráció kell.
- A számláló (`WorkTally`) és az időjárás órái nincsenek mentve: csak különbségük számít, egy távolléten belül.
- Az időjárás órái a pihent részben is számolnak, de legfeljebb az időjárás 432 órás (18 napos) visszamenőleges sávjáig. Ennél hosszabb távollétnél az összefoglaló csak az utolsó 18 nap időjárását mondja.
- Ha egy olvasatlan összefoglalót egy újabb, megjelenítendő vált fel, a régi ismerőseinek csendes sora elmarad. Az emlékkártyájuk és a lezáró oldal megőrzi őket. Ritka eset: a lapot olvasatlanul kell hagyni, és újra távol lenni.
- Az M2-07 terepnaplója ugyanebbe a `Chronicle`-be kerülhet; a bélyegzők és a megfigyelések mellé az összefoglaló a legutóbbi oldal.

## Elvetett lehetőségek

- **Az összefoglaló csak a felület állapota, mentés nélkül:** újratöltés után elveszne, és a „csak a legutóbbi, a következő távollétig” szabály nem teljesülne.
- **Teljes napló minden távollétről:** a tulajdonos csak az összefoglalót kérte. A régi távollétek a napi másolatokban amúgy is visszanézhetők.
- **Kész szöveg a modellben:** ellentmond az i18n szabálynak (a modell kódokat és paramétereket ad).
- **Az ismerős hangyák nevei az összefoglalóban:** a tulajdonos nem választotta. A csendes sorok a lap bezárása után jönnek.
- **A királynő gyengülése külön eseményként:** nincs ilyen esemény. Az erő előtte–utána különbsége elég, és élőben sem kell új esemény hozzá.
