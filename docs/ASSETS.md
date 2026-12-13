# Hangyavilág – assetek és renderelés

2026-12-12, a szabadtéri irányhoz igazítva 2026-12-13 · a [PLAN.md](PLAN.md) és az [ARCHITECTURE.md](ARCHITECTURE.md) kiegészítése

A modelleket, csontvázakat, animációkat és textúrákat Claude **Blender-Python szkriptekkel generálja**, és fej nélküli (headless) Blenderrel exportálja. Te megnyithatod és kézzel finomíthatod őket. A kód sosem vár a grafikára: amíg egy modell nincs kész, azonos méretű és szerződésű helyettesítő forma fut.

## Áttekintés

A pipeline két fázisból áll, aszerint, hogy hol futhat:

| Fázis | Hol fut | Bemenet | Kimenet |
| --- | --- | --- | --- |
| 1. Blender | Csak helyben (a CI-ban nincs Blender) | Receptek (`assets-src/recipes/*.py`) | `.blend`, nyers `.glb`, sütött `.png`, előnézeti képlapok |
| 2. Node | Helyben és a CI-ban | Nyers `.glb` és `.png` | Optimalizált `.glb`, animációs csonttábla, futásidejű manifest, `assetIds.gen.ts` |

```mermaid
flowchart LR
  R["Recept (.py)<br/>+ hvart könyvtár"] --> B["Blender 5.3<br/>headless"]
  B --> BL[".blend<br/>(generált vagy átvett)"]
  B --> RAW["nyers .glb, .png<br/>(commitolva)"]
  B --> PV["előnézeti képlap"]
  RAW --> N["Node: optimize,<br/>bake-anim, codegen"]
  N --> PUB["public/assets<br/>+ manifest"]
  PUB --> G["Játék: AssetLoader"]
```

## Blender

- **Verzió:** Blender 5.3, Homebrew-val telepítve (`brew install --cask blender`); a telepítő parancsot te futtatod. Az `assets-src/BLENDER_VERSION` fájl rögzíti a fő- és alverziót (`5.3`), és minden szkript ellenőrzi.
- **Futtatás:** `blender --background --factory-startup --python-exit-code 1 --python <recept> -- <argumentumok>`. A Node-os indító (`tools/assets/blender.ts`) keresi meg a programot: `$BLENDER_BIN`, aztán `/Applications/Blender.app/Contents/MacOS/Blender`, végül a `PATH`.
- **API-érzékeny részek:** a Blender 5.x-ben átalakult az animációs adatszerkezet (action slotok, channelbag), ezért a kulcskockákat író kód egyetlen fájlban (`hvart/anim/writer.py`), az export egy másikban (`hvart/export.py`) van. Egy Blender-frissítésnél csak ezeket kell megnézni.
- **`assets:doctor`:** megkeresi a Blendert, ellenőrzi a verziót, és füsttesztet futtat: egy action slotos animáció, egy 64 × 64-es háttérsütés, egy háttérrenderelés és egy GLB-export. Ez az első parancs, amit a pipeline-ból futtatunk.

## Mappák

```
assets-src/
  BLENDER_VERSION            "5.3"
  manifest.json              assetek: mód, részek tulajdonosa, sourceHash, ujjlenyomatok, keretek
  pipeline/hvart/            közös Python-könyvtár
  recipes/                   ant_worker.py ant_queen.py brood.py props.py food.py garden_props.py
                             plants.py aphid.py backdrop.py textures.py
  blend/generated/           eldobható, mindig újragenerálható (gitignore)
  blend/adopted/             kézzel finomított, átvett fájlok (commitolva)
  raw/                       az 1. fázis kimenete: *.glb, *.png (commitolva)
  previews/                  előnézeti képlapok (commitolva)
tools/assets/                blender.ts build.ts optimize.ts bake-anim.ts validate.ts codegen.ts
public/assets/               a 2. fázis kimenete (gitignore): models/ anim/ tex/ manifest.json
src/view3d/gfx/              az egyetlen hely, ami a three/webgpu és three/tsl modult importálja
tests/assets/                szerződéstesztek a nyers .glb fájlokon
```

