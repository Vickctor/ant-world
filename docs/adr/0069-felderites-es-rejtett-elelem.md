# ADR-0069: Felderítés és rejtett élelem

- **Állapot:** Elfogadva (MS-04)
- **Dátum:** 2026-12-16

## Kontextus

A játékos eddig mindent látott a kertben, ezért a felderítők száma nem volt valódi döntés: a munka nélküli gyűjtők és fejők is az egész kertet bejárták. Az [ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md) szerint az élelem és a zsákmány csak felderítve látszik.

A tulajdonos döntései (2026-12-16):

- az élelmet a **gyűjtők is** megtalálják, **de csak a fészek közelében**; a messzebbit csak felderítő;
- a játékos akkor látja meg, **amint egy felderítő meglátja**; a többi hangya csak a hírrel indul el;
- az élő rovar **rejtve van, amíg egy kint járó hangya meg nem látja**, és utána egy ideig még látszik; a pók figyelmeztetése marad;
- az ismeretlen terepet **halvány, visszatérő fátyol** jelöli, a terep átlátszik rajta.

## Döntés

- **Keresgélés:** új feladat (`TASK_SEARCH`). A munka nélküli gyűjtő és fejő a bejárattól 100 mm-en belül jár, és csak az ott lévő élelmet és levéltetvet veszi észre. Nem számít felderítőnek: a felderítők számát csak a játékos beosztása adja.
- **Amit a kolónia látott** (`GardenSight`): a kert 20 mm-es négyzetei azzal, mikor járt ott utoljára hangya; a látott élelem; a látott rovarok és az utolsó látás ideje. A `SightSystem` másodpercenként frissíti.
- **Élelem:** látszik, ha egy kereső hangya feléje fordult, ha van rá kiírt munka, vagy ha osztag megy érte. A küldetés jutalma azonnal látszik, de a hangyáknak azt is meg kell találniuk.
- **Levéltetvek:** a telep akkor látszik, amikor a kolónia már tud róla, vagyis a hír hazaért.
- **Rovar:** bármelyik kint járó hangya 60 mm-ről észreveszi, és fél kerti óráig még látszik. Akire osztag vadászik, végig látszik; a pók mindig.
- **Fátyol:** egy négyzet két kerti óráig tiszta, aztán nyolc óráig fokozatosan halványul vissza. Az új kolónia a bejárata 100 mm-es körét ismeri.
- **A szabályok nem olvassák a látást.** A hangyák tudása továbbra is a munkák listája; a `GardenSight` csak azt mondja meg, mit mutat a játék. Ezért a látás időpontjai nincsenek benne az állapot-hashben.
- **Távolléti pár:** az `AwayDiscovery` 100 mm-en belül √(felderítők + keresgélők), azon túl √felderítők szerint talál. A négyzetek kora az átlagos bejárási időhöz tart (`kor = átlag + (kor − átlag) × e^(−dt ÷ átlag)`), így egy hosszú lépés ugyanazt adja, mint sok rövid. Élő rovart távollétben nem látnak meg: vadászni úgysem indul a kolónia magától.
- **Összefoglaló a távollétről:** a megtalált élelmet számolja, nem azt, ami felbukkant.
- **Mentés:** 36-os séma, `world.sight`. A régebbi mentés játékosa mindent látott, ezért betöltéskor az egész kert ismert, és onnan halványul.
- **Debug:** „Minden látszik” gomb (`DebugSeeGarden`); a panel élelemszáma a rejtettet is számolja.

**Saját döntéseim**, amikről a tulajdonost nem kérdeztük: a 60 mm-es észlelés és a fél óra a rovaroknál, a fátyol két és nyolc órája, a levéltetvek elrejtése, és hogy a küldetés jutalma azonnal látszik.

**Egyszerűsítés:** hogy a munka nélküli gyűjtő pontosan 10 cm-en belül marad, játékszabály, nem mért viselkedés. Forrást nem kerestünk hozzá.

## Mérés

`pnpm balance`, normál mód, három seed, tétlen játékossal: a 7. napon 138 / 148 / 151 hangya, az MS-22a után 138 / 148 / 153 volt. A növekedés tehát nem lassult.

`pnpm calibrate`: a távollétben behordott élelem az élőhöz képest átlagosan 1,04-szeres, minden eset a ±25%-os sávban van. A `haul` hatásfokán nem változtattunk.

Az induló, 12 dolgozós kolóniának egy felderítője van. A levéltetvek 100 mm-nél messzebb élnek, ezért a 7-es seeden fél óra alatt három helyett két fejőforduló fért bele.

## Következmények

- Felderítő nélkül a kolónia a fészek 10 cm-es környezetéből él, és a levéltetveket sem találja meg.
- A nagyobb kertben (MS-19, MS-20) ugyanez a rács és szabály használható; más méretű kertnél a bejárt terep elölről indul.
