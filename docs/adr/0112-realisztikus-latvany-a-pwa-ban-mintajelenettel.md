# ADR-0112: Realisztikus látvány a PWA-ban, előbb egy mintajelenettel

- **Állapot:** Elfogadva (a tulajdonos a mintajelenet alapján: maradjon a three.js, és az egész játék kapja meg ezt a látványt)
- **Dátum:** 2026-12-22

## Kontextus

A tulajdonos fotorealisztikus, nem akadó játékot szeretne, átlagos vagy kicsit erősebb gépekre. Az [ADR-0111](0111-unreal-nezet-a-meglevo-mag-folott.md) ezt új Unreal-nézettel érné el, ami a teljes megjelenítés és felület újraírása. A webes változat megtartásával a játék végig játszható marad, és később Electronnal Steamre is csomagolható.

Kérdés volt, hogy a böngészős 3D elég szép tud-e lenni. Ezt leírásból nem lehet eldönteni, csak képből.

## Döntés

**Maradunk a PWA-nál, és egy mintajelenet mutatja meg az elérhető látványt.** A tulajdonosnak tetszett, ezért a játék nézete lépésenként erre áll át, a [REALISM.md](../REALISM.md) terve szerint. Az Unreal-változat (ADR-0111) elvetve.

- **Hol:** `/?sample=realistic`, saját csomagrészben; a játék nem tölti be. Kapcsolók: `&view=section|garden|nest|ant|queen`, `&quality=low|medium|high`, `&backend=webgl2`, `&freeze=<másodperc>`.
- **Mi van benne:** kettévágott kertfolt kamrákkal, 49 hangya (a királynővel), peték, lárvák, bábok, fű, avar, gyökerek. A jelenet kézzel beállított, a szimulációhoz nem kapcsolódik.
- **Geometria:** TypeScriptben, induláskor készül, Blender nélkül. A hangya 18 merev részből áll, részenként egy példányosított rajzolással.
- **Felületek és fény:** szkennelt, CC0 licencű textúrák és egy fényképezett erdei fény ([források](../../assets-src/scans/scans.json)), együtt kb. 3,5 MB. Licencköteles (Megascans) anyag nem kerül a publikus repóba.
- **Képfeldolgozás:** a `CinematicPipeline` repedésárnyékot, mélységélességet, enyhe ragyogást és sötétedő képszélt ad. Az alacsony szinten ezek kimaradnak.
- **Részletesség:** legfeljebb 10 közeli hangya szőrös és részletes, a többi egyszerűsített. Közepes szinten így 2,7–3,2 millió háromszög jut egy képkockára, az árnyékkal együtt (a szintek nélkül 7,5–8,5 millió volt).

## Következmények

- Az új látvány gyűjtőágon készül, és egyszerre élesedik: a játékosok átmenetileg sem látnak kevert kinézetet.
- A sebességet valódi GPU-n még nem mértük: a fejlesztés felhőgépen, szoftveres rajzolással folyt. Átlagos gépen, a képernyő alján látható képkockaszámmal kell megnézni.
- Az átálláshoz még kell: az élő modell voxeltalaja ezzel az anyaggal, 300–500 hangya, évszakok, időjárás, a kellékek és az ellenfelek új modelljei. Ezek lépései a [REALISM.md](../REALISM.md)-ben vannak.
- A séta végén a hangyák az út elejére ugranak vissza; a mintában ez elfogadott.
- A low-poly stílus helyére a [PLAN.md](../PLAN.md)-ben a realisztikus kerül. A közepes minőség célgépe az átlagos játékos PC; az integrált grafikás laptopé az alacsony szint.

## Elvetett lehetőségek

- **Azonnali Unreal-átállás:** hónapokig nem lenne játszható változat, és a böngészős terjesztés elveszne.
- **A teljes játék átalakítása minta nélkül:** sok munka menne el, mielőtt kiderül, tetszik-e az irány.
