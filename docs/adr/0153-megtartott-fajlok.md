# ADR-0153: Megtartott fájlok

- **Állapot:** Elfogadva (a tulajdonos kérésére; a részletek Claude javaslatai)
- **Dátum:** 2026-12-25

## Kontextus

Az első indulás 8,1 MB-ot tölt le. A GitHub Pages 10 percig engedi megtartani a fájlokat, utána a böngésző mind a kb. 70-re rákérdez. Hálózat nélkül a játék nem indult el. A kiszolgáló fejlécein nem tudunk változtatni.

## Döntés

- Egy kézzel írt service worker (`public/sw.js`) megtartja a játék fájljait, külső csomag nélkül.
- **A tartalmuk szerint elnevezett fájlok** (`assets/`, hash a névben) a lemezről jönnek: sosem változnak.
- **A lapot és az assetek listáját** minden induláskor a hálózattól kérjük, így a közzétett új változat a következő indításkor látszik; hálózat nélkül a legutóbbi jön.
- A bejegyzés csak a futó játék után történik (`keepFiles`), és az első látogatás fájljait a böngésző saját gyorsítótárából veszi át. A korábbi változatok fájljai ilyenkor törlődnek.
- **A mentésekhez (IndexedDB) nem nyúl.**
- Fejlesztői szerveren nem fut; az e2e és a mérések kikapcsolják, csak az `offline.spec.ts` használja.

## Következmények

- A telepíthető változatból (M11-02) a manifest, az ikonok és a frissítési értesítés marad.
- Hibás worker esetén egy új `sw.js` közzététele javít: a böngésző minden indításkor ellenőrzi.
- Hálózat nélkül csak az érhető el, amit a játék egyszer már betöltött.

## Elvetett lehetőségek

- **Workbox / vite-plugin-pwa:** új függőség száz sornyi kódért.
- **A lap is a lemezről:** az új változat csak a második indításkor látszana.
