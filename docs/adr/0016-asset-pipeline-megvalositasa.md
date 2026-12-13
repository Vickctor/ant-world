# ADR-0016: Az asset-pipeline megvalósítása – futtató, frissesség, futásidejű formátum

- **Állapot:** Elfogadva (M0-09)
- **Dátum:** 2026-12-13

## Kontextus

Az [ADR-0005](0005-szkriptelt-blender-pipeline.md) eldöntötte, hogy a modelleket Blender-receptek generálják, két fázisban: helyben Blender, helyben és a CI-ban Node. Az M0-09 megépítette a pipeline-t a palettával és hat kellékkel (mézharmatcsepp, elhullott rovar, kekszmorzsa, földgolyó, hulladék, kavics). Közben ezekben a kérdésekben kellett dönteni:

1. Hogyan fut egy recept, és ki írja a manifestet?
2. Mi számít elavultnak, és mennyire reprodukálható a generálás?
3. Milyen formában kapja meg a játék a modelleket?
4. Hol élnek a típusos asset-azonosítók, ha a CI-ban nincs Blender?
5. Mit lát a játékos, amíg egy modell töltődik, hiányzik vagy hibás?

### Mért adatok

- **Gép:** MacBook Pro, Apple M5 Pro; Blender 5.3.1 (Homebrew cask).
- **`pnpm assets:doctor`:** kb. 2 s. Ellenőrzi az action slotot, a Cycles-sütést, az EEVEE-renderelést és a GLB-exportot.
- **A kellékek generálása:** 1,8–2,5 s, az előnézeti képlappal együtt.
- **A hat kellék:** LOD0-n 1548 háromszög, a nyers `props.glb` 199 KB. Optimalizálva 82 KB, gzip-pel 49 KB.
- **Determinizmus:** az első változat két futása eltérő `.glb`-t adott, mert a bmesh BEAUTY háromszögelése futásonként más sorrendben adta ki egy négyszög két háromszögét. A geometria azonos volt, csak a háromszögek sorrendje tért el. A javítás után három futás bájtra azonos fájlt ad.

## Döntés

- **Egy futtató, sok recept.**
  - A recept csak egy `build(ctx)` függvény. A `pipeline/run.py` futtatja: alaphelyzetbe állítja a jelenetet, ellenőrzi a verziót, meghívja a receptet, és lefuttatja a közös lépéseket a `hvart/recipe.py` `RecipeContext` osztályával: LOD-ok, ellenőrzés, export, `.blend`, előnézet.
  - Assetenként külön Blender-folyamat fut.
  - A Python egy JSON-eredményt ad vissza, a manifestet a Node írja (`tools/assets/gen.ts`). Így egy helyen van a formátuma, és Biome-kompatibilis.
- **Frissesség.**
  - `sourceHash = sha256(recept + hvart/**/*.py + pipeline/run.py + BLENDER_VERSION)`, egységesített sorvégekkel.
  - A CI-ban a `pnpm assets:check` és egy Vitest-teszt is újraszámolja, és elavult receptnél a javító paranccsal áll meg.
  - A `tools/assets` (a 2. fázis) nem része a hash-nek, mert a CI úgyis lefuttatja.
- **Bájtra azonos nyers kimenet.**
  - Ugyanaz a recept, `hvart` és Blender-verzió ugyanazt a `.glb`-t és `palette.png`-t adja.
  - Ehhez a háromszögelés után a lapokat csúcsindex szerint rendezzük.
  - Az előnézeti képlapnak nem kell bájtra egyeznie.
- **Futásidejű formátum.**
  - Az `optimize.ts` lépései: `dedup`, `prune`, `weld`, majd meshopt-tömörítés 16 bites kvantálással (`EXT_meshopt_compression`, `KHR_mesh_quantization`).
  - A visszaalakítás a csomópont transzformációjába kerül. A betöltő (`extractPropLods`) ezt lebegőpontos geometriába süti, így a nézetek csomópont nélkül, közvetlenül példányosíthatnak.
  - A fájlnevekben tartalomhash van (`models/props.<hash10>.glb`). A futásidejű `manifest.json` gyorsítótár nélkül töltődik.
