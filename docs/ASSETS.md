# Hangyavilág – assetek és renderelés

2026-12-12, a szabadtéri irányhoz igazítva és az M0-09 megvalósításával frissítve 2026-12-13 · a [PLAN.md](PLAN.md) és az [ARCHITECTURE.md](ARCHITECTURE.md) kiegészítése

A modelleket, csontvázakat, animációkat és textúrákat Claude **Blender-Python szkriptekkel generálja**, és fej nélküli (headless) Blenderrel exportálja. Te megnyithatod és kézzel finomíthatod őket. A kód sosem vár a grafikára: amíg egy modell nincs kész, azonos méretű és szerződésű helyettesítő forma fut.

## Áttekintés

A pipeline két fázisból áll, aszerint, hogy hol futhat:

| Fázis | Hol fut | Bemenet | Kimenet |
| --- | --- | --- | --- |
| 1. Blender | Csak helyben (a CI-ban nincs Blender) | Receptek (`assets-src/recipes/*.py`) | `.blend`, nyers `.glb`, sütött `.png` vagy `.webp`, előnézeti képlapok |
| 2. Node | Helyben és a CI-ban | Nyers `.glb`, `.png` és `.webp` | Optimalizált `.glb`, animációs csonttábla, futásidejű manifest, `assetIds.gen.ts` |

```mermaid
flowchart LR
  R["Recept (.py)<br/>+ hvart könyvtár"] --> B["Blender 5.3<br/>headless"]
  B --> BL[".blend<br/>(generált vagy átvett)"]
  B --> RAW["nyers .glb, .png<br/>(commitolva)"]
  B --> PV["előnézeti képlap"]
  RAW --> N["Node: optimize,<br/>bakeAnim, codegen"]
  N --> PUB["public/assets<br/>+ manifest"]
  PUB --> G["Játék: AssetLoader"]
```

## Blender

- **Verzió:** Blender 5.3, Homebrew-val telepítve (`brew install --cask blender`); a telepítést Claude végzi, amikor először kell. Az `assets-src/BLENDER_VERSION` fájl rögzíti a fő- és alverziót (`5.3`), és minden szkript ellenőrzi.
- **Futtatás:** `blender --background --factory-startup --python-exit-code 1 --python pipeline/run.py -- --asset <id> --recipe <recept> …`. A recept csak egy `build(ctx)` függvényt ad; a futtató állítja alaphelyzetbe a jelenetet, ellenőrzi a verziót, és ő végzi a közös lépéseket ([ADR-0016](adr/0016-asset-pipeline-megvalositasa.md)). Assetenként külön Blender-folyamat fut.
- **Indító:** a Node-os indító (`tools/assets/blender.ts`) keresi meg a programot: `$BLENDER_BIN`, aztán `/Applications/Blender.app/Contents/MacOS/Blender`, végül a `PATH`. A `hvart:` kezdetű sorokat továbbírja, hibánál a napló végét mutatja.
- **API-érzékeny részek:** a Blender 5.x-ben átalakult az animációs adatszerkezet (action slotok, channelbag), ezért a kulcskockákat író kód egyetlen fájlban (`hvart/anim/writer.py`), az export egy másikban (`hvart/export.py`) van. Egy Blender-frissítésnél csak ezeket kell megnézni.
- **`assets:doctor`:** megkeresi a Blendert, ellenőrzi a verziót, és füsttesztet futtat: egy action slotos animáció, egy 64 × 64-es háttérsütés, egy háttérrenderelés és egy GLB-export. Ez az első parancs, amit a pipeline-ból futtatunk.

## Mappák

```
assets-src/
  BLENDER_VERSION            "5.3"
  manifest.json              assetek: mód, sourceHash, kimenetek, tételek (háromszögszám, helyettesítő)
  pipeline/run.py            a futtató: egy recept egy Blender-folyamatban
  pipeline/doctor.py         az assets:doctor füsttesztje
  pipeline/hvart/            közös Python-könyvtár
  recipes/                   palette.py props.py (M0-09), ant_worker.py (M0-10), garden_props.py
                             (M1-01, a levéltetű az M1-07-től), ant_queen.py brood.py (M2-01), prey_*.py (MS-08); később food.py
                             textures.py
  blend/generated/           eldobható, mindig újragenerálható (gitignore)
  blend/adopted/             kézzel finomított, átvett fájlok (commitolva)
  blend/backup/              időbélyeges másolatok, mielőtt a pipeline egy átvett fájlt ment (gitignore)
  raw/                       az 1. fázis kimenete: *.glb, *.png, *.webp (commitolva)
  previews/                  előnézeti képlapok (commitolva)
tools/assets/                cli.ts doctor.ts gen.ts build.ts check.ts blender.ts paths.ts
                             sourceManifest.ts optimize.ts codegen.ts bakeAnim.ts
                             adopt.ts exportAdopted.ts
                             validate.ts (belépő) contract.ts validateProp.ts validateCreature.ts
                             creatureSkinning.ts creatureClips.ts creatureFeet.ts gltfChecks.ts
                             validateImage.ts imageSize.ts
public/film/                 a filmes kinézet hangyája és talaja (?look=film, ADR-0173); kézzel, a pipeline-on kívül
public/assets/               a 2. fázis kimenete (gitignore): models/ tex/ anim/ manifest.json
src/view3d/assets/           AssetLoader, GltfAssetLoader, PlaceholderFactory, assetIds.gen.ts (commitolva)
src/view3d/gfx/              az egyetlen hely, ami a three/webgpu, three/tsl és a three-addonokat importálja
tests/assets/                szerződésteszt a commitolt kimeneten (ugyanaz, mint az assets:check)
tests/tools/assets/          a Node-eszközök tesztjei (elavulás, validálás, kódgenerálás)
```

### A `hvart` könyvtár

| Modul | Feladata |
| --- | --- |
| `env.py` | Verzióellenőrzés, gyári alaphelyzet, mértékegységek (1 egység = 1 mm), seed (`rng_for(id)`), 30 fps, a generált `.blend` mentése jelölővel |
| `recipe.py` | `RecipeContext`: a recept ezen jelenti be a tételeit (`prop`, `texture`, `creature`); a `finish()` LOD-onként épít, ellenőriz, exportál, előnézetet renderel, és visszaadja az eredményt (a részek ujjlenyomatával) a Node-nak. Átvett fájlnál az `adopt()` és a `finish_adopted()` ugyanezt a megnyitott `.blend`-ből teszi |
| `palette.py` | Színhely-nevek → palettacella, `palette.png` írása, `uv_for(slot)` |
| `meshgen/primitives.py` | `MeshBuilder`: bmesh-alapú ellipszoid, csiszolt kő (`gem`), cső, esztergált forma, vékony lemez körvonalból (`slab`: levelek, hajlítással), keresztmetszeteken átvezetett test (`loft`: almacikk, élenként festve); zajosítás, festés normális szerint, talajra helyezés; háromszögelés rögzített lapsorrenddel |
| `meshgen/ant.py` | A hangya testrészei szintenként (fej, szem csillanással, tor, potrohnyél, potroh, lábszelvények, csápok, rágók), csontonként festve |
| `creature/spec.py`, `creature/rig.py`, `creature/build.py` | `AntSpec` (arányok, lábak, járás); `RigBuilder` (csontok az `AntSpec`-ből, nem kapcsolt, mind deformáló) és `rig_from_armature` (a csontváz tényleges nyugalmi pózából); a lény építése, megkeresése egy átvett fájlban, részenkénti újragenerálása és közzététele |
| `anim/kinematics.py`, `anim/gait.py`, `anim/clips.py` | Analitikus kétcsontos IK és csonttranszformációk, az oldalára fordult test talajra fektetése (a `dead` klip); háromtámaszú járás, `idle` és a többi klip; a pózokból action |
| `fingerprint.py` | A részek ujjlenyomata (háló, csontváz, klip, anyagok) az átvett fájlok őrzéséhez |
| `anim/writer.py` | Az egyetlen fájl, ami action slotokat és kulcskockákat ír |
| `materials.py`, `bake.py` | Palettaanyag; a háttér és a nagyobb kellékek procedurális anyaga, sütés és renderelés Cyclesszel CPU-n (`render_pixels`), körbeérő elmosás (`blur_wrapping`), WebP-mentés; csempézhető szemcse- és tereptextúra numpy-val |
| `validate.py`, `export.py` | Szerződés-ellenőrzés, majd rögzített beállítású GLB-export |
| `preview.py` | Előnézeti képlapok |