### A `hvart` könyvtár

| Modul | Feladata |
| --- | --- |
| `env.py` | Verzióellenőrzés, gyári alaphelyzet, mértékegységek (1 egység = 1 mm), seed, 30 fps |
| `palette.py` | Színhely-nevek → palettacella, `palette.png` írása, `uv_for(slot)` |
| `meshgen/primitives.py` | bmesh-alapú ellipszoid, kapszula, kúpos cső, esztergált forma, `detail` paraméterrel |
| `meshgen/segments.py` | A hangya testrészei (fej, tor, potrohnyél, potroh, lábszelvények, csápok, rágók) |
| `rig.py` | `RigBuilder`: csontok az `AntSpec`-ből, rögzített csontcsavarás, merev (egy csontos) súlyozás, foglalatok |
| `anim/ik.py`, `anim/gait.py`, `anim/clips.py` | Analitikus kétcsontos IK, háromtámaszú járás, klipgenerátorok |
| `anim/writer.py` | Az egyetlen fájl, ami action slotokat és kulcskockákat ír |
| `materials.py`, `bake.py` | Palettaanyag; a háttér és a nagyobb kellékek procedurális anyaga, sütés Cyclesszel CPU-n; csempézhető szemcse- és tereptextúra numpy-val |
| `validate.py`, `export.py` | Szerződés-ellenőrzés, majd rögzített beállítású GLB-export |
| `preview.py`, `manifest.py` | Előnézeti képlapok; hash-ek, ujjlenyomatok, tulajdonosok |

### Parancsok

| Parancs | Fázis | Mit csinál |
| --- | --- | --- |
| `pnpm assets:doctor` | Blender | Verzió és füstteszt (lásd fent) |
| `pnpm assets:gen [id…]` | Blender | Recept → generált `.blend`, nyers kimenet, előnézet, manifest; assetenként külön folyamat |
| `pnpm assets:export <id>` | Blender | Az átvett `.blend` ellenőrzése és exportja |
| `pnpm assets:adopt <id> [--part <rész>]` | mindkettő | Egy asset vagy egy része kézi tulajdonba kerül |
| `pnpm assets:status` | Node | Táblázat: melyik asset generált, átvett, elavult |
| `pnpm assets:build` | Node | Nyers → `public/assets`, animációs tábla, manifest, `assetIds.gen.ts`; a `dev` és a `build` előtt automatikusan fut |
| `pnpm assets:check` | Node (CI) | Elavultság- és szerződéstesztek |

### Reprodukálhatóság és a CI

- Determinisztikus generálás: `--factory-startup`, bmesh- és adat-API a kontextusfüggő `bpy.ops` helyett, assetenként `random.Random(sha(id))`, rögzített létrehozási sorrend, Cycles CPU-n rögzített seeddel, zajszűrő nélkül.
- Az ígéret azonos geometria- és animációs adat (a gltf-transform hash-eli), nem bájtra azonos fájl; a textúrákat tűréssel hasonlítjuk.
- A manifest assetenként tárol egy `sourceHash = sha256(recept + hvart/** + BLENDER_VERSION)` értéket. A CI újraszámolja, és ha eltér, hibával áll meg: „elavult: futtasd a `pnpm assets:gen ant_worker` parancsot”.
- Commitolva: `raw/`, `blend/adopted/`, `previews/`. Nem commitolva: `blend/generated/`, `public/assets/`, `*.blend1`. Git LFS csak akkor kell, ha a bináris fájlok együtt kb. 200 MB fölé nőnek.

## Generált és kézzel finomított assetek

