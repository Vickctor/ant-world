# ADR-0150: Gyenge gépek: mért minőség, képpontkeret, töltőképernyő

- **Állapot:** Elfogadva (a tulajdonos kérésére; a számok Claude javaslatai)
- **Dátum:** 2026-12-25

## Kontextus

Egy gyengébb windowsos laptopon a játék szaggatott, alacsony minőségen is érezhetően. Minden gép közepes szinten indult, az alacsonyat a játékosnak kellett megkeresnie. A `PerfGovernor` ([ADR-0119](0119-perfgovernor-es-a-minta-torlese.md)) 10 kép/s-nál kb. egy perc alatt ért végig, a 250 ms-nál hosszabb képkockát pedig szünetnek vette, ezért 4 kép/s alatt be sem kapcsolt. A 3D nézetre a kolónia legfeljebb 8 másodpercet várt, utána a shaderek fordítása közben indult.

Mérés (Apple M5 Pro, alacsony szint, 1080p, tisztás): a processzor 4× lassítva is csak kb. 2 ms-ot dolgozik képkockánként, a videokártya 2,2 ms-ot. Ennek kb. háromnegyede a képpontok számával nő.

## Döntés

- **Az első indulás megméri a gépet.** A `GraphicsProbe` (WebGL 2, kb. 0,1 s) egy próbakép idejét méri; a `tierFor` 0,3 ms-ig közepes, fölötte alacsony szintet ad (a mérőgép 0,145 ms). Magas szintet csak a játékos választhat.
- **A minőség forrása is mentődik** (`qualityFrom`: `default`, `measured`, `player`). A játékos választását semmi nem írja felül. Régi beállításnál a közepes lehetett az alapérték, ezért azt újramérjük; az alacsony és a magas a játékosé marad. A beállításokban új gomb az „automatikus”.
- **Képpontkeret** (`maxPixels`): az alacsony szint legfeljebb 1,2 millió, a közepes 3,7 millió képpontot rajzol, bármekkora az ablak. 1080p-n az alacsony így oldalanként kb. 76%, egy 1366 × 768-as laptopon marad 100%.
- **Gyorsabb `PerfGovernor`:** egy ablak 90 képkocka vagy 1,5 s; 20 kép/s alatt egy ablak is elég, és két fokozatot lép; a hosszú képkocka csak gyors után számít szünetnek. A képhatások után, kb. 28 kép/s alatt a felbontás 50%-ig mehet le. Ha a legegyszerűbb kép is lassú, és a minőséget a játék választotta, a következő indulás eggyel alacsonyabb szintet kap.
- **Töltőképernyő** a kész 3D nézetig (legfeljebb 60 s), szakaszonként szöveggel. A modelleket is megvárja, így a shadereik nem játék közben fordulnak.
- **Figyelmeztetés**, ha a böngésző videokártya nélkül rajzol: ezen a játék beállításai nem segítenek.

## Következmények

- Az árnyék és a fű továbbra is csak újratöltéskor változik: menet közben az összes anyagot újra kellene fordítani.
- A küszöb a mérőgépből becsült; gyenge gépen nem mértük. Ha téved, a `PerfGovernor` és a visszaléptetés javítja.

## Elvetett lehetőségek

- **Minden shader menet közbeni cseréje a szinttel:** több másodperces megállás épp a gyenge gépen.
- **A videokártya neve szerinti lista:** elavul, és a böngészők egy része elrejti.
