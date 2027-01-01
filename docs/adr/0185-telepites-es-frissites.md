# ADR-0185: Telepíthető játék, és értesítés az új változatról

- **Állapot:** Javaslat (Claude javaslata, a tulajdonos még nem nézte át)
- **Dátum:** 2027-01-01

## Kontextus

A fájlok megtartása kész ([ADR-0153](0153-megtartott-fajlok.md)); az M11-02-ből a manifest, az ikonok és a frissítési értesítés maradt. Minden indulás a legújabb változatot tölti, de egy kolónia napokig nyitva maradhat, és a felhőmentést egy másik eszköz közben újabb sémával írhatja.

## Döntés

- **Kézzel írt manifest** (`public/manifest.webmanifest`), fektetett, önálló ablakkal; az ikonokat a `pnpm icons` rajzolja a `favicon.svg`-ből.
- **`version.json` minden buildben:** a build neve (változat és commit) és a mentés sémája. Ez köti össze az alkalmazás és a mentésformátum verzióját.
- A futó játék induláskor, félóránként és a laphoz visszatérve megnézi. Más buildnél **egy csendes sor** jelenik meg a hírek között, „Mentés és frissítés” gombbal; magától soha nem tölt újra. Ha az új változat sémája újabb, a sor azt is elmondja, hogy a másik eszközön folytatott kolónia itt csak frissítés után nyílik meg.
- **Telepítés a Beállításokból:** Chromiumban egy gomb, Safariban leírás. Ahol nem lehet, vagy már megvan, nincs sor.

## Következmények

- A `package.json` változata kézzel nő; az MVP a `0.1.0` (M11-06). A mentés sémája ettől független szám marad.
- Fejlesztői szerveren nincs figyelés.

## Elvetett lehetőségek

- **Magától újratöltés:** játék közben zavarna.
- **A service worker frissülése mint jel:** a `sw.js` ritkán változik, a játék gyakran.