1. **Alapból a recept az igazság.** Ha valamin változtatni szeretnél, elmondod, és a recept paramétereit írom át. Ehhez nem kell semmit átvenni.
2. Generált módban a `blend/generated/` fájl bármikor felülíródik; a fájlban egy `hv_generated` jelölő és egy figyelmeztető szövegblokk is van.
3. Ha kézzel szeretnél dolgozni rajta, az `assets:adopt ant_worker` átmásolja a `blend/adopted/` mappába. Onnantól az `assets:gen` nem írja felül egészben, és az export az átvett fájlból dolgozik.
4. Egy átvett asseten belül minden résznek tulajdonosa van (`script` vagy `hand`): `mesh.LOD0..2`, `rig`, `action.<név>`, `materials`. A szkript csak a saját részeit generálja újra, a tényleges nyugalmi pózból kiindulva, így a procedurális animációk követik a kézzel módosított arányokat.
5. A manifest minden szkript-tulajdonú részhez ujjlenyomatot tárol. Ha egy ilyen rész kézzel megváltozott, a szkript megáll, és megmondja, mit tegyél („vedd át: `--part action.walk`, vagy dobd el a módosítást”). Átvett fájl módosítása előtt mindig időbélyeges biztonsági másolat készül.

## Szerződés

Minden exportált assetnek meg kell felelnie az alábbiaknak. Az export előtt a `validate.py`, utána a `validate.ts` ellenőrzi, így a kézi Blender-export is ellenőrzés alá esik.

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
| Anyag | Egyetlen palettaanyag; kivétel csak a manifestben jelölt sütött textúrás assetek |

## Stílus

- **Aranyos, de anatómiailag helyes:** nagyobb fej, nagy fényes szem, kerek potroh, de valódi testfelépítés: fej, tor (mesosoma), potrohnyél (petiolus), potroh (gaster), hat láb a toron, térdes csáp, rágók.
- **Egyetlen közös színpaletta-textúra** a szereplőkhöz, kellékekhez és növényekhez; a UV-pontok a palettaszínekre kerülnek, így minden modell egy anyagot használ.
- **Évszakok:** a növények és a terep színét évszakos palettasorok adják (tavasz, nyár, ősz, tél), futásidejű keveréssel; az MVP-ben ez és egy dér-, illetve hóréteg az évszakos látvány. A teljes átalakulás (lombhullás, elszáradó szárak) későbbi, külön modellváltozatokkal.
- **Irány:** stilizált low-poly, világos kerti színekkel; később realisztikusabb anyagok és részletesebb modellek felé fejleszthető, ezért a receptek `detail` paramétere és a minőségi fokozatok már most a részletesség felé is nyitottak.
- **Fajok:** csak szín és arány változik; a színek futásidejű palettasorok (TypeScript-konfiguráció), így új fajhoz nem kell Blender.
- **Lapos, low-poly árnyalás;** a részletességi szinteket a generátor `detail` paramétere adja, nem utólagos egyszerűsítés.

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

| Szint | Háromszög | Mikor |
| --- | --- | --- |
| LOD0 | kb. 1400 | Közeli nagyítás, asset-nézegető, később hangya-mód |
| LOD1 | kb. 350 | Alap nézet (közepes nagyítás a felszínen, szeletnézet); a lábak háromoldalú hasábok |
| LOD2 | kb. 100 | Távoli felszíni nézet, ezres tömeg, árnyékvető helyettes |

### Animációk

| Klip | Képkocka (30 fps) | Tartalom |
| --- | --- | --- |
| `idle` | 60 | Csápmozgás, potrohbillegés |
| `walk` | 24 | Háromtámaszú járás |
| `carry_walk` | 24 | Járás felemelt fejjel, nyitott rágóval, hátrahúzott csápokkal |
| `dig` | 36 | Három váltakozó elsőláb-kaparás, fejbiccentés és harapás |
| `feed` | 48 | Felemelt test, csápdobolás (szájtól szájig etetés) |
| `rest` | 60 | Behúzott lábak, lassú potroh-„légzés” (éjszaka) |
| `dead` | 1 | Behúzott lábak (tetem; a színét deszaturált palettasor adja) |
| `lay` | 72 | Csak a királynőnél: potrohhajlítás, petelerakás |
| `dealate` | 48 | Csak a királynőnél: a szárnyak letörése a leszállás után |
| `tend` | 48 | Levéltetű fejése: csápdobolás a levéltetű potrohán |

