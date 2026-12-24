# ADR-0146: Fedett út a kupac földjéből

- **Állapot:** Javaslat (a szabályokat és a számokat Claude választotta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-24

## Kontextus

Az M8-02 védett folyosót kér egy feromonút fölé, a kupackészletből. Az M8-03 sánca és raktára is földből épül, ezért közös építőmunka kell.

## Döntés

- **Közös földmunka.** Új `build` munkafajta: az Ásás beosztású hangyák a bejárati kupacról vesznek egy golyót, elviszik az épülő helyre (`BuildSite`), és ráteszik. Legfeljebb tizenketten építenek egyszerre. A munka csak akkor él, ha van mit építeni, és van föld a kupacon.
- **Az anyag a kupac kihordott földje.** Az `EntranceMound.take` a kupac tetejéről vesz el (`SurfaceTerrain.lower`), az erdő saját talajához nem nyúl. Kész fészekkel induló játékban ezért előbb ásni kell.
- **A tető** a már lerakott útra kérhető, 1 golyó / mm, a bejárattól kifelé nő.
- **Kész tető alatt:**
  - esőben a gyűjtők és a fejők kijárnak, de csak az út végénél lévő munkára; felderítés, takarítás, ásás továbbra is szünetel;
  - a farkaspók nem éri el az ott járó hangyát;
  - az eső nem mossa el az utat, és 40% alá nem halványul. Addig áll, amíg a játékos el nem törli.
- Az éjszaka, a hideg, a déli pihenő, a riadó és a lezárt bejárat a fedett úton is bent tart.
- Távollétben ugyanez: az `AwayBuilding` ugyanazt a földet és ugyanazt a sorrendet használja.
- **72-es séma:** `directives.trails[].roof` és a `build` forduló ideje. Régi mentésben egyik útnak sincs teteje; tető nélkül a játék ujjlenyomata a régi.

## Következmények

- A kupac fogy, ahogy építenek belőle.
- Távollétben a farkaspók áldozatainál a tetőt nem vesszük figyelembe: ott a modell nem tudja, ki merre jár.
- A hálót szövő pókra a tető nem hat.
- Az építés távolléti hatásfoka (1) nincs kalibrálva; a `pnpm calibrate` a mérföldkő végén esedékes.

## Elvetett lehetőségek

- **Külön építő beosztás:** egy nyolcadik csúszka a ritkán kellő munkához.
- **Végtelen föld:** így nem lenne köze az ásáshoz.