A manifestet, a hash-eket és a részek tulajdonosát a Node-oldal kezeli (`tools/assets/sourceManifest.ts`); az ujjlenyomatokat a Blender-oldal számolja.

### Parancsok

| Parancs | Fázis | Mit csinál |
| --- | --- | --- |
| `pnpm assets:doctor` | Blender | Verzió és füstteszt (lásd fent) |
| `pnpm assets:gen [id…] [--all] [--verbose] [--no-build]` | Blender | Recept → generált `.blend`, nyers kimenet, előnézet, manifest; assetenként külön folyamat. Azonosító nélkül csak az elavult és a hiányzó assetek; utána `assets:build`. Átvett assetnél (csak névvel kérve) a szkript tulajdonú részeket generálja újra az átvett fájlban |
| `pnpm assets:export <id>` | Blender | Az átvett `.blend` ellenőrzése, exportja és előnézete; a fájlt nem menti |
| `pnpm assets:adopt <id> [--part <rész>…]` | mindkettő | Az asset egésze vagy a megnevezett részei kézi tulajdonba kerülnek |
| `pnpm assets:status` | Node | Táblázat: melyik asset friss, elavult, hiányzó, átvett vagy árva |
| `pnpm assets:build` | Node | Nyers → `public/assets`, csonttábla a csontozott modellekhez, futásidejű manifest, `assetIds.gen.ts`; a `dev` és a `build` előtt automatikusan fut, és gyorsítótárazza a változatlan bemenetet |
| `pnpm assets:check` | Node (CI) | Elavultság, szerződés a nyers kimeneten, az azonosítók egyezése; a `pnpm check` és a CI is futtatja |

### Reprodukálhatóság és a CI

- Determinisztikus generálás: `--factory-startup`, bmesh- és adat-API a kontextusfüggő `bpy.ops` helyett, tételenként és szintenként `random.Random(sha("<asset>/<tétel>/<LOD>"))`, rögzített létrehozási sorrend, a háromszögelés után csúcsindex szerint rendezett lapok, Cycles CPU-n rögzített seeddel, zajszűrő nélkül.
- Az ígéret bájtra azonos nyers `.glb` és `palette.png` ugyanabból a receptből, `hvart`-ból és Blender-verzióból (három futással ellenőrizve, [ADR-0016](adr/0016-asset-pipeline-megvalositasa.md)). Az előnézeti képlapnak nem kell bájtra egyeznie; a későbbi sütött textúrákat tűréssel hasonlítjuk.
- A manifest assetenként tárol egy `sourceHash = sha256(recept + hvart/**/*.py + pipeline/run.py + BLENDER_VERSION)` értéket, egységesített sorvégekkel. A CI újraszámolja (`pnpm assets:check` és egy Vitest-teszt), és ha eltér, hibával áll meg: „props: elavult: futtasd a `pnpm assets:gen props` parancsot”.
- Commitolva: `manifest.json`, `raw/`, `blend/adopted/`, `previews/`, `src/view3d/assets/assetIds.gen.ts`. Nem commitolva: `blend/generated/`, `public/assets/`, `*.blend1`. Git LFS csak akkor kell, ha a bináris fájlok együtt kb. 200 MB fölé nőnek.

## Generált és kézzel finomított assetek

1. **Alapból a recept az igazság.** Ha valamin változtatni szeretnél, elmondod, és a recept paramétereit írom át. Ehhez nem kell semmit átvenni.
2. Generált módban a `blend/generated/` fájl bármikor felülíródik; a fájlban egy `hv_generated` jelölő és egy figyelmeztető szövegblokk is van.
3. Ha kézzel szeretnél dolgozni rajta, az `assets:adopt ant_worker` átmásolja a `blend/adopted/` mappába. Onnantól az `assets:gen` nem építi újra egészben, és az export az átvett fájlból dolgozik. Csak friss (nem elavult) asset vehető át, és a pipeline egy meglévő átvett fájlt sosem ír felül.
4. Egy átvett asseten belül minden résznek tulajdonosa van (`script` vagy `hand`): `mesh.<objektum>` szintenként (például `mesh.ant_worker_LOD0`, `mesh.pebble_LOD2`), lényeknél `rig` és `action.<klip>`, és `materials`. Az `assets:adopt <id>` mindent kézbe ad; a `--part <rész>` (többször is megadható) csak a megnevezett részeket, a többi a szkripté marad. Később további részek is átvehetők, visszaadni nem lehet.
5. A szkript csak a saját részeit generálja újra (`pnpm assets:gen <id>`), a klipeket a csontváz tényleges nyugalmi pózából, így a procedurális animációk követik a kézzel módosított arányokat. Ha a recept azóta új részt kapott (például új klipet), az a szkripté, és ő hozza létre.
6. A manifest minden részhez tárolja a tulajdonost és az utolsó ujjlenyomatot. Ha egy szkript tulajdonú rész kézzel megváltozott, a szkript megáll, és megmondja, mit tegyél („vedd át: `--part action.walk`, vagy állítsd vissza a biztonsági másolatból”). Mielőtt a pipeline egy átvett fájlt ment, időbélyeges másolat készül az `assets-src/blend/backup/` mappába (nincs commitolva). Az `assets:export` csak ellenőriz, exportál és előnézetet renderel; a fájlt nem menti.

## Szerződés

Minden exportált assetnek meg kell felelnie az alábbiaknak. Az export előtt a `validate.py`, utána a `validate.ts` (és a mellette lévő `validate*.ts`, `creature*.ts` fájlok) ellenőrzi, így a kézi Blender-export is ellenőrzés alá esik.

