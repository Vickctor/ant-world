# ADR-0028: Hulladék a fészekben, takarítás harmadik csúszkával, szemétdomb a kertben

- **Állapot:** Elfogadva (M1-10)
- **Dátum:** 2026-12-13

## Kontextus

A [PLAN](../PLAN.md) ötödik jelzője a tisztaság: mennyi hulladék, ételmaradék és tetem van a fészekben. A fekete kertihangya a hulladékot a fészken kívülre, a bejárat közelében lévő szemétdombra hordja. A tervrajzban a szemétdomb helye már megvan (M1-01), a `waste` kellék is (M0-08), de eddig nem volt hulladék.

Ezekben kellett dönteni:

1. Honnan lesz hulladék, és mi romlik meg a fészekben?
2. Ki takarít, és hogyan szól bele a játékos?
3. Hogyan működik a takarítóút?
4. Mit mutat a tisztaságjelző, és mire hat?
5. Mit lát a játékos?

A tulajdonos döntései:

- Hulladék: „Maradék + romló fölösleg”. A szilárd falat ehetetlen része (héj, kitin, morzsa) hulladék lesz a fészekben. A tele jelzőn felüli fehérje megromlik és hulladék lesz; a cukor nem romlik.
- Takarítás: „Harmadik csúszka”. A munkamegosztás harmadik csúszkája a gyűjtés és a levéltetű-gondozás mellett, a három együtt 100%. A kint dolgozók végzik.

## Döntés

- **Hulladék (`Waste`, a kolónia része):**
  - Két szám: a fészekben lévő (`nestMg`) és a szemétdombra kihordott (`middenMg`), mg-ban. Nem darabok, hanem főkönyv, ahogy a készletek. A fészekben a raktárkamrában van.
  - A szemétdomb nem fogy. A mennyisége csak a látványhoz és a debug panelhez kell.
- **Honnan jön:**
  - **Falatmaradék:** egy szilárd falat (1 mg) tápanyagon felüli része. A falattal együtt utazik haza (`CARRY_WASTE`), és a fészekbe érve hulladék lesz (`WorldOps.depositWaste`). Egy rovarfalatban 0,2 mg fehérje és 0,8 mg hulladék van, egy kekszfalatban 0,73 mg élelem és 0,27 mg hulladék, egy magfalatban 0,9 mg hulladék. A folyadék (mézharmat, almalé, esővíz) nem hagy hulladékot.
  - **Romlás (`Spoilage` szabály, a `Hydration` után):** a készlet tele jelzőn felüli része (40 biológiai nap a mostani fogyasztás mellett) 2 biológiai nap felezési idővel megromlik. A romlott fehérje 1:1 arányban hulladék lesz. A cukor nem romlik (`WASTE_BALANCE.spoilage.spoils = ['protein']`). Zárt képlet, ezért lépésméret-független: egy lépésen belül a tele szint állandó, a fölösleg exponenciálisan csökken.
- **Takarítás (`cleanNest` munka):**
  - A tervező akkor írja ki, ha legalább 0,5 mg hulladék van a fészekben. Férőhelye `ceil(nestMg / 1 mg)`, legfeljebb 4. Nem írja ki, ha nincs szemétdomb, vagy ha a szemétdomb egy „ezt kerüljétek” jelölésbe esik.
  - Az út: be a raktárkamrába, felvesz 1 mg-ot (6 s), kimegy a szemétdombra (a sugarán belül egy járható cellára), lerakja (4 s), hazamegy. Ugyanaz az állapotgép, mint a gyűjtésé (`TASK_CLEAN`, `STEP_TO_WASTE`, `STEP_PICK_WASTE`, `STEP_TO_MIDDEN`, `STEP_DUMP`). Az utak átlagos ideje a `TripStats`-ban külön sor (`cleanNest`).
  - Esőben a kinti munka szünetel ([ADR-0027](0027-idojaras-nedvesseg-es-viz.md)): a takarító hazaviszi, amit cipel, és a hulladék visszakerül a fészekbe.
  - Pontszám: a szükséglet a piszkosság (1 − tisztaság/100), az affinitás a korral nő (`workAffinity.clean`: 30 nap közepe, 8 nap szélesség, becslés). A szemétdombra az idősebb, kint dolgozó hangyák járnak.
- **Harmadik csúszka:**
  - A `WORK_KINDS` harmadik eleme a `clean`. Új játékban 40/40/20 (`DIRECTIVES_BALANCE.defaultShares`): a takarításhoz kevés kéz kell.
  - A csúszkák egész százalékonként lépnek (eddig 5%-onként), mert három munkánál az arányos igazítás nem 5 többszöröseit adja. A Page Up és a Page Down 10-et lép.
  - A 8-as mentés átalakítása: a takarítás 20%, a régi gyűjtés és gondozás a maradék 80%-on osztozik a régi arányuk szerint (`forage' = floor(forage · 80 / (forage + tend))`, `tend' = 80 − forage'`). Ha mindkettő 0 volt, 80/0/20.
