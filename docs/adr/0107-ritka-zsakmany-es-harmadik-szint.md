# ADR-0107: Ritka zsákmány és a fejlesztések 3. szintje

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-22

## Kontextus

Az M5-05a ([ADR-0106](0106-ritka-anyagok-es-kincskamra.md)) hozta a három növényi anyagot és a kincskamrát. Hátravolt a negyedik anyag (ritka rovar) és az, amire mind kell: a fejlesztések 3. szintje. A tulajdonos döntései (2026-12-22): három új zsákmányfaj, a régi bogár és a pók is adhat ritkábban ritka részt; a 3. szint ára téma szerint 1–2 féle anyag néhány darabja.

## Döntés

- **Három új faj** a `PREY_KINDS` végén, saját modellel:
  - `carabus`: aranyos futrinka (*Carabus auratus*), gyors és erős állkapcsú, kb. 22 hangya kell hozzá;
  - `grub`: a szarvasbogár (*Lucanus cervus*) lárvája, kövér és lassú, összegömbölyödik, kb. 20 hangya kell hozzá;
  - `elater`: pattanóbogár (Elateridae), alig veszélyes, de könnyen kipattan a fogásból, kb. 14 hangya kell hozzá.

  A testük a valódinál kisebb (6,5–11 mm), mint a többi zsákmányé. A sebességek és az erőviszonyok becslések.
- **Mikor jönnek.** Egy rés rovara helyett, saját seedelt húzással: a kolónia területén a rések 5%-ában (kb. napi egy), a felfedezett nagy erdőben 12%-ában. A többi rés rovara ugyanaz marad, mint nélkülük, és élőben meg távollétben ugyanaz jön.
- **Csillogó kitin** (`chitin`), a negyedik ritka anyag, 6 mg-os darab, négy napig marad meg. A ritka fajok mindig hagynak egyet, a kis futóbogár 15%, a farkaspók 50% eséllyel (`RareDrop`, a rovar azonosítójából húzva). Csak elejtett rovar hagy kitint, elmenekült nem.
- **Ki viszi haza.** Ha van kincskamra és van benne hely, az első vadászó osztag a kitint viszi haza, a húst a többi osztag és a gyűjtők. Különben az osztag a húst viszi, mint eddig, a kitin pedig ott marad.
- **A 3. szint nyitva.** Az eddigi áron (4 pont, 4× többlet és munka) felül ritka anyagba kerül, ezt az indításkor vesszük le a kincskamrából. Ha kevés, a parancs `too-few-materials` okkal jön vissza, a lap pedig kiírja, mennyi hiányzik.

  | Fejlesztés | Ára a kincskamrából |
  | --- | --- |
  | Erősebb toborzás | 12 mg gyanta |
  | Teli begy | 8 mg ibolyamag |
  | Bőven etetett lárvák | 6 mg ibolyamag, 4 mg kitin |
  | A királynő kiemelt ellátása | 12 mg gyanta, 4 mg ibolyamag |
  | Gyakori fejés | 16 mg fenyőtű |
  | Hangyasav | 12 mg kitin |

- **Mentés.** 54-es séma: a `V53_TO_V54` 0 mg kitint ad a kincskamrához; hozzá a `v54` golden save.

## Források

- Aranyos futrinka: mezőkön és bokrok között él, kártevőket is eszik, köztük burgonyabogarat ([Wikipedia: Carabus auratus](https://en.wikipedia.org/wiki/Carabus_auratus)).
- Szarvasbogár: a lárva több évig korhadó fában fejlődik, a talajban bábozódik ([kerbtier.de](https://www.kerbtier.de/Pages/Themenseiten/enHirschkaefer.html)).
- Pattanóbogár: a hátáról ugrik, és az ugrások kb. fele fordítja talpra ([Ribak és Weihs 2011, PLoS ONE](https://pmc.ncbi.nlm.nih.gov/articles/PMC3116849/)).
- Hogy a fekete kerti hangya ezeket a bogarakat levadássza, játékbeli egyszerűsítés.

## Következmények

- A paletta élőlény-sorai beteltek (8–15). A pattanóbogár modellje a kis futóbogár sorára festett, a játékban a saját sorát (`ANT_LOOKS`) kapja; az elejtett példány színei a paletta szabad celláiban vannak. A következő fajhoz nagyobb paletta kell.
- A kitin nem terem magától, ezért a `MaterialSpawner` csak a három növényi anyagot húzza (`GrownKind`).

## Elvetett lehetőségek

- **A ritka fajok a rendes súlyok között.** Minden rés húzása eltolódott volna.
- **Kitin a húsban.** Egy darab hús egyszerre ment volna a raktárba és a kincskamrába, és a gyűjtők is elvitték volna.
- **Az anyag fokozatos fogyása az építés közben.** Félúton elakadhatott volna, ha a gyanta közben elhasználódik.