| Tétel | Szabály |
| --- | --- |
| Mértékegység | 1 Blender-egység = 1 mm minden assetnél; az objektumtranszformáció egységnyi |
| Tengelyek | Blenderben +Z fel, előre −Y; a GLB-ben +Y fel, előre +Z |
| Origó | A talajon, a tor alatt |
| Objektumnevek | `<id>_LOD0`, `<id>_LOD1`, `<id>_LOD2` |
| Csontnevek | Pontosan a lenti lista szerint, `.L` / `.R` végződéssel; segédcsontok `CTL-` / `MCH-` előtaggal, nem deformálók |
| Súlyozás | Csúcsonként egy csont, 1,0 súllyal (merev páncélszelvények) |
| Foglalatok | Deformáló csontok csúcsok nélkül (különben az exportáló eldobja őket) |
| Animációk | Kötelező nevek, 30 fps, 0..N képkocka, az utolsó póz megegyezik az elsővel |
| Anyag | Egyetlen `palette` nevű anyag, kép nélkül exportálva (a palettát a játék adja); kivétel csak a manifestben jelölt sütött textúrás assetek |
| UV | A palettacellák közepén (`uv_for(slot)`), így a legközelebbi szomszéd szűrés sosem csúszik át a szomszéd cellába |
| Háló | Háromszögelt, pozíció + normális + UV; lapos árnyalás, ha a recept nem kér simát |

A **csontozott modellekre** (lények, `kind: "creature"`) ezen felül:

| Tétel | Szabály |
| --- | --- |
| Csontváz | Egyetlen skin, pontosan a szerződés csontjaival (a lenti lista, a `src/view3d/crowd/antRig.ts` sorrendjében); a csontváz neve `<id>_rig` |
| Részletességi szintek | Mindhárom szint ugyanahhoz a csontvázhoz kötött, egységnyi transzformációval; a LOD1 egyszerűbb, mint a LOD0, a LOD2, mint a LOD1 |
| Klipek | Kötelező: `idle`, `walk`, `carry_walk`, `feed`, `tend` (M1-07), `rest` (M1-12), `dead` (M2-03), a dolgozónál `bite`, `drink` (M8-19) és `fight` (M8-26) is (`ownClips`); az élő zsákmánynál csak amit csinál (`preyClips`: `idle`, `walk`, `struggle`, a katicalárvánál és a póknál `tend`, a hernyónál `curl`); 30 fps; az action 0..N képkockán, az utolsó kulcs egyezik az elsővel (1e-4-es tűrés a `.glb`-ben) |
| Talajkontaktus | A csonttáblán lejátszva minden képkockán legalább három láb a földön, a talpcsúszás a lépéshossz 2%-a alatt; a talppontokat (`feet`) a manifest adja |
| Manifest | Csontok, foglalatok, klipek (képkocka, fps, a mért legkevesebb talajon lévő láb és csúszás), lépéshossz, testhossz, talppontok, helyettesítő |

A **kellékekre** (csontváz nélküli modellek) ezen felül:

| Tétel | Szabály |
| --- | --- |
| Origó | A legalsó pont y = 0 (0,01 mm-es tűréssel), vízszintesen a forma közepe |
| Méret | A leghosszabb él 0,2–900 mm (a felső határ a nagy fák törzse miatt, [ADR-0108](adr/0108-erdei-modellek.md)) |
| Részletességi szintek | A LOD1 kevesebb háromszög, mint a LOD0, a LOD2 kevesebb, mint a LOD1; a háromszögszám a recept keretén belül marad, és egyezik a manifesttel |
| Animáció, kép | Nincs |
| Helyettesítő | A recept adja a formát (`box` vagy `ellipsoid`) és a színt (egy palettacella); a méret a LOD0 befoglaló doboza |

## Stílus

- **Aranyos, de anatómiailag helyes:** nagyobb fej, nagy fényes szem, kerek potroh, de valódi testfelépítés: fej, tor (mesosoma), potrohnyél (petiolus), potroh (gaster), hat láb a toron, térdes csáp, rágók.
- **Egyetlen közös színpaletta-textúra** a szereplőkhöz, kellékekhez és növényekhez; a UV-pontok a palettaszínekre kerülnek, így minden modell egy anyagot használ. Az MR-04 óta a cellán belüli hely a levélatlaszra vagy a kéregképre mutat; a cella közepe sima felület ([ADR-0116](adr/0116-kozos-novenyanyag-levelatlasszal.md)).
- **Évszakok** (M4-01b, [ADR-0079](adr/0079-evszakos-latvany-es-hotakaro.md)): a növények és a terep zöldjeit a shader fordítja az évszak színe felé, árnyalat szerint (a `SeasonLook`, napról napra keverve); a 9–15. palettasor tartalék maradt. Az MVP-ben ez, egy dér- és hóréteg a felfelé néző felületeken, valamint az évszakos színezés és az aranyóra a fényben az évszakos látvány. A lombhullás az MR-05-ben készült el.
- **Irány:** realisztikus látvány ([ADR-0112](adr/0112-realisztikus-latvany-a-pwa-ban-mintajelenettel.md), [REALISM.md](REALISM.md)); a receptek `detail` paramétere és a minőségi fokozatok a részletesség felé is nyitottak.
- **Fajok:** csak szín és arány változik. A hangya színei a játékban egy kis színtáblából jönnek (`src/view3d/crowd/antColors.ts`): testrészenként egy oszlop (test, világos és sötét oldal, láb, szem, csillanás, rágó, ízület), kinézetenként egy sor; a háló a testrészt hordozza, a példány a sort. Új fajhoz így nem kell Blender ([ADR-0017](adr/0017-hangyaszinek-es-csonttabla-adatai.md)).
- **A dolgozó hangya v1 (2026-12-13, a tulajdonos döntése):** „közepes” arányok: kb. 20%-kal nagyobb fej, kb. kétszeres szem csillanással, kerek potroh; „feketésbarna” szín: majdnem fekete enyhe meleg barnával, kicsit világosabb lábakkal és csápokkal.
- **Sima árnyalás a kellékeken** (MR-04); a zsákmányrovarokon az MR-06 óta, a közeli szintjükön barázdákkal és szőrökkel; a héjukat a játék adja rájuk (`insectShells.ts`, [ADR-0118](adr/0118-rovarhejak-es-viz.md)). A részletességi szinteket a generátor `detail` paramétere adja, nem utólagos egyszerűsítés.

## A hangya

### Csontváz

29 csont; a csonttábla 32 helyre van méretezve (a maradék 3 a királynő potrohvégi foglalatának és a szárnyainak: a nyár végi kezdésnél a leszálló királynő szárnyas, és lehullatja a szárnyait).

```
root
└ mesosoma
   ├ head
   │  ├ antenna_scape.L/R → antenna_funiculus.L/R
   │  ├ mandible.L/R
   │  └ socket_mouth                  (cipelt tárgy foglalata)
   ├ gaster                           (a potrohnyél hálója ezen ül; forgáspont a potrohnyél ízületében)
   └ leg_{front,mid,hind}_coxa.L/R → _femur → _tibia   (18 csont; a lábfej a tibia hálójának része)
```

### Részletességi szintek

Az MR-03 óta ([ADR-0115](adr/0115-hangya-alakja-kodbol.md)) a hangya látható hálóját kód építi (`src/view3d/crowd/antMesh.ts`) a `.glb` csontvázára; a recept hálója (1436 / 380 / 120 háromszög) a pipeline szerződéséhez marad.

