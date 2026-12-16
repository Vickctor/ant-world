# ADR-0030: Napszak a nap valódi járásából, harmat és déli pihenő, beállítások két helyen

- **Állapot:** Elfogadva (M1-12; a fény a kert óráját követi, ami gyorsításkor elszakad a gépétől: [ADR-0061](0061-sebesseg-szunet-es-a-kert-oraja.md))
- **Dátum:** 2026-12-14

## Kontextus

A PLAN rögzítette:

- a fények mindig a gép óráját követik;
- egy kapcsoló dönti el, hogy a hangyák viselkedése is kövesse-e a napszakot.

Az ARCHITECTURE már előírta a `Calendar` portot (a domain nem ismeri az időzónát) és a `DayCycle`-t. Az ASSETS a `LightingRig` hat kulcsállását, a `rest` klipet és a három minőségi fokozatot. Az M1-09 a harmatot és a déli pihenőt hagyta erre a lépésre.

A tulajdonos döntései:

- **Éjszaka:** a kint dolgozóknak kb. a fele megy ki, a többi bent pihen a `rest` klippel.
- **Szelet:** a szelet fénye is követi a napszakot, de csak halványan.
- **Harmat:** a fű csillog, és a kint járó hangyák isznak a fűszálakról; ez a vízjelzőt tölti.
- **Beállítások:** fogaskerék a HUD-on, naplóstílusú oldallal.
  - A minőségi fokozat a géphez tartozik.
  - A napszakkövetés a mentésbe kerül.

Ezekben kellett dönteni:

1. Honnan jön a napszak: a helyi óra órájából, vagy a nap valódi állásából?
2. Mi számít a modellben, és mi csak a nézetben?
3. Hogyan marad determinisztikus és lépésméret-független a harmat ivása?
4. Hol él a két beállítás, és mikor hat a minőségi fokozat?

## Döntés

- **A nap állása (`DayCycle`, `domain/time`):**
  - A helyi óra percéből a nyári időszámítás levonásával napidőt számol. A napmagasság és az azimut a kert szélességéből (47,5°, Budapest), az év napjából (Cooper-féle deklináció) és a napidőből jön.
  - Így decemberben 7:46-kor kel és 16:14-kor nyugszik a nap, júniusban 5:01-kor és 20:59-kor (nyári idővel).
  - A delet 12 órára (napidő) teszi: a hosszúsági eltérés és az időegyenlet nincs benne. Budapesten a valódi napkelte és napnyugta kb. 20 perccel korábbi; egy kerti játékban ez nem érzékelhető, és nem kell hozzá a gép földrajzi helye.
  - **Fázisok:** éjszaka, hajnal, nappal, alkony.
    - Az „éjszakaiság” 0 és 1 között van: 6° napmagasság felett 0, −6° alatt 1, közte lineáris.
    - Hajnal és alkony ±6° között, délelőtt, illetve délután.
  - A mentés csak a beállítást (`follow`) és a debug rögzítést (`overrideMin`) tartja. A többi a kert órájából számolható, ezért a hash-ben sincs benne.
  - A rögzítés és a kapcsoló azonnal hat: a ciklus a legutóbbi frissítés óráját, időszámítását és időjárását megtartja, és abból számol újra.
- **`Calendar` port:**
  - `minuteOfDay`, `daylightSavingMin`, `dayOfYear`.
  - A `BrowserCalendar` a gép időzónájából óránként egyszer kérdezi le az eltolást. A téli idő a január 1-jei és a július 1-jei eltolás kisebbike; a nyári időszámítás a kettő különbsége.
  - A domainben a `FixedOffsetCalendar` (tesztekhez és a mérőjelenethez) a polgári naptár egész számos képleteivel számol, `Date` nélkül.
- **`DaySystem`:** másodpercenként, közvetlenül az időjárás után fut, mert a munka, a szabályok és az élelem már a napszakot olvassák. Induláskor egyszer azonnal is lefut, így az első képkocka már a valódi napszakot mutatja.
- **Viselkedés (csak ha a kapcsoló be van kapcsolva):**
  - **Éjszaka:** a kiküldhetők aránya `1 − éjszakaiság × 0,5`: éjjel a fele, hajnalban és alkonyatkor átmenettel. Az elosztó ezt a „kint” kvóta szorzójaként használja.
  - **Pihenés:** ha az éjszakaiság legalább 0,5, vagy déli pihenő van, a fészekben kóborló dolgozó célba érve 1–3 percig szundít (`doze` lépés, `rest` klip, a kártyán „szundít”). A királynő a saját pihenőjét tartja.
  - **Déli pihenő:** szárazságban és kánikulában 11 és 16 óra között (napidő). Ilyenkor senki nem megy ki, a kint lévők hazamennek, mint esőben. A HUD időjárás-sorában „déli pihenő” bélyegző jelzi.