### A járás generálása

- Az A háromszög a bal első, jobb középső és bal hátsó láb (fázis 0), a B háromszög a többi (fázis 0,5); a talajon töltött idő aránya 0,55.
- Minden lábnak az `AntSpec`-ből jön a semleges talppontja; a lépéshossz 0,35 testhossz, az emelés 0,08 testhossz.
- Támaszfázisban a talp egyenletesen hátrafelé mozog (nincs csúszás), lendítő fázisban simítva tér vissza, `h · sin(πu)` emeléssel.
- A csípő (coxa) a talp felé fordul; a comb és a lábszár szögét a koszinusztétel adja (kétcsontos IK), a térd felfelé és kifelé áll.
- A kiegészítő mozgások (csáp, potroh) csak a ciklus egész számú felharmonikusait használják, így a klipek garantáltan hurkolódnak.
- A recept exportálja a lépéshosszt (`strideLength`), így a játék a megtett úttal arányosan lépteti a járásfázist, és a lábak nem csúsznak.

### Királynő, fiókák, tárgyak

- **Királynő:** az `AntSpec` felülírása (kb. kétszeres méret, nagyobb tor és potroh, szárnycsonkok vagy leszálláskor szárnyak), saját csonttáblával, `lay` és `dealate` klippel.
- **Pete, lárva, báb, földgolyó, hulladék, penészfolt:** csontváz nélküli kellékek egy közös `props.glb` fájlban; a lárva enyhe mozgását a csúcsárnyaló adja.
- **Ételek** (`food.glb`): mézharmatcsepp, elhullott rovarok (tücsök, légy), magvak, gyümölcsdarab; játékos ételmaradék: kekszmorzsa, almaszelet, süteménydarab. A nagy darabok fogyását a nézet több, csökkenő méretű változattal mutatja.
- **Levéltetű:** kis, csontváz nélküli kellék, enyhe csúcsárnyalós mozgással, a növényszáron példányosítva.
- **Tetem:** a dolgozó hangya `dead` klippel és deszaturált palettasorral, külön modell nélkül.

### Asset-ütemezés

| Asset | Lépés |
| --- | --- |
| Paletta, első kellékek (mézharmatcsepp, elhullott rovar, kekszmorzsa, földgolyó, hulladék, kavics) | M0-09 |
| Dolgozó hangya v1 (háló, csontváz, `idle`, `walk`) | M0-10 |
| Kert: tereptextúra, fűcsomók, kövek, lehullott levelek, kerti növény, háttér (sövény, kerítés) | M1-01 |
| Ételek: természetes táplálék és ételmaradék | M1-05 |
| `carry_walk`, `feed` | M1-06 |
| Levéltetű, a telep növénye, `tend` | M1-07 |
| Esőcsepp, pocsolyafolt | M1-09 |
| `rest` | M1-12 |
| Királynő, pete, lárva, báb, `lay` | M2-01 |
| `dead` | M2-03 |
| `dig` | M3-01 |
| Évszakos palettasorok, dér- és hóréteg | M4-01 |
| Penészfolt | M4-04 |
| Szárnyas királynő, `dealate` | M4-05 |

## Textúrák

| Textúra | Forrás | Formátum |
| --- | --- | --- |
| Színpaletta | `palette.py` | Veszteségmentes PNG, legközelebbi szomszéd szűrés, mipmap nélkül (a tömörítés elrontaná a színcellákat) |
| Kerti háttér (sövény, kerítés, ég) | Blender procedurális anyag, Cycles-sütés | WebP, 85-ös minőség |
| Talajszemcse | numpy, periodikus zaj (csempézhető) | 256 × 256, egycsatornás |
| Terepfoltok (föld, fű, avar) | numpy, periodikus zaj (csempézhető) | 256 × 256, keverőmaszk |