| Szint | Háromszög | Mikor |
| --- | --- | --- |
| 0 | kb. 33 000, szőrrel | 150 px felett; magas szinten legfeljebb 10, közepesen 6 hangya, alacsonyon egy sem |
| 1 | kb. 7100 | 60 px felett, és a szőrös szintből kimaradók |
| 2 | kb. 1400 | 20 px felett: alap nézet |
| 3 | kb. 350 | Távoli nézet; nem vet árnyékot |

### Animációk

| Klip | Képkocka (30 fps) | Tartalom |
| --- | --- | --- |
| `idle` | 60 | Csápmozgás, potrohbillegés |
| `walk` | 24 | Háromtámaszú járás |
| `carry_walk` | 24 | Járás felemelt fejjel, nyitott rágóval, hátrahúzott csápokkal |
| `dig` | 36 | Három váltakozó elsőláb-kaparás, fejbiccentés és harapás |
| `feed` | 48 | Felemelt test, csápdobolás (szájtól szájig etetés); az M2-02 óta a dajkák is ezzel etetnek, töltik a begyüket, veszik fel és rakják le a fiókákat |
| `rest` | 90 | Leeresztett test és fej, hátrahajtott csápok, lassú potroh-„légzés”, a lábak a földön (szundítás éjjel és a déli pihenőben) |
| `dead` | 2 | Tetem (M2-03), állókép: a hangya a jobb oldalán fekszik, kissé a hátára fordulva; behúzott fej, az áll alá hajtott csápok, zárt rágók, aláhajló potroh, a hashoz húzott, behajlított lábak. A fej és a potroh a talajon nyugszik, és az alul lévő három láb talpa is, így a talajkontaktus szabálya erre a klipre is áll. Mindkét képkocka ugyanaz a póz: egyetlen képkockát a pipeline nem fogad el (két egyforma kulcsot az exportáló STEP animációként ír ki, a csonttábla sütése pedig csak LINEAR-t olvas). A színét deszaturált palettasor adja |
| `lay` | 72 | Csak a királynőnél: a potroh kétszer lefelé hajlik és visszatér (petelerakás); a dolgozó modellje helyette áll |
| `dealate` | 48 | Csak a királynőnél: a szárnyak letörése a leszállás után |
| `tend` | 48 | Levéltetű fejése: csápdobolás a levéltetű potrohán |
| `bite` | 72 | Csak a dolgozónál (M8-19): három harapás kinyíló rágóval, majd hátradőlés és fejrázás, ahogy a falatot letépi |
| `drink` | 72 | Csak a dolgozónál (M8-19): lehajtott fej, szürcsölő bólintások, pumpáló potroh |
| `fight` | 60 | Csak a dolgozónál (M8-26): kétszer hátrafeszül fejrázva, majd újra harap, és a potrohát maga alá hajlítja (savfecskendezés) |
| `struggle` | 54 | Csak a zsákmánynál (M8-26, `anim/throes.py`): rúgó lábak és csavarodó test; a hernyónál és a pajornál szétcsapódó gyűrű |

### A járás generálása

- Az A háromszög a bal első, jobb középső és bal hátsó láb (fázis 0), a B háromszög a többi (fázis 0,5); a talajon töltött idő aránya 0,55.
- Minden lábnak az `AntSpec`-ből jön a semleges talppontja. Egy járásciklus alatt a test 0,6 testhosszt halad (ez a `strideLength`, v1-nél 2,26 mm); a talp a földön ennek a támaszhányadát (0,55), kb. 0,33 testhosszt söpör hátra; az emelés 0,08 testhossz.
- Támaszfázisban a talp egyenletesen hátrafelé mozog (nincs csúszás), lendítő fázisban simítva tér vissza, `h · sin(πu)` emeléssel.
- A csípő (coxa) a talp felé fordul; a comb és a lábszár szögét a koszinusztétel adja (kétcsontos IK), a térd felfelé és kifelé áll.
- A kiegészítő mozgások (csáp, potroh) csak a ciklus egész számú felharmonikusait használják, így a klipek garantáltan hurkolódnak.
- A recept exportálja a lépéshosszt (`strideLength`), így a játék a megtett úttal arányosan lépteti a járásfázist, és a lábak nem csúsznak. A v1 mért értékei: `walk` legalább 3, `idle` legalább 6 láb a földön, 0,00% csúszás.

### Királynő, fiókák, tárgyak

