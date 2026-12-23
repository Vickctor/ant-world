# ADR-0118: Rovaronként saját kitin, átlátszó víz és eső

- **Állapot:** Elfogadva (MR-06; a tulajdonos átvételével)
- **Dátum:** 2026-12-23

## Kontextus

A zsákmányrovarok az MR-03 után is laposan árnyalt, kevés háromszögű hálók voltak a sima hangyák mellett. Az eső egy képpont széles, átlátszatlan vonalakból állt, a tócsa és az esőcsepp festett szilárd test volt.

## Döntés

- **Marad a Blender-recept, a csontváz és a klip.** A régi két felső részletességi szint lett a középső és a távoli; elé új, 8–22 ezer háromszöges közeli szint került ívelt lábakkal, barázdált szárnyfedővel, gyűrűkkel és szőrökkel (`MeshBuilder.fine`, `groove`, `hairs`). A hangyák módjára a játékban felépített háló nem kellett: a rovarok ritkák, a letöltés kicsi.
- **A játék adja rájuk a héjat betöltéskor** (`insectShells.ts`): testrészenként érdesség és áteső fény, rovaronként fémes csillogás, lakk és pihe. A lapokra festett színek határát itt mossa össze, hogy a folt széle ne legyen lépcsős.
- **Az elejtett példány ugyanaz a háló, ritkábban** (`finest = 2`), mert több is heverhet egyszerre; az anyaga a színpaletta sora szerint más (`surfaceTable`).
- **A víz átlátszó, tükröző anyag** (`WaterMaterial`): laposan nézve az eget mutatja, felülről a talajt; esőben gyűrűk futnak rajta. A valódinál jobban tükröz, hogy a tócsát meg lehessen találni.
- **Az eső keskeny, a kamera felé forduló, áttetsző szalag**, a kamerához közel elhalványul, és a talajon apró gyűrűt hagy. Így a sűrű eső sem takarja el a hangyákat. A cseppek fénye a napszakot követi.
- **A vékony hó foltokban marad meg**, a vastag mindent betakar. Az átázott talaj mélyedéseiben vízhártya csillog.

## Következmények

- A kontaktárnyék (`CinematicPipeline`) a normálisokat átlátszóság szerint keveri, különben az esőcsík sötét résnek látszana.
- A rovarok és az elejtettek nyers modelljei nagyobbak (együtt kb. 6 MB a repóban, a kész `prey_*` fájlok 0,2–0,8 MB).
- Az eső továbbra is csak a tisztás körül hull, a 20 m-es erdő távoli részein nem.
- A harmat a fűszálak hegyén csillogás marad, külön cseppháló nincs.