A talajt és a terepet nem Blenderből sütjük, mert a procedurális anyagok külön munka nélkül nem csempézhetők, a háló pedig futásidőben változik. KTX2/Basis tömörítésre a kis textúramennyiség (kb. 10 MB videómemória) miatt nincs szükség; az M5 után újra megnézzük.

## Futásidejű feldolgozás

- **`optimize.ts`** (gltf-transform): `dedup`, `prune` (a csontsúlyok megtartásával), `weld`, `meshopt`. Draco nincs: a dekódolója nehezebb, és 1 MB alatti geometriánál nem nyerünk vele.
- **`bake-anim.ts`:** a `.glb` animációiból csonttáblát süt. Bone-frame-enként a teljes csontozási transzformációt kvaternió + eltolás formában (2 texel) tárolja, 30-ról 60 Hz-re újramintavételezve. Kimenet: `ant_worker.anim.bin` (félpontos lebegőpontos számok, kb. 260 KB) és `ant_worker.anim.json` (klipek, csontok, foglalatok, lépéshossz). A CPU ugyanezt a fájlt olvassa, ha egy foglalat helyzetére van szüksége.
- **`codegen.ts`:** `assetIds.gen.ts` a manifestből, így az asset-azonosítók típusosak.
- **Gyorsítótárazás:** tartalomhash-es fájlnevek, futásidejű manifest, a PWA előre gyorsítótárazza őket.

## A hangyatömeg rajzolása

A Three.js-ben nincs példányosított, csontozott háló, és 300 külön `SkinnedMesh` CPU-oldalon túl drága. Mivel a hangya merev szelvényekből áll (csúcsonként egy csont), egy egyszerűbb megoldás elég:

- **Geometria:** pozíció, normális, UV és csúcsonként egy csontindex.
- **Csonttábla-textúra:** RGBA16F, legközelebbi szomszéd szűrés, `textureLoad`; x = globális képkocka (512), y = csont × 2 (64 sor). Ez a WebGL2-ben is alapfunkció, bővítmény nélkül.
- **Egy rajzolási hívás:** egy `Mesh` + `InstancedBufferGeometry` saját példányattribútumokkal (nem `InstancedMesh`, mert annak a mátrixkezelése a két backend között eltér).
- **TSL csúcsárnyaló:** a `positionNode` ugyanabban a függvényben animál és helyez el, és a normálist is forgatja. Az árnyék-menet ugyanezt a pozíciót kapja, így az animált póz árnyéka külön anyag nélkül helyes.

| Puffer | Attribútum | Tartalom |
| --- | --- | --- |
| `iA` (48 bájt, dinamikus) | `iPosScale` vec4 | Pozíció, egyenletes méretezés |
| | `iQuat` vec4 | Orientáció (fal és mennyezet is) |
| | `iAnim` vec4 | A képkocka, B képkocka, keverési arány, potroh teltsége |
| `iB` (4 bájt) | `iLook` 4 × u8 | Palettasor, világosság-szórás, jelzők, tartalék |

- **Klipváltás:** 0,15 másodperces áttűnés, CPU-ról vezérelve.
- **Egyediség:** ±7% méret, ±6% világosság, fázis- és sebességeltolás, potrohteltség; így 300 hangya sem tűnik klónnak.
- **Részletességi szint:** a szeletnézetben minden hangya kb. azonos távolságra van, ezért ott a szint a nagyítástól függ; a perspektivikus felszíni nézetben és a hangya-módban a kamerától mért távolság szerint három sáv van, hiszterézissel.
- **Szűrés:** a CPU képkockánként tömöríti a látható példányokat: a szeletnézetben a kamera metszetsíkra vetített téglalapja, a felszínen a látógúla alapján (egyszerű rácsos előszűréssel); gyorsítófa nem kell.
- **Cipelt tárgy:** a GPU-n köti a `socket_mouth` csonthoz: a tárgy példánya a hordozója attribútumait másolja, és ugyanabból a csonttáblából olvas, így tökéletesen együtt mozog, CPU-munka nélkül.
- **Későbbre:** a `.glb` megtartja a valódi bőrözést, így a játékos hangyája a hangya-módban egy `SkinnedMesh` lehet, a talajhoz igazodó lábakkal.
- **Helyettesítő hangya:** TypeScriptben generált, ellipszoidokból és hasábokból álló hangya (kb. 360 háromszög) ugyanazzal a 32 csontos elrendezéssel és szintetikus csonttáblával (`walk` háromtámaszú járással, `idle`). Ez az M0-05 mérés alanya, és később is tartalék, ha egy asset hiányzik.

