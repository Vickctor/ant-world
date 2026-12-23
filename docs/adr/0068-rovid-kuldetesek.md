# ADR-0068: Rövid küldetések a terepnaplóban

- **Állapot:** Elfogadva (MS-22a)
- **Dátum:** 2026-12-16

## Kontextus

Az osztagok ([ADR-0064](0064-osztagok-a-szabad-hangyakbol.md)), a vadászat ([ADR-0066](0066-vadaszat-osztagokkal.md)) és a pók ([ADR-0067](0067-portyazo-pok-es-riado.md)) eszközöket ad, de semmi nem mondja meg, mire érdemes használni őket. A rövid küldetések az MS-22-ből kerültek előre ([ADR-0063](0063-gyulekezo-a-szabad-hangyakbol.md)).

A tulajdonos döntései (2026-12-16):

- egyszerre **három** cél: egy vadászat, egy osztagfeladat és egy védelem;
- a teljesített helyére **fél kerti óra múlva** jön új;
- a jutalom a fajtától függ: **élelem, amit el kell hordani**, vagy **fejlesztésre költhető pont**;
- **csak a terepnaplóban** látszik, a napló gombján pötty jelzi az újat;
- **lecserélhető, kerti óránként egyszer**, és nem jár le.

## Döntés

- **Tizenkét küldetés** (`content/missions/missionBook.ts`), a kolónia létszámához kötve: aki még kicsi, annál a hely üres marad. Egy fajtán belül nem jön kétszer egymás után ugyanaz, amíg van másik.

| Fajta | Célok | Jutalom |
| --- | --- | --- |
| Vadászat | hernyó, poloskalárva | magok |
| Vadászat | futóbogár, két rovar, egy rovar veszteség nélkül | kekszmorzsa |
| Osztag | 15 falat hazahordása, két osztag kint 10 percig, egy hely őrzése 20 percig | 1 pont |
| Védelem | katicalárva elzavarása, a tetvek őrzése 15 percig | 1 pont |
| Védelem | a pók üres kézzel megy el | magok |
| Védelem | a pók elűzése | almaszelet |

- **Számlálás:** a `MissionCounter` a modell eseményeit olvassa, ahogy a krónika rögzítője is. Az időhöz kötött célok kezdőidőpontot tartanak, nem számlálót, ezért egy hosszú és sok rövid lépés ugyanazt adja. Ha az állapot megszakad, az idő elölről indul.
- **Élelem:** a bejárattól 60–150 mm-re, szabad földre kerül, és ugyanúgy meg kell találni és haza kell hordani, mint bármi mást. Ha nincs hely, a küldetés nyitva marad, amíg nem lesz.
- **Pont:** egy pont az épülő fejlesztés negyedét adja, anyagot és munkát együtt. Csak a többletből készülőre költhető; ami földből épül, azt a hangyák fordulói építik. Ha már nincs ilyen fejlesztés, a pont helyett kekszmorzsa jár.
- **Távolléti pár:** a szabály ugyanaz. Vadászni a kolónia magától nem megy, és a pók üres kézzel távozása is csak akkor számít, ha a távozásakor szól a riadó, vagy osztag űzte el; a szerencséért nem jár jutalom. Ugyanakkor a kint hagyott őrség ideje telik, és az üres hely megtelik.
- **Felület:** „Küldetések” lap a terepnaplóban; a lapok fülén is pötty jelzi, hol az újdonság. A pontok a Fejlesztések lap tetején költhetők el.
- **Mentés:** 35-ös séma, `progress.missions`.

**Saját döntéseim**, amikről a tulajdonost nem kérdeztük: a tizenkét cél és a számaik, az élelem fajtája, egy pont értéke, és hogy a földből épülőkre nem költhető.

## Mérés

Az ADR-0063 mérésének megismétlése a szakasz végén: 100 dolgozó, normál mód, 20×, három seed. Az egy kerti óra 3 valós perc; mellé egy teljes nappalt (8–20 óra, 36 valós perc) is mértünk. Ez a kolónia első napja, ezért pók még nem járt; a következő naptól naponta egyszer jön.

| | Egy kerti óra | Egy nappal (36 valós perc) |
| --- | --- | --- |
| Rovar a kertben, amire vadászni lehet | 4 / 4 / 3 | 11 / 12 / 11 |
| Nyitott küldetés az elején | 3 / 3 / 3 | 3 / 3 / 3 |
| A játék magától kérdezett (jegyzet) | 0 / 0 / 0 | 0 / 0 / 0 |

Egy egyszerű, csak vadászó „játékossal” (minden rovarra legfeljebb 18 szabad hangya, egyszerre egy osztag, katicalárvára nem megy) ugyanez a nappal:

| Seed | Vadászat | Teljesített küldetés | Elveszett hangya (minden okból) |
| --- | --- | --- | --- |
| 1 | 10 | 5 | 3 |
| 2 | 12 | 4 | 4 |
| 3 | 11 | 7 | 5 |

Vagyis 20×-on kb. 3 percenként adódik egy vadászat, és kb. 7 percenként teljesül egy küldetés. A cél (5–10 percenként egy valódi döntés) annál teljesül, aki élni akar vele. Aki nem nyúl a játékhoz, azt a kolónia továbbra is ritkán szólítja meg: csak a pók és a jegyzetek. Hogy ezek a döntések érdekesek-e, azt mérés nem mondja meg, csak a kipróbálás.

`pnpm balance`, normál mód, három seed, tétlen játékossal: a 7. napon 138 / 148 / 153 hangya, pontosan annyi, mint a küldetések előtt ([ADR-0067](0067-portyazo-pok-es-riado.md)). Vadászó játékossal 153 / 155 / 163.

## Egyszerűsítések

- A küldetés és a pont a játéké: a valódi kolónia nem kap jutalmat. Amit kérnek (közös vadászat, a levéltetvek őrzése, visszahúzódás a ragadozó elől), azt a hivatkozott ADR-ek forrásai írják le.
- A jutalom élelme a semmiből kerül a kertbe.

## Következmények

- Az MS-22 hosszú sora ugyanerre a naplólapra és a `MissionCounter`-re építhet.
- Az `EventTap` közös kapu: több olvasó is sorba köthető az események útján.

## Mi számít (pontosítás, 2026-12-23)

- **Őrzés:** az osztag és a játékos kijelölte őrhely is számít; a bejárat őrsége nem. A tetveknél az őr riasztási távolsága a határ.
- **A pók üres kézzel megy el:** elég, ha a látogatás alatt bármikor szólt a riadó, zárva volt a bejárat, vagy erős őrhely állt.
- **Vadászat:** harconként egyszer számít, akárki vívta: osztag, őrség vagy a játékos hangyája (`InsectFought`).

## Elvetett lehetőségek

- **Külön panel a képernyőn:** a tulajdonos a naplót választotta, így a kert szabad marad.
- **Minden jutalom Többlet:** a pont és a hazahordandó élelem többféle döntést ad.
- **Lejáró célok:** sürgetnének, és a távollétet büntetnék.
