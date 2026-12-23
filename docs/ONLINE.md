# Hangyavilág – online szomszédok

2026-12-23 · Viktor · terv, a megvalósítás az MVP (M11) után indul ([ADR-0123](adr/0123-online-szomszedok.md))

Ismerősök meghívóval összekapcsolják a kolóniájukat: felderítik egymást, cserélnek, segítenek, és a két erdő közti határvidékért vetélkednek. Mindenki a saját kolóniájával játszik, és a játék hálózat nélkül is teljes marad. Az irányt a tulajdonos 44 kérdésben döntötte el.

## Döntések

| Téma | Döntés |
| --- | --- |
| Alap | Kb. 5 meghívott szomszéd, mindegyikkel külön határvidék; mindenki a mostani kolóniájával játszik, és azt csinálja, amihez kedve van |
| Idő | Eltolva megy. Élő extrák: jelenlét, azonnali hírek, közös határnézet. A határ valós időben jár, otthon marad a gyorsítás |
| Meghívó | Egyszer használható link és rövid kód, 7 napig él. Fiók nincs: becenév, a böngészőben őrzött kulcs, helyreállító kód |
| Ismeretlen adatok | A személyt ismered, a kolóniáját nem: a nevet, a gazdát, a becsült létszámot, a határőrség erejét és a szükségletet felderítő hozza meg. Idegen kolóniák nincsenek |
| Látogatás | Csak a felszín és a bejárat, felülről |
| Csere | Kérést teszel ki (mit kérsz, mit adsz érte); a másik teljesíti vagy nem. Ellenérték nélkül ajándékkérés. A szállítás időbe telik; csak a természet (eső, pók) lassíthatja vagy ritkíthatja |
| Segítség | Kölcsön hangyák bármilyen osztagfeladatra; a szomszéd vezeti őket vendégosztagként, a túlélők maguktól hazatérnek |
| Közös célok | Óriási zsákmány, közös gyűjtés, közös építmény, közös védelem egy vad kolónia ellen |
| Határvita | 5 folt szomszédonként (2 + 2 + egy értékes középső). A folt élelmet, ritka anyagot és dicsőséget ad; vitatott tetűtelep csak a határon van |
| Támadás | Engedély nem kell hozzá. Szomszédonként napi egy; vesztes csata után a védőt egy napig senki nem támadhatja. Az otthoni készlet, a fészek és a királynő sosincs veszélyben |
| Veszteség | Aki a határon áll, elveszhet; külön plafon és méretkiegyenlítés nincs |
| Csata | Erő (létszám, katona = 2, fejlesztések) és látható esélyű szerencse; mindkét fél ugyanazt a 3D visszajátszást kapja, rövid jelentéssel |
| Védelem távollétben | Határőrség, katonák, új védelmi fejlesztések. A közeledő sereg belépéskor látszik |
| Gyerekmód | Nem támadható, és nem támad; a békés részekben részt vesz |
| Menetidő | 2–4 óra, fajtánként más |
| Üzenet | Csak kész mondatok és pecsétek |
| Bontás, szünet | A bontás egy nap múlva lép életbe, a futó támadás még lezajlik. 7 nap távollét után a határ elalszik, és belépéskor ébred |
| Mentés-visszaállítás | Az online események érvényben maradnak |
| Baráti verseny | Heti kihívás harc nélkül |
| Üzemeltetés | Cloudflare Workers, csak ingyenes keret; ha betelik, aznapra csak az online rész szünetel |
| Értesítés | Külön, későbbi lépés, a PWA-ra (M11-02) építve |

**Kezdőértékek (becslések, a lépésekben hangoljuk):** felderítő 2 óra, csere és segítség 3 óra, támadás 4 óra; saját őrség átcsoportosítása 1 óra; eső +1 óra; a pók a szállítmány legfeljebb 10%-át viszi el.

## Felépítés

**Alapelv: a kolónia a böngészőben marad, a szerver csak a határról dönt.** Hálózat nélkül a játék ugyanúgy működik, legfeljebb a határ áll.

### Szerver: új `server/` mappa ugyanebben a repóban

- Egy Worker és **egy** Durable Object, SQLite-tal. Egy baráti körhöz elég, és minden művelet egy tranzakció marad. Ha kinövi, határonként bontható.
- Táblák: játékos (kulcs hash-e, becenév), kolónia, meghívó, kapcsolat, folt, út, kérés, csata, és játékosonként sorszámozott **eseménynapló**.
- Az utak és csaták lejártát a Durable Object ébresztője kezeli; az élő hírek WebSocketen mennek.
- A csata és a határ szabályai **`src/domain/online`** alatt, tiszta és seedelt kódként készülnek. Ugyanazt importálja a szerver, a teszt és a játék.
- A szerver a csata lefutását tömör eseménylistaként tárolja, a böngésző azt játssza vissza. Így régi csata új játékverzióval is ugyanúgy néz ki.

### Játék

- **Egyetlen út a kolóniába:** minden online hatás (elment 20 hangya, jött 30 mg cukor, elesett 3 őr) a szerver naplójából érkezik, és egy új `ApplyOnlineEvent` parancs alkalmazza a tick határán.
- A mentés őrzi az utolsó alkalmazott sorszámot. Duplázás így nincs, és **régi mentés visszaállításakor a napló hiányzó része magától újra lefut**. Ha a régi mentésben nincs elég készlet, a levonás nulláig megy.
- Kérés és válasz között a felajánlott hangyák és készletek helyben foglaltak.
- A távol lévő hangya a `Population` tagja marad „úton” jelzéssel: nem dolgozik, nem eszik és nem öregszik. A vendég nem számít bele a létszámba.
- Sorrend belépéskor: távollét lejátszása (`CatchUpRun`), utána a napló eseményei, végül az „Amíg távol voltál” oldal „Szomszédok” szakasza.
- Új kolónia indításakor a kapcsolatok maradnak, a régi kolónia foltjai semlegesek lesznek.
- **Portok:** `src/application/ports/NeighbourPort.ts`, megvalósítása `src/infrastructure/online/`. Az összeszerelés az `src/app/assembleOnline.ts`, a `GameContainer`-ből hívva.
- **Felület:** új „Szomszédok” lap a konzolon, határnézet az 5 folttal, csatajelenet. Minden szöveg a `src/ui/i18n` alatt.