- **Harmat (a kapcsolótól független, mert a fű nedvessége nem viselkedés):**
  - Derült és borult időben napkelte előtt 90 perccel kezdődik. Napkelte után 60 percig teljes, 150 percre felszárad.
  - Teljes harmatban egy kint lévő hangya óránként 0,3 mg vizet iszik (mozgásidő szerint), legfeljebb a tele vízjelzőig. A ráta egy futáson belül állandó, ezért az eredmény nem függ a lépésmérettől.
  - A fű szála a csúcsa felé fényesebb és ezüstösebb lesz, és a csúcsok egy része csillog (önvilágító pont, a későbbi ragyogás-effekt is megfogja).
- **Fények (`gardenDaylight`, `view3d/scene/daylight.ts`):**
  - Hat kulcsállás napmagasság szerint: −12°, −4°, 2°, 12°, 35°, 60°. Köztük lineáris az átmenet. Minden állásban szerepel a nap színe és erőssége, az égbolt és a talaj színe, a köd és a háttér fényereje.
  - Az időjárás szorzója és árnyalata ugyanaz, mint az M1-09-ben.
  - **Éjszaka:** a hold fix irányból világít (50° magasan, 210° felől), napnyugta és −6° között átúszva. Kék fény, alsó határral (nap 0,3, égbolt 0,5), hogy éjjel is olvasható maradjon.
  - **Fény iránya:** sosem jön 10° alól, így az árnyék nem nyúlik végtelenre.
  - A `LightingRig` a fényerőt, a színeket és az irányt képkockánként simítja. Az árnyék csak akkor rajzolódik újra, ha az irány érezhetően változott.
  - **A szelet** a déli fényt kapja, éjjel legfeljebb 35%-kal halványabban és kissé kékebben.
- **Beállítások:**
  - **A kolóniáé:** a napszakkövetés a mentésben él (`world.day.follow`, 10-es séma), és parancs állítja (`SetFollowDay`).
  - **A gépé:** a minőségi fokozat a `SettingsStore` porton át a `localStorage`-ba kerül (`LocalSettingsStore`). A nézet induláskor olvassa, ezért egy váltás újratöltés után érvényes. A panel ezt ki is írja, és ad egy „Újratöltés most” gombot.
  - **Fokozatok** (`RENDER_QUALITY`):

    | Fokozat | Árnyék | Fű | Képpontarány | Élsimítás |
    | --- | --- | --- | --- | --- |
    | Alacsony | nincs | ritka | legfeljebb 1 | nincs |
    | Közepes (alap) | 1024, minden második képkockában | közepes | legfeljebb 2 | van |
    | Magas | 2048, minden képkockában | sűrű | legfeljebb 2 | van |

    A közepes az, amit a játék eddig is rajzolt.
- **Debug:**
  - A „Napszak” csoport mutatja az órát, a fázist, a harmatot és a kiküldhetők arányát.
  - Rögzíteni lehet hajnalra (napkelte), reggelre (napkelte + 150 perc), délre (napkelte és napnyugta között félúton), alkonyra (napnyugta) és éjfélre, vagy visszaengedni a valós időre (`DebugSetTimeOfDay`).

## Következmények

- A fények és a viselkedés ugyanabból a `DayCycle`-ből jönnek. Kikapcsolt követésnél a fény ugyanúgy változik, csak a hangyák nem figyelnek rá. Ezt egy forgatókönyvteszt őrzi: éjjel és nappal azonos az állapot-hash, ha a követés ki van kapcsolva.
- A forgatókönyvtesztek egy rögzített naptárral (júniusi 10:30) futnak, hogy ne függjenek attól, mikor futtatja őket a CI. A napszak saját forgatókönyvei külön állítják az órát.
- **10-es séma:** `world.day`. A 9 → 10 migráció `null`-t tesz bele, betöltéskor ebből új, követő napciklus lesz. Az arany mentés megvan.
- A hangyamodell `rest` klippel bővült (90 képkocka az ASSETS korábbi 60-as értéke helyett, mert a lassú légzés így nyugodtabb).
- Az évszak (M4) a deklinációt már most az év napjából kapja; a hőmérséklet és a hosszabb éjszakai pihenés télen a `SeasonModel`-lel jön.
- Az évszakos harmat (dér) és a hold fázisa később kerülhet a nézetbe; a modellnek egyik sem kell.

## Elvetett lehetőségek

- **Napszak az óra órájából, rögzített napkeltével:** egyszerűbb, de decemberben 6-kor sötét van, júniusban 21-kor még világos. A valódi napmagasság a szélességgel és az év napjával kevés számolás.
- **A helyi óra közvetlenül a napmagassághoz:** nyári időben a dél egy órával később van; napidő nélkül júliusban 14 órakor lenne a legmagasabban a nap.
- **A napszak a nézetben, a modell nélkül:** a viselkedésnek és a harmatnak a modellben kell lennie, hogy élőben és távollétben ugyanaz történjen.
- **A minőségi fokozat a mentésben:** egy erős asztali gépen mentett kolónia egy gyenge laptopon is magas fokozattal indulna. A fokozat a gépé.
- **A fokozat azonnali váltása:** a renderer, az árnyéktérkép és a fű pufferei induláskor épülnek; az újraépítés több hibalehetőséget hoz, mint amennyit egy újratöltés megspórol.
- **Harmat csak látványnak:** a tulajdonos kérte, hogy a hangyák igyanak is belőle. Kicsi, de valódi bevétel száraz időszak után.