- **Közös paletta.**
  - A palettát nem ágyazzuk a `.glb`-be. Egy közös, 128 × 128-as PNG, 16 × 16 cellával; a 8–15. sor a futásidejű palettasoroké.
  - A betöltő minden kelléknek ugyanazt az anyagot adja, így a kellékek egy anyagon osztoznak, a fajok és évszakok színe pedig később egy helyen cserélhető.
- **Commitolt azonosítók.**
  - Az `src/view3d/assets/assetIds.gen.ts` a repóban van. A típusellenőrzés klónozás után azonnal működik, és a CI-ban az `assets:build` előtt is lefut.
  - Az `assets:check` hibát jelez, ha a fájl nem egyezik a manifesttel.
- **Helyettesítők a manifestből.**
  - Minden kelléknél a recept adja meg a helyettesítő formáját (`box` vagy `ellipsoid`) és színét (egy palettacella). A méretet a LOD0 befoglaló doboza adja, glTF-tengelyekben.
  - A `GltfAssetLoader` ezt mutatja, amíg a modell töltődik, ha a fájl hiányzik, vagy ha a betöltés hibával áll le (`failed` állapot és egy figyelmeztetés a konzolon).
  - Ugyanez a helyettesítő használható a nézegetőben az összevetéshez.
- **Eszközök.**
  - A `tools/assets` TypeScript, és fordítás nélkül fut (a Node típuseltávolításával), ezért helyben Node 22.18+ kell.
  - A `@gltf-transform/*` és a `meshoptimizer` csak a `tools/` alatt importálható; ezt az architektúra-teszt őrzi.
- **Ütemezés.** Az `assets:adopt` és az `assets:export` az M0-10-ben készül el, a hangyával: ott lesz először értelme kézi finomításnak. A kellékek generált módban vannak.

## Következmények

- Egy recept változása, de egy `hvart`-modulé is, a CI-ban azonnal kiderül. Ugyanakkor egy `hvart`-javítás minden assetet elavulttá tesz, és mindet újra kell generálni. Ez pár másodperc, de a diffben minden nyers fájl megváltozik.
- A bájtra azonos kimenet miatt egy újragenerálás csak akkor ad diffet, ha tényleg változott valami. A `.glb` közvetlenül összevethető.
- A kvantálás miatt a geometria a futásidőben egyszer átalakul (lebegőpontos másolat). Kellékeknél ez elhanyagolható. A hangyánál (M0-10) a csonttáblás anyag a kvantált attribútumokat közvetlenül is olvashatja, ha mérhető haszna lesz.
- A `public/assets` a Vite saját `assets` mappája mellé kerül a buildben. A tartalomhash-es nevek és a külön alkönyvtárak (`models/`, `tex/`) miatt nem ütköznek.
- Új kellékcsoporthoz elég egy új recept a `recipes/` alatt. A nézegető (`/?viewer=<csoport>`) és az azonosítók automatikusan követik.

## Elvetett lehetőségek

- **Geometriahash bájtegyezés helyett** (az ASSETS.md korábbi ígérete): a rendezés olcsó, és a bájtegyezés egyszerűbb és szigorúbb.
- **A manifest írása Pythonból:** két helyen élne a formátum, és a Biome-formázást Pythonban is utánozni kellene.
- **Az azonosítók generálása a build előtt, commit nélkül:** a CI typecheckje és egy friss klón is hiányzó modult látna.
- **Draco:** nehezebb dekóder, és 1 MB alatti geometriánál nem nyerünk vele (ADR-0005).
- **Kellékenként külön `.glb`:** több kérés, és nem nyerünk vele semmit. Egy recept egy fájl, a betöltő egyszer tölti le.
- **Beágyazott paletta minden `.glb`-ben:** a kép ismétlődne, és a futásidejű palettasorokhoz amúgy is közös textúra kell.