## Kert, talaj, fények

- **Terep:** a kertfolt magasságmezőjéből rácsháló, csúcsszínnel és csempézhető terepfoltokkal (föld, fű alatti talaj, avar). A szélét háttérnövényzet és egy elmosott, sütött kerti háttér zárja.
- **Fű** ([ADR-0014](adr/0014-kerti-jelenet-es-fu.md)):
  - példányosított fűcsomók (nem egyedi szálak) egyetlen rajzolási hívásban; egy csomó 7 szál, szálanként 3 háromszög;
  - a csomó helye, elforgatása, magassága, szélessége, szárazsága és szélfázisa példányadat;
  - a szél a csúcsárnyalóban hajlítja a szálakat, a szálmagasság négyzetével, így a tő helyben marad;
  - a CPU csak a kamera mozdulásakor csomagolja újra a látható csomókat: látógúla-vágás, és 600 mm-en túl a távolsággal arányos ritkítás (legalább 35% marad); a kieső csomók zsugorodva tűnnek el, a megmaradók szélesebbek lesznek;
  - kétoldalas, árnyékot kap, de nem vet;
  - sűrűség a gyepen: alacsony fokozaton 50, közepesen 120, magason 300 csomó/dm².
- **Növények, kövek, levelek:** kevés, példányosított, palettaanyagú modell; a levéltetű-telep növénye külön modell, mert a hangyák járnak rajta.
- **Szelet háló:** surface nets chunkonként a workerben, 1–2 simító menettel; a határcellák csúcsai a metszetsíkra illeszkednek, így éles, lapos metszet látszik a járatok körvonalával. A szelet teteje a felszíni bejáratnál találkozik a tereppel.
- **Csúcsadatok:** szín = a talajtípus alapszíne, alfa = voxel-környezeti takarás (26 szomszéd alapján); egy 4 × u8 attribútum: talajtípus, mélység a metszetsíktól, lazaság, tartalék.
- **Anyag:** alapszín × háromsíkú (triplanar) szemcsetextúra (±12%); alacsony fokozaton síkvetítés. A nedvesség egy kis textúrából sötétít (×0,62) és enyhe csillogást ad, újrahálózás nélkül; a szelet és a felszín külön mezőt kap.
- **Olvashatóság:** a Lasius niger szinte fekete, ezért a járatoknak világosnak kell lenniük. A fő fény kb. 30°-kal tér el a nézési iránytól, a takarás alsó határa 0,55, a járatok belseje enyhe meleg derítést kap, a hangyák pedig peremfényt és szemcsillanást. Tesztelhető szabály: a falak fénysűrűsége minden napszakban legalább 0,30, a hangyáké legfeljebb 0,08.
- **Időjárás:** az eső és a hó egyetlen példányosított részecskeréteg a kamera körül; a nedves terep sötétebb és csillogóbb, télen dér- és hóréteg kerül a felfelé néző felületekre (a normális és egy évszakos tényező alapján, az anyagban).
- **Fények:** a `LightingRig` hat napszaki kulcsállás között interpolál (a nap színe, erőssége és iránya az évszak napmagasságával, égbolt-fény, háttérátmenet), 1 Hz-en. Borult időben lágyabb, szórtabb fény. Éjjel holdfény és kék környezeti fény, alsó expozíciós határral, hogy a játék éjjel is olvasható maradjon.
- **Utóeffektek előkészítése:** semleges (Neutral) tónusleképezés az első naptól; a szemcsillanások 1,0 feletti fényességgel készülnek, hogy a későbbi ragyogás-effekt megfogja őket. A „miniatűr” hatás később tilt-shift lesz (képernyő-függőleges szerinti elmosás); a realisztikusabb irányban a felszíni nézet mélységélességet is kaphat.