- **Királynő (M2-01, `ant_queen.py`):** a dolgozó csontvázán és klipjein, plusz a `lay` klippel, saját csonttáblával. Az `AntSpec` felülírása a dolgozó léptékében: hosszabb és magasabb tor (a repülőizmok helye), két pár szárnycsonk a tor oldalán, nagy, kerek potroh; a fej és a lábak a dolgozóéi maradnak. Ezt a `scaled()` nagyítja 8,5 mm-re (Lasius niger királynő: 8–9 mm). Háromszögkeret 1800 / 450 / 140, mérve 1580 / 412 / 120; lépéshossz 5,1 mm. A szárnycsonkok csak a 0. és az 1. szinten vannak, a torhoz kötve. A szárnyas királynő és a `dealate` az M10-09-ben jön.
- **Pete, lárva, báb az MR-03 óta:** a játék a `src/view3d/nest/broodShapes.ts` alakjait rajzolja, áteső fényű `SoftMaterial`-lal; az alábbi kellékek a nézegetőé és a rajzkészítőé.
- **Pete, lárva, báb (M2-01, `brood.py`):** csontváz nélküli kellékek a saját `brood.glb` fájljukban, valós méretben egy 4 mm-es dolgozó mellett: a pete kb. 0,5 mm, a kifejlett lárva C alakba görbülve kb. 1,8 mm, a gubó kb. 4 mm, a hátsó végén a lárvakori bél sötét foltjával. A játék szakaszonként egy kupacba sütve rajzolja őket a fiókakamra aljára (`BroodView`), a lárvát a fejlődésével nagyítva ([ADR-0031](adr/0031-fiokak-es-petezes.md)). A lárva enyhe mozgását később a csúcsárnyaló adja.
- **Élő zsákmány (MS-08, `prey_beetle.py`, `prey_nymph.py`, `prey_larva.py`, `prey_caterpillar.py`):** az első három a hangya csontvázán áll, más arányokkal és testtel (`meshgen/insects.py`); a hernyónak saját csontváza, hullámzó járása (`anim/crawl.py`) és `curl` klipje van. Színeik a közös színtábla `prey_*` sorai ([ADR-0065](adr/0065-elo-zsakmany-a-kertben.md)).
- **Farkaspók (MS-11, `prey_spider.py`):** kb. 5,5 mm-es test két résszel, nyolc láb és saját, 29 csontos csontváz (`creature/spider.py`); a járása négylábú csoportokban lép (`anim/scuttle.py`), legalább 4 láb mindig a földön van, csúszás nélkül. A `tend` klipben eszik ([ADR-0067](adr/0067-portyazo-pok-es-riado.md)).
- **Elejtett zsákmány (MS-09, `prey_dead.py`):** öt kellék (`dead_beetle`, `dead_nymph`, `dead_larva`, `dead_caterpillar`, `dead_spider`), a hátukon fekve, behúzott lábakkal. Az élő rovarok adataiból készülnek (`creature/prey.py`, `meshgen/carcass.py`), így a kettő nem térhet el egymástól.
- **Ritka zsákmány (M5-05b, `prey_carabus.py`, `prey_grub.py`, `prey_elater.py`, `prey_rare.py`):** az aranyos futrinka és a pattanóbogár a hangya csontvázán, a szarvasbogár lárvája a hernyóén; a `prey_rare.py` az elejtett példányokat és a csillogó kitint adja ([ADR-0107](adr/0107-ritka-zsakmany-es-harmadik-szint.md)). A paletta élőlény-sorai beteltek, a pattanóbogár ezért a kis futóbogár sorára festett, a játékban saját színt kap.
- **Földgolyó, hulladék, penészfolt:** csontváz nélküli kellékek a közös `props.glb` fájlban.
- **Ételek** (a `props.py` kellékei között): mézharmatcsepp, elhullott légy, magvak (három ibolyamag elaioszómával), kekszmorzsa, almaszelet (az M1-05-ben); később tücsök, gyümölcsdarab, süteménydarab. A méretváltozatok a modell nagyítása (0,75 / 1 / 1,3), a romlott darab az anyag sötétebb másolata ([ADR-0023](adr/0023-veletlen-elelem-es-a-kert-ideje.md)). A fogyást a nézet csökkenő mérettel mutatja: a maradék térfogat köbgyöke, legfeljebb az eredeti 30%-áig (M1-06).
- **Erdei fa és aljzat (M7-03a, `forest_trees.py`, `forest_deadwood.py`, `forest_litter.py`):** négy törzs gyökérzettel (100 mm sugár, 800 mm magas, a keretük a receptben), két rönk, tuskó, két ág, négyféle avar és a fenyőtoboz, a közös `meshgen/wood.py` eszközeivel. A játék a talajra süti őket, és a törzs felső részét 1,8 m-ig nyújtja ([ADR-0108](adr/0108-erdei-modellek.md)). Színeik a paletta 2., 3. és 5. sorában vannak; a 6. sor az M7-03b lombjaié.
- **Bokrok és kis fák (M7-03b, `forest_bushes.py`, `forest_saplings.py`):** öt bokor (50 mm sugár) és négy csemete (300 mm magas), a `meshgen/foliage.py` eszközeivel. A levél nyitott, hajtott lap, a játék mindkét oldalról rajzolja. A termést a paletta 0., 1. és 8–15. sorából kell festeni, magát a növényt a 2–6. sorból: a játék ebből tudja, mit hagyjon el az évszakán kívül ([ADR-0109](adr/0109-bokrok-es-kis-fak.md)).
- **Levéltetű:** kis, csontváz nélküli kellék (`garden_props.py`, `aphid`), a növényszár ülőhelyeire egy hálóba sütve (M1-07). Az enyhe csúcsárnyalós mozgás később jön.
- **Tetem:** a hangya saját modellje a `dead` klippel, külön modell nélkül; a klip a dolgozó és a királynő modelljében is megvan (M2-03). A tetem egyelőre az élő hangya színeit viseli; a fakóbb (deszaturált) palettasor a fajok palettasoraival együtt készül el.

### Asset-ütemezés

| Asset | Lépés |
| --- | --- |
| Paletta, első kellékek (mézharmatcsepp, elhullott rovar, kekszmorzsa, földgolyó, hulladék, kavics) | M0-09 |
| Dolgozó hangya v1 (háló, csontváz, `idle`, `walk`) | M0-10 |
| Kert: kövek, lehullott levelek, kerti növény (pitypang); a terep és a fű TypeScriptben készül | M1-01 |
| Ételek: magvak, almaszelet (a többi már az M0-09-ben elkészült) | M1-05 |
| Levéltetű, `tend`, `carry_walk`, `feed`; a telep növénye a meglévő pitypang, rögzített járólevéllel | M1-07 (a `carry_walk` és a `feed` az M1-06-ból került át) |
| Esőcsepp, pocsolyafolt | M1-09 |
| `rest` | M1-12 |
| Királynő, pete, lárva, báb, `lay` | M2-01 |
| `dead` | M2-03 |
| `dig` | M3-01 |
| Évszakos zöldfordítás, dér- és hóréteg | M4-01b |
| Penészfolt | M10-03 |
| Szárnyas királynő, `dealate` | M10-09 |

## Textúrák

| Textúra | Forrás | Formátum |
| --- | --- | --- |
| Színpaletta | `palette.py` | 128 × 128-as veszteségmentes PNG, 16 × 16 cella (8 px); a 0–7. sor a modelleké (a 7. a fiókáké és a gubóé, M2-01), a 8. a hangya testrészeié (a háló UV-ja ide mutat; a Blender-előnézet innen színez, a játék a színtáblából, és egy teszt őrzi, hogy egyezzenek), a 9–15. a futásidejű sorok (évszak) tartaléka. Legközelebbi szomszéd szűrés, mipmap nélkül, `flipY` nélkül (a tömörítés elrontaná a színcellákat) |
| Levélatlasz, kéregkép (MR-04) | `tools/art/surfaces/{foliage,bark}.py`; a levelek ambientCG CC0 képekből, a kéreg számítva | WebP, a `scans.json` listáján |
| Az égbolt fényképe | `tools/art/surfaces/sky.py` felezi a letöltött képet 512×256-ra (MR-08) | HDR, a `scans.json` listáján |
| Talajszemcse | numpy, periodikus zaj (csempézhető) | 256 × 256, egycsatornás |
| Terepfoltok (föld, fű, avar) | numpy, periodikus zaj (csempézhető) | 256 × 256, keverőmaszk |

A talajt és a terepet nem Blenderből sütjük, mert a procedurális anyagok külön munka nélkül nem csempézhetők, a háló pedig futásidőben változik. KTX2/Basis tömörítésre a szkennelt talajjal sincs szükség (MR-02): a közepes szint 252 MB, a keret 300 MB.

## Futásidejű feldolgozás

