# ADR-0011: Szabadtéri színtér – kertfolt és fészekszelet

- **Állapot:** Elfogadva (a szelet méretét és a felszíni rácsot rögzítette: [ADR-0015](0015-voxel-halo-es-navigacio.md))
- **Dátum:** 2026-12-13

## Kontextus

Az eredeti terv egy íróasztalon álló üvegfarm volt, kémcsöves alapítással és költözéssel. Az M0-05 mérőjelenete után a tulajdonos úgy döntött, hogy ez a színtér nem elég vonzó: a kolónia éljen a szabadban, a földön, a növények és a nagy ételdarabok között.

Közben a már meghozott döntések nagy része továbbra is érvényes:

- voxeltalaj NPC-ásással ([ADR-0004](0004-voxel-talaj-az-mvp-tol.md));
- a csonttáblás hangyatömeg;
- a renderer és a 3D réteg ([ADR-0007](0007-renderer-es-3d-reteg.md));
- a célgép és az asztali böngésző.

A kérdés az volt, hogyan látszódjon a földfelszín és a föld alatti fészek egyszerre úgy, hogy a meglévő tervből minél több megmaradjon.

## Döntés

- **Kertfolt:**
  - kb. 50 × 50 cm a gyep szélén, a fészekbejárat körül;
  - fű, kövek, lehullott levelek, csupasz földfoltok, egy-két kerti növény.
  - Ez a fekete kertihangya (Lasius niger) valódi élőhelye.
- **Két nézet:**
  - **Felszín (fő nézet):** mozgatható, nagyítható, korlátozottan forgatható kamera a kertfolt fölött.
  - **Fészekszelet:** egy vékony, függőleges talajszelet a bejárat alatt, szemből nézve, mint egy üveg nélküli hangyafarm. Gombbal vagy a bejáratra nagyítva lehet átváltani; az átmenet kameramozgás.
- **Világmodell:**
  - a felszín magasságmező, saját felszíni navigációs ráccsal;
  - a fészek a meglévő voxeles `Habitat` (szelet);
  - a növényszárak rövid navigációs láncok;
  - a régiókat `Portal`-ok kötik össze (a bejárat, a szár töve).
- **Kimarad:**
  - az üvegfarm, a kémcső és a költözés;
  - az íróasztal és a szoba;
  - az aréna, az itató és a fészeknedvesítés mint tárgy.
- **Platform és kamera:** asztali böngésző marad. A felszíni kamera új (`GardenCameraRig`). A szeletnézet kamerája a régi farmkamera (szemből, ±30° billentés).
- **Stílus:** stilizált low-poly, világos kerti színekkel. Később realisztikusabb irányba fejleszthető, a minőségi fokozatok és az anyagok cseréjével.

## Következmények

- A voxeles talajmodell, a hálózás, a falon-mennyezeten járás és a fészeképítész terve a szeletre változatlanul érvényes (a szelet mérete a régi farméhoz hasonló). Az építész invariánsa „minden üreg az elülső üveghez ér” helyett „minden üreg a metszetsíkhoz ér”.
- **Új munka:**
  - felszíni terep és növényzet;
  - két kamera és a nézetváltás;
  - régiókon átívelő navigáció;
  - a kiásott föld kráterszerű kupacként a felszínre kerül (a magasságmező változik).
- **Teljesítmény:** a felszín új költséget hoz (fű, nagyobb terep, távolabbi kamera, perspektivikus részletességi szintek). Az M0-07 egy szabadtéri mérőjelenettel újraméri az [ADR-0007](0007-renderer-es-3d-reteg.md) feltételeit.
- **A meglévő kódból:**
  - a `GLASS_FARM` tervrajz és a farmos `HabitatView` csak a mérőjelenetet szolgálja;
  - a tömeganyag, a talajanyag, a fénykészlet és a jelenetgyökér újrahasznosul.
- **Későbbi bővítések** ugyanarra a mechanizmusra épülnek: új kertrészek, a rivális kolónia területe.

## Elvetett lehetőségek

- **Diorama-tömb** (fölül felszín, elöl metszet egy nézetben): egyszerre mindent mutat, de kevésbé hat „igazi szabadnak”.
- **Csak felszín**, a fészek belseje csak adatként: kimaradna az ásás látványa, és az ADR-0004 nagy része értelmét vesztené.
- **Valódi 3D föld alatti fészek:** sokkal nehezebb kamera, kijelölés, navigáció és építész, többszörös memóriaigénnyel.
- **Gipsz-formikárium** (előre kifaragott kamrák, külön aréna csövekkel): a hangyák nem ásnának, és megmaradna a „hangyatartás” keret, amit a tulajdonos nem kért.
