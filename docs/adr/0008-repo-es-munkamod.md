# ADR-0008: Repó, licenc és munkamód

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-12

## Kontextus

A kódot Claude írja sok, egymást követő ülésben, te pedig lépésenként átveszed. Kell egy távoli mentés, automatikus ellenőrzés és áttekinthető történet. A GitHub Actions publikus repóban a szokásos futtatókon ingyenes.

## Döntés

- **Publikus GitHub repó**, licencfájl nélkül: minden jog fenntartva. A kód megtekinthető, de mások nem használhatják fel; licenc később bármikor adható.
- **Nincs nyilvános demóoldal;** a játék helyben fut, később saját domain alatt.
- **Lépésenként egy ág és egy pull request** (`m<mérföldkő>-<sorszám>-<rövid-név>`), a PR-sablon szerint, magyar összefoglalóval és „így próbáld ki” listával.
- **GitHub Actions CI** minden PR-en: Biome, típusellenőrzés, architektúra-teszt, egység- és forgatókönyvtesztek, build, füstteszt, asset-ellenőrzés.
- A PR-t te merge-eled; Claude nem merge-el, és a következő lépést csak az átvétel után kezdi.
- **Nyelv:** kód, komment és commit-üzenet angolul; dokumentáció, ADR és felület magyarul.

## Következmények

- Minden lépés külön visszanézhető és visszavonható.
- A publikus repóban minden commit, asset és dokumentum bárki számára látható; titok (kulcs, jelszó) nem kerülhet bele.
- A licenc hiánya miatt külső hozzájárulást jogilag nem tudunk fogadni, amíg licencet nem adsz hozzá.

## Elvetett lehetőségek

- **Privát repó:** a CI-keret elég lett volna, de a publikus repó mellett döntöttél.
- **Közvetlen commit a main ágra:** gyorsabb, de nincs átvételi pont.
