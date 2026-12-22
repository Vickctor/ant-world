# ADR-0114: Szkennelt talaj az asset-úton, a játék színeivel

- **Állapot:** Elfogadva (MR-02; a tulajdonos átvételével)
- **Dátum:** 2026-12-23

## Kontextus

A minta ([ADR-0112](0112-realisztikus-latvany-a-pwa-ban-mintajelenettel.md)) két szkennelt talajt használ, a saját színeikkel. A játékban a talaj színe információ: rétegek, nedvesség, fátyol, hó, és az olvashatósági határok ([ADR-0113](0113-fenykepezett-feny-es-valodi-kepmeres.md)). A képek a `public/sample` mappában voltak, hash és manifest nélkül.

## Döntés

- **A szkennelt képek forrása az `assets-src/scans`,** a listájuk a `scans.json` (forrás, licenc, átlagszín). Az `assets:build` hash-elt néven, a manifestbe írva adja ki őket; az `assets:check` hibát jelez, ha egy kép nincs a listán, hiányzik, vagy nem CC0.
- **A kép részletet ad, nem színt.** Az anyag a képet elosztja a saját átlagszínével, és ezzel szorozza a játék színét. Így a négy fészekréteg ugyanabból a földből készül, a színek és a jelölések pedig a tartalomban maradnak.
- **Közel több, távol kevesebb.** Közelről apró szemcse is kerül a talajra, távolról egy szélesebb, elforgatott réteg veszi át a helyét, hogy a csempézés ne látszódjon. A felszín távoli lapjai egyetlen, felülnézeti vetítést használnak.
- **Morzsák, kavicsok, gyökerek csak a látványban vannak.** A szimuláció nem tud róluk. A metszet gyökere az első üregnél véget ér, a kavics eltűnik a kiásott földdel.
- **A talaj nem tartja fel az indulást:** ha a képek 3 másodpercen belül nem érnek ide, a játék egyszínű talajjal indul, és később vált át. Minden kép saját pótképet kap, mert a three.js az azonos textúrákat egyetlen kötéssé vonja össze, és azok utána nem cserélhetők külön.
- **KTX2 nem kell:** a közepes szint 252 MB, a magas 350 MB, a 300 és a 400 MB-os keret alatt.

## Következmények

- Új szkennelt felület: fájl az `assets-src/scans`-be, sor a `scans.json`-ba, `pnpm assets:build`.
- A közepes szint GPU-ideje legfeljebb 3,9 ms, a magasé 7,3 ms (Apple M5 Pro, 1080p). A magas szint közeli kertnézetében már csak 0,7 ms tartalék van a 8 ms-os keretig.
- A későbbi lépések növényei és tárgyai ugyanezt az utat használják.

## Elvetett lehetőségek

- **A szkennelt kép saját színe:** szebb egy-egy képen, de a rétegek és a nedvesség nem lennének olvashatók.
- **Rétegenként külön kép:** négyszeres letöltés, kis nyereségért.
- **Kövek és gyökerek a voxelekben:** játékszabályt és mentést érintene.
