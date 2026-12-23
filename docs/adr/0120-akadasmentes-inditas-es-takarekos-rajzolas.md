# ADR-0120: Akadásmentes indítás és takarékos rajzolás

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-23

## Kontextus

Az MR-07 után a képkockák átlaga belefért a keretbe, a játék mégis meg-megakadt: 60 Hz-en az első másodpercekben, az első húzásnál és a fészek első megnyitásakor 67–233 ms-os szünetek voltak. A mérés szerint az okok:

- a játék akkor fordította le egy modell anyagát, amikor az először a képbe került, és sokat kétszer vagy szintenként külön;
- a talaj hálója, a rovarok héja, a képek kibontása és a hang megnyitása egy-egy hosszú darabban futott a fő szálon;
- mozgó kameránál az árnyéktérkép minden képkockában újrarajzolódott, pedig a közepes szinten minden másodikban kellene;
- a `PerfGovernor` az utolsó lépcsőjéről soha nem tért vissza, így egy átmeneti lassulás után a kép elmosódott maradt.

## Döntés

A játék az első kép előtt mindent előkészít, a hosszú munkát kis darabokra bontja, és nem rajzol többet, mint amennyi látszik.

- **Előkészítés:** a `CinematicPipeline.warmUp` mindkét nézetet (`ViewSwitcher.tour`) és a még rejtett dolgokat (`showHidden`) is lefordítja, a háttérben. Egy állat szintjei közös anyagot kapnak (`CrowdMaterials`), és a helyettesítő modellhez nem készül anyag.
- **Kis darabok:** a héjak a `TurnQueue`-n át, levegővételekkel épülnek; a képeket a böngésző bontja ki a fő szálon kívül (`createImageBitmap`); a talaj hálója azonos eredménnyel, kevesebb számolással készül.
- **Takarékos rajzolás:** a `DrawRhythm` gyors képernyőn is kb. 60 képet rajzol másodpercenként, szünetben, ha a játékos nem nyúl hozzá, 30-at. A képernyő frissítésének egész osztóját választja, hogy a mozgás egyenletes maradjon. A beállításokban kikapcsolható („Takarékos rajzolás”), és a géphez tartozik.
- **Javított szabályozás:** a `PerfGovernor` előbb a felbontást adja vissza, aztán az effekteket. Sikertelen próba után kétszer annyit vár.
- **Olcsóbb kép, ahol nem látszik:** a repedésárnyék 9 mintából készül 12 helyett; az égbolt fényképe 512×256-os (484 kB az 1,9 MB helyett).

## Következmények

- Az indulás utáni kép már kész: a helyi mérésben három indításból egyikben sem volt 25 ms-nál hosszabb képkocka húzás, közelítés, a fészek megnyitása és eső közben; egy negyedikben egyetlen 33 ms-os volt.
- Új anyagot vagy később megjelenő tárgyat úgy kell felvenni, hogy az induláskor a jelenetben legyen (akár rejtve), különben az első megjelenése akaszt.
- A mérések (`gameView`) kikapcsolják a takarékos rajzolást.

## Elvetett lehetőségek

- **Kisebb felbontású mélységélesség:** a nyereség (0,2–0,4 ms, csak közelről) a mérés szórásán belül van, és a three.js belső mezőihez kellene nyúlni.
- **6 mintás repedésárnyék:** közelről mérhetően világosabb kép.
- **MSAA helyett olcsóbb élsimítás:** a fű és a csápok vibrálnának.
- **A talaj anyagának egyszerűsítése:** a legtöbbet hozná, de a látványt érinti; külön döntés kell hozzá.
