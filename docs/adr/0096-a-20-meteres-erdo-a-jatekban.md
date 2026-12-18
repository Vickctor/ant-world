# ADR-0096: A 20 × 20 m-es erdő a játékban, három lépésben

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-18

## Kontextus

Az [ADR-0095](0095-20-meteres-erdo-merese.md) mérése szerint a 20 × 20 m-es erdő tartható. Ehhez 50 cm-es régiók, 10 cm-es durva rács, csak a most látott régiókban 5 mm-es rács és tömör mentés kell. Az M7-02c ezt viszi a játékba, de egy lépésnek túl nagy.

## Döntés

A tulajdonos döntései (2026-12-18):

- **Három PR-ben készül.**
- **Élelem és rovar** csak a bejárt rész körül, kb. 1 m-es sávban lesz.
- **A felderítők hatótávja a létszámmal nő.** Egy kis kolónia kb. 1,5 m-re jut, egy nagy kb. 5 m-re, és a Messzebb felderítés fejlesztés ezt tovább növeli.
- **Régi mentések:** a már bejárt 2 m-es erdő régen látott lesz, a 20 m-es erdő többi része sötét.
- **A 2 m-en túli talaj** enyhén hullámos, néhány cm-es dombokkal és mélyedésekkel, a seedből.
- **A középső 2 m-es erdő** a modellben mindig részletes marad. Ott van a fészek, a kupac és a tetűtelepek, és a mostani szabályok változatlanul futnak rajta.
- **Egy régió** 5 kerti perccel azután szabadul fel, hogy az utolsó hangya is elment belőle.

A bontás:

1. **M7-02c1 – A 20 m-es erdő a játékban.**
   - A `BigForest` a modellben: a seedből rakott erdő (fák, csemeték, rönkök, bokrok, kövek) és a hullámos talaj (`heightAt`). Az erdő tervrajza a `BIG_FOREST`, a 2 m-es erdő tervrajza (`FOREST.outer`) hivatkozik rá.
   - A nézetben a 20 m-es erdő egésze felfedezetlen: sötét talaj, nagy fák és rönkök.
   - A kamera az egész erdő fölé kihúzható. A hátsó vágósík és a köd a kamera távolságával nő.
   - A háttér sövénye a 20 m-es erdő sarkain túlra kerül, valódi méretében.
   - A séma nem változik.
2. **M7-02c2 – Kijutás az erdőbe.**
   - Az 50 cm-es régiók, az 5 mm-es rács betöltése és elengedése a hangyák körül.
   - A 10 cm-es durva rács az útkereséshez, a látáshoz és a nedvességhez.
   - A régiók bejárása tömör mentésben, migrációval és golden save-vel.
   - Élelem és rovar a bejárt rész körül.
   - A felderítők hatótávja a létszám szerint.
3. **M7-02c3 – Részletességi szintek és átnevezés.**
   - A régen látott és a most látott szint a fátyollal.
   - A „kert” helyett „erdő” mindenhol a felületen.
   - Rövid hír a régi játékosoknak.

Ez eltér az első bontástól (modell, nézet, felderítők). A régióknak csak akkor van értelmük, ha a hangyák kijutnak, ezért azok a kijutással együtt készülnek. Az első lépés így már látható változást hoz.

## Következmények

- A 2 m-es erdő és a régi kert változatlan, a régi mentések nem változnak.
- A 20 m-es erdő modelljét egyelőre csak a nézet olvassa. A szabályok a c2-től.
- A kamera célpontja továbbra is a középső 2 m-en belül marad; a pásztázás az M7-02d-ben jön.
