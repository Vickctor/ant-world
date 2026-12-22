# ADR-0082: Akciók lap és eseményoszlop

- **Állapot:** Felülírva: [ADR-0105](0105-felso-sav-es-kolonia-konzol.md)
- **Dátum:** 2026-12-17

## Kontextus

Az MS-lépések óta a jobb alsó sarokba gyűlt minden akció: Mindenki haza, Bejárat lezárása, Fiókák mentése, Új őrhely, Új út, Új osztag. Alattuk sorakoztak az élő kártyák (pók, bejárat, osztagok, őrhelyek, utak, hírek). A sarok zsúfolt lett, és takarta a kertet.

A tulajdonos döntései (2026-12-17):

- A gombok egy új, **„Akciók” alsó lapra** kerülnek, amely ugyanúgy elrejthető, mint a Munkamegosztás, a Fejlesztések és a Terepnapló ([ADR-0047](0047-alulrol-felnyilo-lapok.md)).
- **Három témacsoport:**
  - **Veszély:** Mindenki haza, Bejárat lezárása, Fiókák mentése, és az önműködő zárás kapcsolója;
  - **Őrség és utak:** Új őrhely, Új út;
  - **Osztagok:** Új osztag.
- **Eseményoszlop:** az élő kártyák a jobb felső sarokba kerülnek, kicsiben, eseményként.
  - Mindegyik egysoros csík, amely kattintásra kinyílik a teljes kártyára, a gombjaival együtt.
  - Ha ott nyitva van egy hangya, egy kamra, egy növény vagy egy rovar lapja, a csíkok alatta folytatódnak, egy oszlopban.
- **Kijelölés:** ha egy gombbal kijelölésbe kezdesz (őrhely, út, osztag), a lap becsukódik, hogy szabad legyen a kert.
- **Jelzés:** veszélynél piros pötty kerül a lap fülére; a lap magától nem nyílik ki.
- **A nézetváltó** („Le a fészekbe”) egyedül marad a jobb alsó sarokban.

## Döntés

- **`ActionsSheet`** (`ui/screens/actions`): `BottomSheet` a három csoporttal, gombonként egy sor.
  - A gomb csak a nevét mutatja; hogy mit csinál, és mi a billentyűje, az a súgójában van.
  - A billentyűket (H, L, M, O, U, G, Esc) a `useActionModels` köti be. Ez a lap fülével együtt mindig fut, ezért a billentyűk csukott lapnál is működnek.
  - **A pötty** akkor jelenik meg, ha pók van a kertben (és nem menekül), vagy ha esővíz folyik a fészekbe.
- **`EventColumn`:** a jobb felső oszlop.
  - Felül a kiválasztott dolog lapja (hangya, kamra, növény, rovar), ezek itt nem abszolút pozícióval állnak.
  - Alatta az `AlarmSection`, az `EntranceSection`, a `PostSection`, a `TrailSection` és a `SquadEvents` eseményei.
  - Ha sok van, az oszlop görgethető.
- **`EventStrip`:** egy sor, összefoglalóval.
  - A kártyát a színe jelzi a bal szélén: az osztag, az őrhely és az út színe a kertbeli zászlójáé, a riasztásé piros.
  - Kattintásra kinyílik a részletes tartalomra; ha nincs részlet, a sor teljes szövege jelenik meg.
- **Kártyák, amelyek most kértek döntést,** egészben látszanak, nem csíkként: a kijelölés („Kattints a kertben…”, Mégse) és az új osztag terve a csúszkával.
- **A kinyitott osztag** két gombot kap: „Irányítom” vagy „Elengedem”, és „Feloszlatás”. Eddig maga a kártya volt a kijelölő gomb.
- Az e2e tesztek a `support/actions.ts` két segédjével nyitják a lapot (`openActions`) és egy eseményt (`openEvent`).

## Következmények

- A jobb alsó sarokban csak a nézetváltó maradt. A kert nagyobb része látszik.
- Egy osztag irányításához egy kattintással több kell: kinyitni, aztán „Irányítom”. A kertben a zászlójára kattintva továbbra is egy kattintás.
- Az alsó sávban négy fül áll; keskeny ablakban szorosabb lehet.
- A `SquadPanel` megszűnt; a helyén a `SquadEvents` és az `ActionsSheet` áll.