- **`optimize.ts`** (gltf-transform): `dedup`, `prune` (az attribútumok és a levélcsomópontok megtartásával), `weld`, `meshopt` 16 bites kvantálással, `high` szinten, 8 bites normálisokkal ([ADR-0155](adr/0155-kisebb-modellfajlok.md)). A visszaalakítás a csomópont transzformációjába kerül; a betöltő ezt lebegőpontos geometriába süti (`extractPropLods`). A hat kellék 199 KB-ról 82 KB-ra (gzip-pel 49 KB-ra) csökken. Draco nincs: a dekódolója nehezebb, és 1 MB alatti geometriánál nem nyerünk vele.
- **`bakeAnim.ts`:** a nyers `.glb` animációiból csonttáblát süt. Csontonként és képkockánként a teljes csontozási transzformációt (az ízület világmátrixa × az inverz kötési mátrix) egységkvaternió (w ≥ 0) + eltolás formában, két texelben tárolja, 30-ról 60 Hz-re újramintavételezve (forgásnál slerp), a hurok záró képkockája nélkül. Kimenet: `anim/ant_worker.<hash>.bin`, kis endiánú félpontos RGBA, szélessége a klipek képkockáinak összege (v1: 120 + 48 = 168, az M8-19-ben 880), magassága 64 sor; kb. 86 KB. A tábla leírása (méret, klipek helye, csontok, foglalatok, lépéshossz) a futásidejű manifestbe kerül, külön `.anim.json` nincs. A szerződés talajkontaktus-ellenőrzése ugyanezt a táblát játssza le, amit a játék rajzol.
- **Csontozott modellek a futásidejű `.glb`-ben:** csak a hálók és a skin maradnak, az animációk kikerülnek (azok a csonttáblában vannak): a hangya 394 KB-ról 130 KB-ra csökken. A meshopt kvantálás a csontozott hálóknál az inverz kötési mátrixokba kerül; a betöltő a nyugalmi pózt csontozva milliméteres, tömeghálót épít a modell normálisaival (`extractCrowdLods`), csúcsonként csontsorral és testrésszel.
- **`codegen.ts`:** `assetIds.gen.ts` a manifestből (`ASSET_KINDS`, `ASSET_GROUPS`), így az asset-azonosítók típusosak. A fájl commitolva van, hogy a típusellenőrzés klónozás után és a CI-ban is működjön.
- **Futásidejű manifest** (`public/assets/manifest.json`): tételenként fajta, URL (vagy `null`, ha a fájl még nincs meg), LOD-csomópontnevek, háromszögszámok és helyettesítő; textúránál a szűrés. Csoportok a nézegetőnek.
- **Gyorsítótárazás:** tartalomhash-es fájlnevek (`models/props.<hash10>.glb`, `tex/palette.<hash10>.png`), a manifest gyorsítótár nélkül töltődik, a PWA előre gyorsítótárazza őket. Az `assets:build` a bemenetek hash-e alapján kihagyja a változatlan optimalizálást, és törli az elavult fájlokat.

## A hangyatömeg rajzolása

A Three.js-ben nincs példányosított, csontozott háló, és 300 külön `SkinnedMesh` CPU-oldalon túl drága. Mivel a hangya merev szelvényekből áll (csúcsonként egy csont), egy egyszerűbb megoldás elég:

- **Geometria:** pozíció, normális, és csúcsonként egy csontsor és egy testrész (a színtábla oszlopa).
- **Csonttábla-textúra:** RGBA16F, legközelebbi szomszéd szűrés, `textureLoad`; x = globális képkocka (a klipek összege), y = csont × 2 (64 sor). Ez a WebGL2-ben is alapfunkció, bővítmény nélkül.
- **Színtábla-textúra:** RGBA16F, 8 testrész × 8 kinézet, lineáris színtérben; a csúcsárnyaló a testrész és a példány kinézet-sora alapján olvassa.
- **Egy rajzolási hívás:** egy `Mesh` + `InstancedBufferGeometry` saját példányattribútumokkal (nem `InstancedMesh`, mert annak a mátrixkezelése a két backend között eltér).
- **TSL csúcsárnyaló:** a `positionNode` ugyanabban a függvényben animál és helyez el, és a normálist is forgatja. Az árnyék-menet ugyanezt a pozíciót kapja, így az animált póz árnyéka külön anyag nélkül helyes.

| Puffer | Attribútum | Tartalom |
| --- | --- | --- |
| `iA` (48 bájt, dinamikus) | `iPosScale` vec4 | Pozíció, egyenletes méretezés |
| | `iQuat` vec4 | Orientáció (fal és mennyezet is) |
| | `iAnim` vec4 | A képkocka, B képkocka, keverési arány, potroh teltsége |
| `iB` (4 bájt) | `iLook` 4 × u8 | Színtábla-sor (faj, kinézet), világosság-szórás, cipelt falat kódja (1 + a teher fajtája: élelem, hulladék, az M2-02 óta fióka; 0: semmi), tartalék |

- **Klipváltás:** 0,15 másodperces áttűnés, CPU-ról vezérelve.
- **Egyediség:** ±7% méret, ±6% világosság, fázis- és sebességeltolás, potrohteltség; így 300 hangya sem tűnik klónnak.
- **Részletességi szint** (M1-11, [ADR-0029](adr/0029-tomeg-es-reszletesseg.md)): a hangya rajzolt hossza szerint négy sáv (150, 60 és 20 px-nél, MR-03; a zsákmányrovaroknál három: 80 és 24 px), 15% hiszterézissel; a szeletnézetben ez a nagyítást, a felszínen a távolságot is követi. Szintenként egy rajzolási hívás; a legtávolabbi szint nem vet árnyékot.
- **Szűrés:** a CPU képkockánként tömöríti a látható példányokat a látógúla alapján, 4 mm ráhagyással, mindkét nézetben; gyorsítófa nem kell.
- **Cipelt tárgy (M1-06, [ADR-0024](adr/0024-gyujtes-es-behordas.md)):**
  - Egy második rajzolási hívás a tömeg saját példánypufferén. Egy 0,6 mm-es, lapított, 20 háromszöges golyó ül a rágók előtt, és a `socket_mouth` csonttal mozog ugyanabból a csonttáblából, CPU-munka nélkül.
  - A színe a cipelt fajtától függ. Aki nem visz semmit, annál egy pontba húzódik.
  - Az M2-02 óta ([ADR-0032](adr/0032-dajkalas-es-munkamegosztas.md)) a dajka által cipelt fióka is így látszik: a pete törtfehér, a lárva krémszínű, a báb (gubó) halvány okker.
  - A rágók elejét a háló adja, így a helyettesítő és a Blender-modell is jó.
- **Begy:** a folyadékot (mézharmat, almalé) nem rajzoljuk tárgyként. A begy teltsége (`iAnim.w`) a potroh csúcsait a derék felől kifelé tolja, keresztben legfeljebb 32%-kal, hosszában 18%-kal.
- **Későbbre:** a `.glb` megtartja a valódi bőrözést, így a játékos hangyája a hangya-módban egy `SkinnedMesh` lehet, a talajhoz igazodó lábakkal.
- **Helyettesítő hangya:** TypeScriptben generált, ellipszoidokból és hasábokból álló hangya (kb. 360 háromszög) ugyanazzal a 32 csontos elrendezéssel és szintetikus csonttáblával (`walk` háromtámaszú járással, `idle`). Ez az M0-05 mérés alanya, és később is tartalék, ha egy asset hiányzik.

## Kert, talaj, fények

- **Terep:** a kertfolt magasságmezőjéből (`GardenGround`, a kézi tervrajzból) rácsháló, csúcsszínnel és csempézhető szemcsével; körülötte a gyep egy ködbe vesző peremként folytatódik.
- **Háttér** (MR-05, [ADR-0117](adr/0117-evszakos-erdo-es-kodbe-veszo-hatter.md)): három sor fatörzs a ködben, shaderből (`HorizonMaterial`), egy nyitott henger belső oldalán. Egy rajzolási hívás.
- **Lomb** (MR-05): levelenkénti szám és szélhajlás a csúcsokon (`leafMarks`); az őszi színt, a hullást, a szelet és az áttetsző takarást a `PlantLife` adja.
- **Fű** ([ADR-0014](adr/0014-kerti-jelenet-es-fu.md)):
  - példányosított fűcsomók (nem egyedi szálak) két rajzolási hívásban; egy csomó 7 hajló szál, szálanként közel 5, távol 3 háromszög (MR-04);
  - a csomó helye, elforgatása, magassága, szélessége, szárazsága és szélfázisa példányadat;
  - a szél a csúcsárnyalóban hajlítja a szálakat, a szálmagasság négyzetével, így a tő helyben marad;
  - a CPU csak a kamera mozdulásakor csomagolja újra a látható csomókat: látógúla-vágás, és 600 mm-en túl a távolsággal arányos ritkítás (legalább 35% marad); a kieső csomók zsugorodva tűnnek el, a megmaradók szélesebbek lesznek;
  - kétoldalas, árnyékot kap, de nem vet;
  - sűrűség a gyepen: alacsony fokozaton 50, közepesen 120, magason 300 csomó/dm².