### Amit újrahasználunk

| Mihez | Meglévő kód |
| --- | --- |
| Hangyák kiválasztása | `src/domain/squad/SquadRecruits.ts` (`pickSquad`: katonák és őrök elöl) |
| Erő | `Ant.strength`, `src/content/balance/soldiers.ts` |
| Véletlen | `src/domain/core/SeededRng.ts`, `hash.ts` |
| Csataszabály mintája | `src/domain/hunt/Struggle.ts` (lépésméret-független veszteség) |
| Készletek | `src/domain/colony/Stores.ts`, `Treasury.ts` |
| Módonkénti szabály | `src/domain/difficulty/DifficultyPolicy.ts` (új `borderFights` mező) |
| Mentés | `src/infrastructure/persistence/migrations`, `tests/golden-saves` |

### Biztonság és adatvédelem

- Csak becenevet tárolunk; e-mail, szabad szöveg és IP-cím nem kerül az adatbázisba. „Adataim törlése” gomb van.
- A kulcsnak csak a hash-e van a szerveren. A meghívó hosszú véletlen kód, a rövid kód próbálkozása korlátozott.
- A szerver ésszerű határok közt fogad el számokat, a kérések gyakoriságát és méretét korlátozza, és csak a játék címéről enged hívást.
- A telepítőkulcs GitHub-titok, a publikus repóba nem kerül. A Cloudflare-fiókot és a kulcsot a tulajdonos hozza létre.
- A kliens és a szerver verziót egyeztet; régi kliens frissítést kér, nem ront el semmit.

## Lépések

Egy lépés egy PR, a `mo-<sorszám>-<rövid-név>` ágon. A sorrendet és a jelölőnégyzeteket a [MILESTONES.md](MILESTONES.md) vezeti.

**1. hullám – első kiadás: meghívó, felderítés, csere**

- **MO-01 Szerveralap:** `server/`, helyi futtatás, tesztek, CI-telepítés; az ingyenes keret pontos napi határainak ellenőrzése. *Kipróbálás: a játék jelzi, hogy él a kapcsolat.*
- **MO-02 Becenév, meghívó, kapcsolat:** helyreállító kód, bontás egynapos határidővel, adattörlés. *Két böngésző összekapcsolódik.*
- **MO-03 Eseménynapló és távol lévő hangyák:** sémaemelés, migráció, `ApplyOnlineEvent`, visszaállítás-teszt.
- **MO-04 Felderítés és látogatás:** adatok elévüléssel, a szomszéd felszíne felülről.
- **MO-05 Cserekérések és szállítás:** kérés, teljesítés, természeti hatás, kész üzenetek.
- **MO-06 Jelenlét és azonnali hírek.** → *kiadás néhány ismerősnek*

**2. hullám – határvidék**

- **MO-07 Foltok és határőrség:** élelem, ritka anyag, tetűtelep, elalvó határ; gyerekmódban békés határ.
- **MO-08 Támadás:** csataszabály, esély, előjel, napi korlát, védettség, jelentés.
- **MO-09 3D visszajátszás és közös határnézet.**
- **MO-10 Védelmi fejlesztések, bélyegzők és zászló.**

**3. hullám – együtt**

- **MO-11 Vendégosztag.**
- **MO-12 Közös gyűjtés, óriási zsákmány és heti verseny.**
- **MO-13 Közös építmény és közös védelem a vad kolónia ellen.**
- **MO-14 Böngészőértesítés és kiegyensúlyozás.**

## Kockázatok

- **A nagy kolónia elnyomhatja a kicsit,** mert nincs kiegyenlítés. A napi egy támadás, az egynapos védettség és az önként kiküldött létszám fékez. Az MO-08 szimulációval méri; ha egy tízszeres kolónia mindent visz, a tulajdonos újra dönt róla.
- **Átírt mentés:** a szerver nem látja a teljes kolóniát, ezért ügyes csalás lehetséges. Ismerősök között ezt elfogadtuk.
- **Két helyen futó kolónia:** egyszerre egy böngésző lehet aktív, a másik figyelmeztetést kap.
- **Az ingyenes keret** ma bőven elégnek látszik (5 GB tárhely, napi 100 ezer írt sor). A napi kérésszámot az MO-01 ellenőrzi.

## Ellenőrzés

- **Szabályok:** egységtesztek a `tests/domain/online` alatt. Ugyanaz a seed a Node-ban és a Workerben ugyanazt a csatát adja.
- **Napló:** ugyanaz az esemény kétszer nem hat; régi mentés visszaállítása után ugyanaz az állapot; megszakadt kapcsolat után nincs elveszett vagy duplázott hangya és készlet; minden régi golden mentés betöltődik.
- **Végponttól végpontig:** Playwright két külön böngészőprofillal és helyi szerverrel: meghívás → felderítés → csere → támadás → visszajátszás; külön teszt leállított szerverrel.
- **Kiadás:** hullámonként kipróbálás legalább egy valódi ismerőssel.
