# ADR-0166: Kezdőképernyő és profil

- **Állapot:** Elfogadva (a tulajdonos ötlete és döntései; a részletek Claude javaslatai)
- **Dátum:** 2026-12-30

## Kontextus

A tulajdonos később több eszközön szeretné ugyanazt a kolóniát játszani. Ehhez kell egy hely, ahol a játékos be tud lépni, és ahol eldönti, mit indít el. Eddig a mentett kolónia kérdés nélkül folytatódott.

## Döntés

- **Kezdőképernyő** jön, ha van mentett kolónia: „Folytatás” (név, nap, létszám, utolsó mentés) és „Új játék”. Mentés nélkül továbbra is az új játék párbeszéde nyílik meg.
- **Egy játékosnak egyszerre egy kolóniája van.** Az új játék megerősítést kér, a régi kolónia előbb „csere előtti állapotként” félrekerül. Ha ez nem sikerül, nem indul új játék.
- **Profil jobb felül**, a kezdőképernyőn és a játékban is: név és a játék négy portréjának egyike. Saját fotó nincs, így nem kell személyes képet tárolni. A profil a géphez tartozik (`localStorage`), nem a kolóniához.
- **Egyenesen a játékba** visz a `?debug` cím és minden újratöltés, amelyet maga a játék kér (minőség váltása, mentés visszaállítása, fájl betöltése).
- A belépés és a több eszközös mentés külön lépés (MF-02b); addig a képernyő nem ígéri.

## Következmények

- Minden indulás egy kattintással hosszabb. Cserébe a 3D nézet kódja már alatta töltődik, és a hang is megszólalhat az első kattintás után.
- A kezdőképernyőn töltött idő ugyanúgy távollét, mint bármi más: a „Folytatás” után a játék utánaszámolja.
- A mentés formája nem változik, régi kolóniák ugyanúgy folytathatók.