- **Élelem:** a `FoodView` fajtánként egy friss és egy romlott hálóba süti a darabokat a `GardenDecorView` sütőjével, a terep legalacsonyabb pontjára a darab alatt; csak akkor épít újra, ha az élelem változott (óránként néhányszor).
  - **Körvonal** (M8-19, [ADR-0163](adr/0163-eves-kozelrol.md)): az `assets:build` minden élelemmodell körvonalát a hangya fejmagasságában a `src/content/foodOutlines.gen.ts` fájlba írja, a hangyák ennek a szélére állnak. A gyümölcsök és termések a `FOOD_SUNK_MM` szerint besüppednek, a víz csúcsonként a talajt követi.
- **Növények, kövek, levelek:** kevés, palettaanyagú modell (`garden_props.py`); a `GardenDecorView` assetenként egyetlen összevont hálóba süti az összes helyüket, így a díszlet hét rajzolási hívás. A köveket a tervrajz sugarához méretezi (ugyanezt kerülik a hangyák). A levéltetű-telep növénye a meglévő pitypang ([ADR-0025](adr/0025-leveltetu-telep-es-a-noveny.md)): az első levele a „járólevél”, rögzített hosszal és iránnyal, és a játék a recept állandóiból (`PATH_LEAF_*`, `LEAF_*`, `FLOWER_STALK*`) építi a hangyák útját a levélen és a virágszáron. A `content/blueprints/plantShapes.ts` ugyanezeket a számokat tartja, egy teszt a receptből olvassa ki és veti össze őket. A levéltetű (`aphid`, kb. 2 mm, sötét olajzöld, körtealakú potroh) kellék; az `AphidView` a szár ülőhelyeire egy hálóba süti, háttal a szártól.
- **Szelet háló:** surface nets chunkonként a workerben, 1–2 simító menettel; a határcellák csúcsai a metszetsíkra illeszkednek, így éles, lapos metszet látszik a járatok körvonalával. A szelet teteje a felszíni bejáratnál találkozik a tereppel.
- **Csúcsadatok:** szín = a talajtípus alapszíne, alfa = voxel-környezeti takarás (26 szomszéd alapján); egy 4 × u8 attribútum: talajtípus, mélység a metszetsíktól, lazaság, tartalék.
- **Anyag** (MR-02, [ADR-0114](adr/0114-szkennelt-talaj-az-asset-uton.md)): alapszín × szkennelt föld, a saját átlagszínével elosztva, így a kép csak részletet ad; hozzá normáltérkép és érdesség. A járatok fala simább és világosabb. Közelről apró szemcse is kerül rá, távolról egy szélesebb réteg rejti el a csempézést; az alacsony fokozat és a távoli felszín egyetlen vetítést használ. A nedvesség egy kis textúrából sötétít (×0,62) és enyhe csillogást ad, újrahálózás nélkül; a szelet és a felszín külön mezőt kap.
- **Szkennelt képek:** forrásuk az `assets-src/scans`, a listájuk a `scans.json` (forrás, CC0 licenc, átlagszín). Az `assets:build` hash-elt néven adja ki őket. A levélatlasz forrásai (`leaves_024.webp`, `leaves_030.webp`: ambientCG LeafSet024, LeafSet030, CC0) a rajzoló szkript mellett vannak (`tools/art/surfaces`), a játék nem tölti le őket.
- **Laza szemek** (csak látvány): morzsák és kavicsok a bejárat körül, 42 cm-nél közelebbi kameránál (`CrumbView`); gyökerek és kavicsok a metszetben, amelyek a kiásott földdel eltűnnek (`NestDetails`).
- **Olvashatóság:** a Lasius niger szinte fekete, ezért a járatoknak világosnak kell lenniük. A fő fény kb. 30°-kal tér el a nézési iránytól, a takarás alsó határa 0,55, a járatok belseje enyhe meleg derítést kap, a hangyák pedig peremfényt és szemcsillanást. Szabály: a falak lineáris fénysűrűsége a kirajzolt képen minden napszakban és időjárásban legalább 0,30, a hangyáké legfeljebb 0,08; a `tests/e2e/readability.spec.ts` méri.
- **Időjárás:** az eső és a hó egy-egy réteg áttetsző, a kamera felé forduló szalag a kert fölött (a hó puha, ingó pelyhekkel), az eső a talajon gyűrűket hagy, a csepp és a tócsa átlátszó víz (`WaterMaterial`, MR-06); a nedves terep sötétebb és csillogóbb; hideg hajnalon dér, havazás után a modell hóvastagsága szerint hóréteg kerül a felfelé néző felületekre (a normális alapján, az anyagban), a szelet tetején pedig fehér sáv.
- **Fények** (M1-12, [ADR-0030](adr/0030-napszak-harmat-es-beallitasok.md)): a `gardenDaylight` hat kulcsállás között interpolál a napmagasság szerint (−12°, −4°, 2°, 12°, 35°, 60°): a nap színe és erőssége, az égbolt és a talaj színe, a köd és a háttér fényereje. A nap iránya az évszak és a napidő szerinti valódi irány, de sosem 10° alól.
  - Az időjárás szorzója és árnyalata erre rakódik: borult időben lágyabb, esőben sötétebb, kánikulában melegebb fény.
  - Éjjel holdfény fix irányból (50° magasan, 210° felől) és kék környezeti fény, alsó határral (nap 0,6, égbolt 1,2), hogy a játék éjjel is olvasható maradjon.
  - A `LightingRig` a fényerőt, a színeket és az irányt képkockánként simítja; az árnyék csak akkor rajzolódik újra, ha az irány érezhetően változott.
  - A szelet a saját déli fényét kapja, 1,3-szoros erővel; éjjel legfeljebb 8%-kal halványabban és kissé kékebben, borús időben a nap helyett az égbolt erősebb (MR-01).
  - **Környezeti fény** (MR-01, [ADR-0113](adr/0113-fenykepezett-feny-es-valodi-kepmeres.md)): az égbolt fényének 70%-a egy fényképezett erdei fényből jön (`SkyLight`), a napszak erősségével és árnyalatával; borult időben és éjjel egyenletessé simul.
  - **Árnyék:** a térkép a kamera által látott részre feszül, így közelről is éles.
  - **Harmat:** a fűszálak a csúcsuk felé fényesebbek (érdesség 0,78 → 0,28) és ezüstösebbek, a csúcsok 11%-a csillog.
