# ADR-0085: Finom visszajelzések

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-18
- **Lépés:** M5-02

## Kontextus

A kolónia tettei eddig csak a hírsorban és a hangban (M5-01, [ADR-0084](0084-hang-kodbol.md)) látszottak; a 3D nézetben egy kikelés, egy talált élelem vagy egy kész kamra nyomtalanul történt meg. A terv apró animációkat és hozzájuk tartozó hangokat írt elő.

A tulajdonos döntései (2026-12-18):

- **Hét visszajelzés:** mézharmatcsepp fejéskor, villanás kikeléskor, porfelhő a kész kamránál, felragyogó feromonút, bélyegnyomás a naplóban, csillanás a talált élelemnél, és egy „Kevesebb mozgás” kapcsoló.
- **Új hang nincs:** az M5-01 veszély- és sikerhangja marad; a visszajelzések csak látványt adnak.
- **Erősség:** finom; kicsik, rövidek és halványak, nem takarják el a hangyákat.

## Döntés

- **`SparkleView`** (`view3d/fx`): rögzített készlet low-poly gyöngyből (`IcosahedronGeometry`, átlátszó `MeshBasicNodeMaterial`). A gyöngyök nőnek vagy fogynak, emelkednek és elhalványulnak. Ha a készlet megtelt, a legrégebbi adja át a helyét. Képkockánként nincs allokáció.
  - Egy készlet a kertben (64), egy a fészekszeletben (32), a saját rétegük csoportjában.
  - A gyöngy 120 mm-ig a saját méretén látszik; távolabbról a kamera távolságával nő, legfeljebb háromszorosra, hogy a teljes kert nézetéből se vesszen el.
- **`sparkLook`** (`view3d/fx`): az öt fajta kinézete és élete (`drop`, `glint`, `flash`, `dust`, `trail`), valamint egy tiszta `sparkAt` függvény: gyors beúszás, lassú elhalványulás, egyenletes méretváltozás, lassuló emelkedés.
- **`FeedbackFeed`** (`app/scene`): a portról hallgatja az `AntHatched`, a `FoodFound`, a `DigMarkDone` és a `TrailLaid` eseményt. A helyüket a feliratkozáskor kérdezi le (élelem: `Food`; út: `Trails`), és a következő képkockáig sorba teszi őket; egyszerre legfeljebb 24-et, hogy a 20× gyorsítás se zúdítson sokat.
- **`FeedbackFx`** (`app/scene`): képkockánként átveszi a sort, és elhelyezi a fényeket.
  - **Kikelés:** villanás a kikelt hangya pillanatnyi helyén, a pillanatképből (kertben vagy szeletben, ahol rajzolva van).
  - **Talált élelem:** csillanás a falat fölött, amikor a felderítő hazaviszi a hírt.
  - **Kész kamra:** 12 porszem a jelölés közepéből kifelé és fölfelé, a metszet előtt.
  - **Lerakott út:** a bejárattól az út végéig futó fény, 5 mm-enként egy felragyogás.
  - **Fejés:** eseményt nem igényel; 1,2 másodpercenként egy véletlen, tetvet fejő hangya (`ANT_CLIP_TEND`, a kertben vagy a növényen) fölött csepp emelkedik.
- **A `DigMarkDone` esemény** új mezői az `x` és az `y`: a jelölés közepe a metszeten, rácsvoxelben. A domain csak számot ad; a nézet számítja át milliméterre.
- **Bélyegnyomás:** a naplóban az új bélyegek a megnyitáskor ugyanazzal a `stampDown` animációval nyomódnak le, mint a bélyegértesítőn.
- **Kevesebb mozgás:** a `DeviceSettings.calmMotion` a gépen marad, a mentésbe nem kerül.
  - Bekapcsolva a `FeedbackFeed` nem vesz fel újat, a `FeedbackFx` kiolt minden fényt.
  - A `MotionMark` a dokumentumra `data-motion="calm"` jelet tesz; a stíluslapok ebből kapcsolják ki az animációkat, mint a bélyegnyomást.
  - A böngésző `prefers-reduced-motion` beállítása a bélyegnyomásnál továbbra is érvényes.

## Következmények

- A fények egy átlátszó gyöngykészlet frissítései; a képkocka költsége elhanyagolható, rajzhívásból legfeljebb 96 jön.
- Távollétben nincs visszajelzés: a szimuláció eseményei ilyenkor a távolléti naplóba mennek, nem a buszra, így visszatéréskor sem zúdul a nézetre egy halom fény.
- A véletlen (melyik fejő hangya, a por szórása) csak a nézetben van, a modellt nem érinti.
- A visszajelzések hangja az M5-01 siker- és veszélyhangja; minden fontos hang vizuális párja az M11-03 elfogadási feltétele marad.
- A fények méretei és színei a `sparkLook.ts`-ben, a ritmusuk a `FeedbackFx.ts`-ben hangolható.