- **Kvóták a felderítő nélkül:**
  - A kvóták mostantól a kint dolgozók létszáma mínusz egy felett oszlanak el (`LaborAllocator.#quotas`), mert az első felderítő mindig kimegy, és nem végez munkát ([ADR-0026](0026-munkamegosztas-es-jelolesek.md)).
  - Ha a felderítőt is beszámolnánk, a kvóták több helyet osztanának ki, mint ahány hangya kimehet. Ilyenkor a később kiírt munka (a takarítás) örökre várna a már dolgozók mögött.
  - A fel nem használt kvóta továbbra is a fészekben marad (ADR-0026): ha nincs hulladék, a takarítás helye üres, és a hangya felderít.
- **Tisztaságjelző:**
  - `NeedsEvaluator.cleanlinessOf`: 100 tiszta fészeknél, 0, ha hangyánként 0,4 mg hulladék van a fészekben (`WASTE_BALANCE.dirtyMgPerAnt`, becslés: nagyjából egy légy maradéka két-három dolgozónként). A figyelmeztetési szintek ugyanazok, mint a többi jelzőnél.
  - Ötödik jelző a HUD-on, seprűikonnal. A súgó a fészekben lévő hulladékot mutatja.
  - Egyelőre nincs más hatása, csak a takarítás pontszámára. A betegség és a penész majd erre épül (M4-04, M5-01).
- **Látvány (`MiddenView`):**
  - A szemétdombon 0,25 mg-onként egy `waste` kellék, legfeljebb 120. Aranymetszéses spirálon, a középtől kifelé, mindegyik a maga irányába fordítva, kicsit eltérő méretben.
  - A kupac a telítettséggel magasodik (legfeljebb 2,4 mm). Egy hálóba sütve, csak akkor épül újra, ha a darabszám változik. Betöltés után ugyanúgy néz ki.
  - A cipelt hulladék színe a hangya rágójában `#4a3b2c`.
- **Port és debug:**
  - Új kérdés: `Waste` (`nestMg`, `middenMg`, verzió). A `Labor` kérdésben ott a `cleaners`.
  - A `DebugAddWaste` parancs hulladékot tesz a fészekbe. A debug panelen hulladék, takarítóutak és egy „+2 mg” gomb van.
- **Mentés (9-es séma):**
  - Új mezők: `colony.waste`, a `trips.cleanNest` és a cipelt teher `wasteMg` mezője. A `kind` lehet `waste`.
  - 8 → 9 migráció: üres hulladék, üres takarítóút-átlag, a csúszkák a fenti szabállyal.
  - Arany mentés (`v9.hvsave`): egy takarító épp a szemétdomb felé tart.

## Következmények

- A gyűjtés mostantól hulladékot hoz. A rovar és a mag sokat, a keksz keveset. Egy fehérjedús időszak után a takarítóknak dolguk lesz.
- Az alapbeállítás (20% takarítás) kis kolóniánál egy hangyát jelent a négy-öt kint dolgozóból. Ő akkor is a takarításé, amikor éppen sok az élelem. A tulajdonos kérése szerint a játékos azt kapja, amit beállított. Egy kicsi kolónia 0%-os takarítással gyorsabban gyűjt, de a fészke piszkos marad.
- A `ThroughputLabor` (M2-05) ugyanazokat a kvótákat és utakat használja, így a takarítás távollétben is folyik.
- A fészekben lévő hulladék még nem látszik a szeletben. Ha a szelet kamráiban tárgyak jelennek meg (fiókák, M2-01), a hulladék is kaphat ott darabokat.
- Ha a tisztaságjelzőnek hatása lesz (betegség, penész), a 0,4 mg/hangya küszöböt és a romlás felezési idejét újra kell hangolni.

## Elvetett lehetőségek

- **A hulladék egyedi tárgyakként (`ItemRegistry`):** darabonként követhető, a szeletben is kirajzolható, de minden falat egy új tárgy lenne. A főkönyvi mennyiség elég, amíg a hulladékot nem kell kamránként mutatni.
- **A takarítás bent dolgozó munkaként, csúszka nélkül:** a tulajdonos a harmadik csúszkát választotta. Így a játékos dönt, és a kint dolgozók viszik ki, ahogy a valóságban a szemétdombra járó idősebb dolgozók.
- **A cukor is romlik:** a tulajdonos döntése szerint nem. A cukrot a hangyák a begyükben és a raktárban tartósan eltárolják.
- **Az egész készlet romlik, nem csak a fölösleg:** a normál tartalék is fogyna, és a kolónia büntetést kapna a takarékosságért.
- **A fel nem használt kvóta átadása a nyitott munkáknak:** a fejlesztés közben kipróbáltuk. A hordók így elvitték a takarítás helyét, amikor nem volt hulladék, de ez ellentmond az ADR-0026-nak (a játékos azt kapja, amit kért). A hiba valódi oka a felderítő beszámítása volt.
- **Saját, egyszerű rögök a szemétdombon a kellék helyett:** az első változat így készült, de a Blenderből jövő `waste` kellék (rög maghéjjal) olvashatóbb, és egy helyen változtatható.