- **Utóeffektek** (`CinematicPipeline`, MR-01): repedésárnyék, ragyogás és mélységélesség a közepes és a magas szinten; Neutral tónusleképezés mindenhol. A mélységélesség csak 15 cm-nél közelebbi kameránál jön elő, és parancsadás közben kikapcsol (`Lens`).

### Minőségi fokozatok

| Fokozat | Árnyék | Árnyékot vető hangyák | Fű (csomó/dm²) | Élsimítás / DPR | Utóeffektek |
| --- | --- | --- | ---: | --- | --- |
| Magas | 4096, minden képkockában | A két részletesebb szint | 300 | MSAA / ≤ 2 | Mind, a repedésárnyék teljes felbontásban |
| Közepes (alap) | 2048, minden második képkockában | A két részletesebb szint | 120 | MSAA / ≤ 1,5 | Mind, a repedésárnyék fél felbontásban |
| Egyszerű | 1024, minden második képkockában | A két részletesebb szint | 120 | Nincs / ≤ 1 | Nincs |
| Alacsony | Nincs | Nincs | 50 | Nincs / ≤ 1 | Nincs |

Képpontkeret ([ADR-0150](adr/0150-gyenge-gepek.md)): az alacsony és az egyszerű legfeljebb 1,2 millió, a közepes 3,7 millió képpontot rajzol, a magasnál nincs felső határ.

A fokozatot az első indulás a gép megmérésével választja (ADR-0150), vagy a játékos a beállításokban (M1-12); a gépen marad, és újratöltés után érvényes. A fűsűrűségeket az M0-07 mérése rögzítette. Lassú gépen a `PerfGovernor` (MR-07, [ADR-0119](adr/0119-perfgovernor-es-a-minta-torlese.md)) előbb a felbontást veszi vissza 85, majd 70%-ra, aztán az eggyel alacsonyabb fokozat utóeffektjeire vált, nagyon lassú gépen végül 50%-ig megy; a játékos választását nem írja át. Ha a gép újra gyors, előbb a felbontás, aztán az effektek jönnek vissza (MR-08).

## Betöltés a játékban

Az `AssetLoader` Three.js-objektumokat ad vissza, ezért interfészestül a nézetréteghez tartozik (`src/view3d/assets`), és a Three.js-t a `view3d/gfx/three.ts` kapun át éri el.

```ts
interface AssetLoader {
  preload(ids: readonly AssetId[], onProgress?: (p: number) => void): Promise<void>;
  get<I extends AssetId>(id: I): AssetHandle<KindOf<I>>;      // szinkron, soha nem dob hibát
  onChange<I extends AssetId>(id: I, cb: (h: AssetHandle<KindOf<I>>) => void): Unsubscribe;
  retain(id: AssetId): void;
  release(id: AssetId): void;                                  // referenciaszámlálásos felszabadítás
}
// AssetHandle = { status: 'placeholder' | 'ready' | 'failed'; data; version }
// fajták: prop { lods: { geometry, triangles }[], material, size } | texture (M0-09);
//         creature { lods: CrowdMeshData[], boneTable, animation: { walk, idle, strideMm, fps }, size } (M0-10)
```

A `get` mindig ad valamit: ha az asset még nincs kész vagy hiányzik, a `PlaceholderFactory` a manifest adataiból (forma, méret, szín) helyettesítőt épít, a talajra állítva, mint a valódi modellt. Ha a betöltés hibával áll le, az állapot `failed`, a helyettesítő marad, és a konzolra figyelmeztetés kerül. A nézetek az `onChange` jelzésre helyben cserélnek, így ugyanaz a mechanizmus kezeli a hiányzó grafikát, a fokozatos betöltést és a fejlesztés közbeni újratöltést. A közös GPU-erőforrásokat (paletta, csonttáblák) a betöltő birtokolja; egy fájlt, amelyen több kellék osztozik, egyszer tölt le.

A fájlokat egy `AssetSource` adja: a játékban a `HttpAssetSource` (`fetch`, `GLTFLoader` meshopt-dekóderrel, `TextureLoader`, a csonttáblához nyers `binary`), a tesztekben egy memóriabeli hamisítvány. Egy lény csak akkor `ready`, ha a modell és a csonttábla is megjött; ha bármelyik hiányzik, a helyettesítő hangya marad (szintetikus csonttáblával).

## Előnézet és stílus-jóváhagyás

- Az `assets:gen` legfeljebb kb. 15 másodperc alatt képlapot renderel (`assets-src/previews/<id>.png`): tételenként egy sor elölről, oldalról, felülről és háromnegyedes nézetből, a három részletességi szint a háromszögszámmal, és egy valós méretű bélyegkép (32 pixel 8 mm-re, 1× és 3× nagyítva). Az animált assetek klipenként 8 képkockás filmcsíkot is kapnak (M0-10); az állókép (a `dead`) csíkja a pózt járja körbe nyolc nézetből, kicsit magasabbról (M2-03). Claude ezekből ellenőrzi a saját munkáját, mielőtt neked megmutatja.
- **Asset-nézegető** (`/?viewer=<csoport vagy tétel>`): a játék betöltőjével és fényeivel, milliméteres rácson.
  - `/?viewer=props`: egy recept minden kelléke egymás mellett, LOD-váltóval;
  - `/?viewer=pebble`: egy kellék mindhárom részletességi szinten;
  - `&cam=game`: a kert közeli kamerájának távolsága, vagyis valós méret; `&backend=webgl2`: a tartalék backend;
  - kapcsoló a helyettesítőkre, hogy a méretük összevethető legyen a modellel; tételenként az állapot (kész, helyettesítő, hiba), a méret és a háromszögszám.
- `/?viewer=ant_worker`: egy csontozott modell szintjei (hangyánál négy, más állatnál három) egymás mellett, a játék tömegrajzolójával és a sütött csonttáblával. „Áll”: `idle`; „sétál”: körben járnak, és a járásfázis a megtett úttal halad, mint a játékban, így látszik, ha a talp csúszik. Tételenként „közelről” gomb.
- A hangya stílusát ugyanitt hagyod jóvá (`/?viewer=ant_worker`), valós képernyőméretben is (`&cam=game`). Ez az M0-10 lépés kapuja.

## Ha kézzel szeretnél finomítani

Nem kötelező: minden változtatás kérhető szóban is. Ha kedved van Blenderben dolgozni:

1. Nyisd meg a generált fájlt (`assets-src/blend/generated/<id>.blend`), és nézd meg, mit csinált a szkript.
2. Mielőtt módosítasz, futtasd: `pnpm assets:adopt <id>` (vagy csak egy részre: `--part mesh.ant_worker_LOD0`; a részek listáját a parancs kiírja).
3. Az átvett fájlt (`assets-src/blend/adopted/<id>.blend`) szerkeszd; a csontneveket, az origót és a méretarányt hagyd meg.
4. Exportálás: `pnpm assets:export <id>`; a szerződés-ellenőrzés megmondja, ha valami nem stimmel. A `pnpm assets:status` kiírja, melyik rész kié.
5. Hasznos alapok kezdőknek: navigálás, Edit mode, extrude, loop cut, mirror modifier. Low-poly karakterekhez jó kiindulópont Grant Abbitt és Imphenzia YouTube-csatornája.
