# ADR-0019: A kert tervrajzból, sütött kerti háttér, nézetváltás kameraúttal

- **Állapot:** Elfogadva (M1-01)
- **Dátum:** 2026-12-13

## Kontextus

Az M1-01 a mérőjelenetből ([ADR-0014](0014-kerti-jelenet-es-fu.md), [ADR-0015](0015-voxel-halo-es-navigacio.md)) a játék első valódi jelenetét építi meg. Ehhez kell a kertfolt (terep, fű, kövek, levelek, egy kerti növény, bejárat, a szemétdomb helye), a szelet az előre kiásott fészekkel, a két kamera, a nézetváltás és a kerti háttér. Öt kérdésben kellett dönteni:

1. Honnan jön a kert: kézi tervrajzból vagy seedelt generálásból?
2. Mi zárja le a kertet, hogy ne lehessen „elveszni”, és ne látsszon üresség?
3. Hogyan vált a játékos a kert és a fészek között, és mit csinál közben a kamera?
4. Mi lesz a régi mentésekkel, amelyekben még nincs fészek?
5. Hogyan fér el a 3D nézet a játék indulásában: csomagméret, első képkocka, tesztek?

## Döntés

### A kert kézzel komponált tervrajz

- A `content/blueprints/gardenPatch.ts` minden játékban ugyanaz, seed nélkül. Tartalma: a domborzat néhány szinuszos tagja, a gyep hullámos széle, a bejárat kráterszerű kupaca a lyukkal, a szemétdomb helye, 8 kő, 10 levél és egy pitypang.
- A `domain/world/GardenGround` építi belőle a `SurfaceTerrain` magasságmezőjét és a borítás függvényeit (`lawn`, `mound`, `hole`). A kövek és a növény `GroundObstacle`, ezeket a hangyák kikerülik. A fű a tervrajz saját seedjével szóródik, így a gyep is mindig ugyanaz.
- A mérőjelenet szintetikus terepe megszűnt: a `/?spike=garden` is ezt a kertet mutatja.
- A fészekszelet kamráinak célja van (`brood`, `store`, vagy nincs). A `domain/world/Zone` ebből számolja a zónákat: az induló fészekben van fiókakamra (mélyen, 104 mm-en) és készletkamra (a bejárat közelében). Az M1-02 királynője a fiókakamrába kerül.

### Kerti kellékek egy recepttel

- A `garden_props.py` recept tartalma:
  - három kő: kerek, lapos, mohás;
  - három lehullott levél: tölgy, nyír, juhar;
  - a pitypang: tőlevélrózsa, virágzó és termős szár.
- Mindegyik három részletességi szinttel készül; a pitypang 1354 / 650 / 262 háromszög.
- Új palettacellák is kellettek: moha, levélszínek, növényzöld, pitypangsárga. A vékony lemezekhez (levelek) új `MeshBuilder.slab` primitív készült.
- A `GardenDecorView` minden assetet egyetlen összevont hálóba süt az összes helyével. Így a kert díszlete hét rajzolási hívás. A háló újraépül, amikor az asset megérkezik; addig a helyettesítő látszik.
- A kövek a tervrajz sugarához igazodnak, és ugyanezt a sugarat kerülik ki a hangyák. A levelek és a növény a modellezett méretükben jelennek meg.

### Sütött háttér, messze és ködben

- A `backdrop.py` egy 3,6 × 1,8 m-es sávot renderel ortografikusan, Cycles CPU-val:
  - sövény, előtte fa léckerítés;
  - a sáv alján gyep, felül ég.
- A kép 1024 × 512 px. A sáv x irányban körbeérő elmosást kap, hogy a széle varrat nélkül illeszkedjen, és 85-ös minőségű WebP-be kerül (19 KB).
- A pipeline mostantól WebP textúrát is ad (`ctx.texture(..., extension=".webp")`); a szerződés a WebP fejlécéből olvassa a méretet.
- A játékban a háttér egy nyitott henger belső oldala:
  - 6 m sugarú, a sáv tízszer fut körbe, így nagyjából valós méretű;
  - fény nélkül jelenik meg, és ugyanaz a köd fedi, mint a földet: 1,5 m-től 14 m-ig;
  - a gyep alja a henger aljáig ér.
- A legtávolabbi kamera is jóval belül marad a hengeren.

### Nézetváltás kameraúttal, nagyítással vagy gombbal