### Minőségi fokozatok

| Fokozat | Árnyék | Árnyékot vető hangyák | Fű (csomó/dm²) | Élsimítás / DPR |
| --- | --- | --- | ---: | --- |
| Magas | 2048, lágy, minden képkockában | A látható részletességi szint | 300 | MSAA 4 / ≤ 1,5 |
| Közepes (alap) | 1024, 30 Hz | LOD2 helyettes | 120 | MSAA 4 / 1 |
| Alacsony | Nincs; takarás és hassötétítés helyette | Nincs | 50 | Nincs / 0,75–1 |

A fokozatok a fű sűrűségét és a növények részletességét is állítják; a fűsűrűségeket az M0-07 mérése rögzítette. A `PerfGovernor` (M5) 120 képkocka p95 értékét figyeli, és előbb a felbontást, aztán a fokozatot csökkenti.

## Betöltés a játékban

Az `AssetLoader` Three.js-objektumokat ad vissza, ezért interfészestül a nézetréteghez tartozik (`src/view3d/assets`), és a Three.js-t a `view3d/gfx/three.ts` kapun át éri el.

```ts
interface AssetLoader {
  preload(ids: AssetId[], onProgress?: (p: number) => void): Promise<void>;
  get<K extends AssetKind>(id: AssetId<K>): AssetHandle<K>;   // szinkron, soha nem dob hibát
  onChange(id: AssetId, cb: (h: AssetHandle) => void): Unsubscribe;
  retain(id: AssetId): void;
  release(id: AssetId): void;                                  // referenciaszámlálásos felszabadítás
}
// AssetHandle = { status: 'placeholder' | 'ready' | 'failed'; data; version }
// fajták: crowd { lods, animTable, sockets } | prop | static | texture
```

A `get` mindig ad valamit: ha az asset még nincs kész vagy hiányzik, a `PlaceholderFactory` a manifest adataiból (forma, méret, szín) helyettesítőt épít. A nézetek az `onChange` jelzésre helyben cserélnek, így ugyanaz a mechanizmus kezeli a hiányzó grafikát, a fokozatos betöltést és a fejlesztés közbeni újratöltést. A közös GPU-erőforrásokat (paletta, csonttáblák) a betöltő birtokolja.

## Előnézet és stílus-jóváhagyás

- Az `assets:gen` legfeljebb kb. 15 másodperc alatt képlapot renderel: négy nézet, részletességi szintek egymás mellett, egy 32 pixeles, valós méretű bélyegkép és klipenként 8 képkockás filmcsík. Claude ezekből ellenőrzi a saját munkáját, mielőtt neked megmutatja.
- A stílust a játékon belüli **asset-nézegetőben** (`/?viewer=ant_worker`) hagyod jóvá, valós képernyőméretben, a játék fényeivel. Ez az M0-10 lépés kapuja.

## Ha kézzel szeretnél finomítani

Nem kötelező: minden változtatás kérhető szóban is. Ha kedved van Blenderben dolgozni:

1. Nyisd meg a generált fájlt (`assets-src/blend/generated/<id>.blend`), és nézd meg, mit csinált a szkript.
2. Mielőtt módosítasz, futtasd: `pnpm assets:adopt <id>` (vagy csak egy részre: `--part mesh.LOD0`).
3. Az átvett fájlt (`assets-src/blend/adopted/<id>.blend`) szerkeszd; a csontneveket, az origót és a méretarányt hagyd meg.
4. Exportálás: `pnpm assets:export <id>`; a szerződés-ellenőrzés megmondja, ha valami nem stimmel.
5. Hasznos alapok kezdőknek: navigálás, Edit mode, extrude, loop cut, mirror modifier. Low-poly karakterekhez jó kiindulópont Grant Abbitt és Imphenzia YouTube-csatornája.
