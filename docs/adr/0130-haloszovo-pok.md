# ADR-0130: Hálószövő pók a hangyák útján

- **Állapot:** Javaslat (a tulajdonos átvételére vár)
- **Dátum:** 2026-12-23

## Kontextus

Az M7-06 egy helyhez kötött veszélyt kér: a pók hálója elzár egy útvonalat, amit kerülni kell, vagy csapattal lebontani. A farkaspók ([ADR-0067](0067-portyazo-pok-es-riado.md)) mozog és elűzhető; ez a pók marad, és a játékos útválasztását teszi fontossá.

## Döntés

- **Faj:** *Cryptachaea riparia*, törpepók. Aljnövényzet alatt, partoldalakon él, a hálóját ragadós szálakkal a földhöz rögzíti, és a zsákmánya nagy része hangya ([British Arachnological Society](https://srs.britishspiders.org.uk/portal.php/p/Summary/s/Cryptachaea%20riparia)).
- **Hely és idő:** a bejárattól egy ismert tetves növényhez vezető, valóban járt út 40–70%-ánál. Az első 1–3 nappal azután jön, hogy a kolónia elérte a 30 dolgozót; egyszerre egy háló van, nappal készül, télen nincs. Magától 3 nap után tűnik el; a következő ezután 3, lebontás után 5 nappal jöhet.
- **Kár:** 10 perc után a szálakba lépő gyűjtőt elkapja, evés közben 25 percig nem fog mást. Egy háló legfeljebb 6 hangyát és a dolgozók 6%-át viszi el. Távollétben legfeljebb kettőt, és egyet sem, ha kerülőjel áll rajta vagy bent vannak a hangyák. Gyerek módban senki nem hal meg.
- **Válasz:** a kártyán „Kerüljék ki” (kerülőjel), „Bontsa le egy osztag”, „Várjunk”; feromonutat a játékos maga rajzol. A bontáshoz 8 hangyányi erő és 8 perc kell; a végén az osztag feloszlik, a háló helyére tett kerülőjel eltűnik, és a kolónia 1 fejlesztési pontot kap.

## Következmények

- 59-es séma: `world.webs`. A `V58_TO_V59` háló nélküli állapotot ad, a régi kolóniák megmaradnak.
- A háló nem fal: az útkereső átenged rajta, csak a kerülőjel vagy a feromonút visz el mellette. Így a játékos döntése számít.
- A mennyiségek a játék saját számai (`src/content/balance/web.ts`); az M11-05 felülvizsgálja őket.

## Elvetett lehetőségek

- **A háló áthatolhatatlan akadály:** a hangyák maguktól kikerülnék, nem volna döntés.
- **Kerekháló a növények között:** röpülő rovarokat fog, a földön járó hangyákat alig.