- A `ViewSwitcher` két, egyenként 0,55 s-os, lágyított szakaszban vált:
  - **Kertből a fészekbe:** a kamera lebukik a bejáratra (a legkisebb távolságra, szinte függőlegesen), ott vált, majd a szeletben az aknatető közelből indul, és kihúzódik a teljes szeletre.
  - **Visszafelé:** ugyanez fordítva. A kert oda tér vissza, ahonnan a játékos elment, legalább 160 mm-re a földtől.
- Váltás közben a gesztusok várnak.
- A `CameraDirector` a nagyítást viszi át a két nézet között:
  - a bejárattól 90 mm-en belül, 260 mm-nél közelebbről a ránagyítás lépésenként 30%-kal a bejárat felé húzza a nézetet;
  - a legkisebb távolságon, a bejárat fölött, még két görgetés levisz a fészekbe;
  - a szeletben a teljes szelet után még két kifelé görgetés visz vissza.
- Gombbal is lehet váltani: a HUD „Le a fészekbe” / „Fel a kertbe” gombja a `SceneViews` porton, a `ViewController`-en és a `ViewPresenter`-en át éri el a jelenetet.
- **Nem lehet elveszni:**
  - a kert kamerájának célpontja a folton belül marad, a távolsága 40 és 1100 mm, a dőlése 0,2 és 1,45 rad között;
  - a szelet kamerája a szeleten belül marad, legfeljebb ötszörösre nagyít, és legfeljebb 30°-ot dől;
  - a háttér túl van a legtávolabbi kamerán.

### Régi mentések

Egy M1-01 előtti mentésben `nest: null` van. Betöltéskor a `GameContainer` az induló fészket építi bele a tervrajzból; a következő mentés már tartalmazza. A mentés sémája nem változik, ezért nem kell új verzió vagy migráció.

### A 3D nézet az indulásban

- A jelenetet az `app/scene` mappa rakja össze:
  - `GameScene`: a kert, a szelet és a váltás;
  - `GameView`: a renderer, az assetbetöltő és a hálózó worker;
  - `GameCanvas`: a React-gazda;
  - `CameraInput`: az egérkezelés, közös a mérőjelenettel és a nézegetővel.
- A 3D nézet külön darabban töltődik, a fülzárral és a mentés betöltésével párhuzamosan. Az induló JS 93 KB gzip-pel; a three.js-darab 232 KB, és csak utána jön.
- A játékciklus a 3D nézet bemelegítése után indul: anyagfordítás (`compileAsync`) és egy első kép, legfeljebb 8 másodperc várakozással. Különben a bemelegítés hosszú képkockáját a `TimeKeeper` távollétnek számolná.
- A `?debug&scene=off` a 3D nézet nélkül indít. Az időzítést mérő e2e tesztek ezt használják, mert fej nélküli Chromiumban a szoftveres renderelés lelassítja a ciklust. A 3D nézetet külön teszt fedi le (`game.spec.ts`, `?backend=webgl2`).

## Következmények

- Minden játékos ugyanazt a kertet kapja; a változatosságot az évszakok, az időjárás és a kolónia hozza. A kert módosítása a tervrajz módosítása.
- Amíg a kert nincs mentve, a tervrajz szabadon változhat. Az M2-04 elmenti a felszín magasságmezőjét; onnantól egy tervrajzváltozás csak az új játékokat érinti.
- A háttér kép, nem modell, ezért a napszak és az évszak színezése (M1-12, M4-01) a háttér anyagába kerül majd, a fénykulcsokhoz igazítva.
- Az első váltás a szeletre lefordítja a talaj anyagát; ez lassú gépen egy hosszabb képkocka.
- Az időzítési e2e tesztek a 3D nézet nélkül futnak. A 3D teljesítményét továbbra is a `pnpm test:perf` méri, valódi GPU-n.

## Elvetett lehetőségek

- **Seedelt, minden játékban más kert:** nehezebben tervezhető és tesztelhető, és a játékosok nem beszélhetnek ugyanarról a kertről. A kézzel komponált folt kis munkával jobban néz ki.
- **3D sövény- és kerítésmodell:** több háromszög, rajzolási hívás és árnyék egy olyan tárgyért, amelyhez a kamera sosem ér oda. A sütött kép elég.
- **Közeli háttér (2,3 m, négyszer körbe):** a kerítés óriásinak tűnt, és alacsony kameránál a teljes képet kitöltötte.
- **Azonnali váltás (a mérőjelenet módja):** a játékos nem követi, hol van. A kameraút megmutatja, hogy a szelet a bejárat alatt van.
- **Csak gombbal váltani:** a mérföldkő a bejáratra nagyítást kérte, és ez a természetes mozdulat. A gomb a felfedezhetőségért maradt mellette.
- **A three.js az induló csomagban:** 357 KB gzip a HUD előtt.
