# ADR-0103: Három részletességi szint a nagy erdőben, és „erdő” a „kert” helyén

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-21
- **Lépés:** M7-02c3

## Kontextus

Az [ADR-0090](0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md) három szintet írt elő a 20 m-es erdőre: felfedezetlen, most látott és régen látott. Az M7-02c1 óta ([ADR-0096](0096-a-20-meteres-erdo-a-jatekban.md)) csak kettő volt: sötét és tiszta. A bejárt rész is üres volt, fű és aljnövényzet nélkül.

A tulajdonos döntései (2026-12-21):

- a most látott részen aljnövényzet nő, fű csak foltokban;
- a vékony fátyol 5 kerti perccel az utolsó hangya után ül vissza, mint a 2 m-es erdőben.

## Döntés

- **Szintek a modellben:** a `ForestRegions.detail(régió, most, clearMs)` adja a szintet: `DETAIL_UNSEEN`, `DETAIL_PAST`, `DETAIL_NOW`. A régió utolsó bejárásának ideje csak futás közben él, nem kerül a mentésbe. Betöltés után az eddig felfedezett rész „régen látott”, amíg hangya nem ér oda. A séma nem változik.
- **A nézetnek:** a `Sight` lekérdezés a `far` mezőben adja a szinteket, verziószámmal. Az élelem és a rovarok láthatósága is ebből jön.
- **Fátyol (`ForestVeil`):** régiónként egy képpontos, simított textúra. Az egyik csatornája a sötétet, a másik a vékony fátylat adja, és 1,6 másodperc alatt vált. A talaj, a fák és az aljnövényzet ugyanazt a fátylat kapja. A 2 m-es erdő finomabb fátyla (`GardenVeil`) az utolsó 30 cm-en átmegy ebbe, így nem látszik él.
- **Aljnövényzet (`FarForestView`):** a most látott régiókban páfrány, gomba, moha, virág és avar nő, a mennyiségek a `FOREST_DETAIL` adatai. Régiónként seedelt, ezért mindig ugyanaz. Képkockánként legfeljebb egy régió hálója készül el. Az aljnövényzet nem vet árnyékot.
- **Fű (`FarGrass`):** foltokban, egyszerre legfeljebb 48 régióban, a 2 m-es erdő fűmezőjével közös kóddal.
- **Fűpuffer:** a `GrassField` csak a megváltozott szakaszt tölti fel a GPU-ra. Eddig a Three.js minden képkockában az egész puffert feltöltötte.
- **„Erdő” a felületen:** minden „kert” szó helyén, az időszavakban is. Kivétel a faj neve (fekete kerti hangya). A kódban és a korábbi ADR-ekben a `garden` marad.
- **Hír:** a régi kolónia játékosa a betöltéskor egyszer elolvashatja, hogy a kertből erdő lett. Az olvasottságot az eszköz beállításai őrzik (`forestNewsRead`); új kolóniánál nem jelenik meg.

## Következmények

- A 20 m-es áttekintésben több a rajzolási hívás (mért számok lent). A keret (16,7 ms képkockánként) 4×-esen lassított processzorral is tartható.
- Az aljnövényzet csak látvány: a hangyák nem kerülik ki, és nem kattintható.
- Az új felületi szövegekben „erdő” szerepel; a „kert” csak a fajnévben maradhat.

## Mért számok

1920 × 1080, 300 dolgozó, korlátozás nélküli képkockák; képkockaidő p50 / p95 ms-ban, a 4×-esen lassított processzorral.

| Nézet | main, WebGPU | M7-02c3, WebGPU | M7-02c3, WebGL 2 |
| --- | --- | --- | --- |
| Közeli | 3,3 / 5,0 | 3,1 / 5,4 | 4,9 / 9,8 |
| A 2 m-es erdő | 3,0 / 5,0 | 3,7 / 9,0 | 4,6 / 7,2 |
| Az egész erdő | 2,8 / 4,7 | 3,8 / 9,3 | 7,7 / 13,2 |

Lassítás nélkül minden p95 3 ms alatt (WebGL 2-vel 4 ms alatt) van. A többletet a sok régióháló rajzolási hívása adja; az árnyékmentes aljnövényzet és a fűpuffer javítása után maradt ennyi. A WebGL 2-es oszlopot egy másik munka közben, terhelt gépen mértem.
