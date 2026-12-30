# ADR-0173: Filmes kinézet kapcsolóval, a mostanival közel azonos terhelésen

- **Állapot:** Elfogadva (a tulajdonos lépésenként, előtte/utána képek alapján)
- **Dátum:** 2026-12-30

## Kontextus

A tulajdonos a 15 másodperces filmhez (`assets-src/cinematic`) hasonló, fotorealisztikus játékot kért, a mostanival azonos terhelés mellett. A film hálói és anyagai egy játékhoz túl nagyok: egy hangya kb. 400 ezer lap.

## Döntés

**A film kinézete a játékmotorban, a `?look=film` kapcsolóval.** Nélküle a játék kinézete nem változik. Hogy mikor legyen ez az alapértelmezett, a tulajdonos dönti el.

- **Kapcsoló:** egyetlen állandó (`FILM`, `view3d/gfx/filmLook.ts`), az oldal betöltésekor dől el. A másik kinézet anyagai így el sem készülnek, és a képkockán nincs elágazás.
- **Hangya és királynő:** a film szobrából sütött, négy részletességi szintű háló (`public/film/ant.bin`, 0,3 MB). Ha nem töltődik le, a megszokott hangya látszik.
- **Talaj:** két CC0 szkennelt föld (Poly Haven: `brown_mud_dry`, `excavated_soil_wall`). A meredek falakra abból az egy-két irányból kerül a minta, amerre a felület néz: nem nyúlik meg, és kevesebb olvasással jár.
- **Növények:** erezett, foltos levelek, barna avar, a közeli leveleken domborzat (`filmLeaf.ts`).
- **Fény:** derült időben alacsonyabb, erősebb, melegebb nap; felhő alatt és éjjel a kitöltő fény nem gyengébb a megszokottnál, hogy a hangyák látszódjanak (`filmDaylight.ts`).
- **Fészek:** a szeleten túl is föld látszik a kép széléig, fölötte a kert életlen sávja. A külső föld olcsóbb, saját anyagot kap, árnyék nélkül.

## Következmények

Mért képkockaidő (közepes szint, WebGPU, 1080p, 300 hangya, a tulajdonos gépén, váltott sorrendben, három kör legjobbja):

| Nézet | Megszokott | Filmes | Eltérés |
| --- | --- | --- | --- |
| Tisztás | 5,89 ms | 5,66 ms | −4% |
| Bejárat közelről | 4,76 ms | 4,91 ms | +3% |
| 2 méteres erdő | 5,00 ms | 5,32 ms | +6% |
| Fészek egészben | 1,28 ms | 1,51 ms | +18% |
| Fészek közelről | 2,21 ms | 2,27 ms | +3% |

- **A fészek többletét a tulajdonos elfogadta:** a megszokott kinézetben a szelet körül üres háttér van, a filmesben föld. Így is ez a legolcsóbb nézet.
- A filmes kinézet külön 2,2 MB letöltés, csak a kapcsolóval. A fájljai a `public/film` alatt vannak, nem az asset-pipeline-ban, és kapcsolat nélkül nem biztos, hogy elérhetők. Ha ez lesz az alapértelmezett, a pipeline-ba kell kerülniük.
- Amíg két kinézet van, a fényt, talajt vagy növényt érintő változást mindkettőben meg kell nézni (`assets-src/cinematic/compare.cjs`).
- Nem mértük: a hangyaszem-nézeteket, az alacsony és a magas szintet, a WebGL 2-t és a gyenge gépeket.

## Elvetett lehetőségek

- **A film hálói közvetlenül a játékban:** nagyságrendekkel túl sok lap.
- **Kapcsoló a beállításokban, futás közben:** minden anyagot kétszer kellene elkészíteni és memóriában tartani.
- **Egyszerűbb (Phong) fény a fészek külső földjén:** +18% helyett kb. +10% lenne, de nem kapja meg az égbolt fényképezett fényét, ezért látható varratot hagyna.
