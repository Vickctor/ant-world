# ADR-0017: Hangyaszínek színtáblából, csonttábla-adatok a manifestben, részenkénti átvétel

- **Állapot:** Elfogadva (M0-10)
- **Dátum:** 2026-12-13

## Kontextus

Az M0-10 elkészítette a dolgozó hangya első szkriptelt változatát: `AntSpec`, csontváz, három részletességi szint, `idle` és `walk` klip, valamint a sütött csonttábla, amit a tömegrajzoló olvas. Közben négy ponton kellett eltérni az [ASSETS.md](../ASSETS.md) korábbi tervétől, vagy pontosítani kellett:

1. **Fajszín.** A terv szerint a faj színe egy futásidejű palettasor (a `palette.png` 8–15. sora). A hangyának viszont nyolc külön színe van (test, világos és sötét oldal, láb, szem, csillanás, rágó, ízület). Ha ezeket palettasorként kezelnénk, minden fajhoz új palettát kellene sütni, és a palettát a Blendernek kellene ismernie.
2. **A csonttábla leírása.** A terv külön `ant_worker.anim.json` fájlt írt (klipek, csontok, foglalatok, lépéshossz) a `.bin` mellé. A futásidejű manifest már tételenként leírja az asseteket, és a betöltő onnan indul.
3. **Animációk a futásidejű `.glb`-ben.** A klipek a csonttáblába kerülnek. A `.glb`-ben hagyva csak a letöltést növelnék.
4. **Kézi finomítás.** Az `assets:adopt` és az `assets:export` az M0-09-ből került ide. Azt kellett eldönteni, mi egy „rész”, és hogyan véd a pipeline a kézi munka felülírása ellen.

### Mért adatok

- **Generálás:** a hangya generálása Blender 5.3.1-gyel 1,5–4,6 s, az előnézettel együtt. Három futás bájtra azonos `ant_worker.glb`-t ad.
- **Háromszögek:** 1436 / 380 / 120. A `walk` klipben legalább 3, az `idle`-ben legalább 6 láb van a földön, a csúszás 0,00%.
- **Fájlméret:** a nyers `.glb` 394 KB. A futásidejű `.glb` animációk nélkül, meshopt-tal 130 KB. A csonttábla (168 × 64 texel, félpontos RGBA) 86 KB.
- **Átvétel kipróbálva:** átvétel egy részre, export, a szkript részeinek újragenerálása, majd egy kézzel módosított, szkript tulajdonú klip. Az első három bájtra azonos `.glb`-t ad. Az utolsónál a pipeline megáll, és a javító parancsot írja ki.

## Döntés

- **Színtábla.**
  - A hangya színei egy kis RGBA16F textúrából jönnek (`src/view3d/crowd/antColors.ts`): 8 testrész × 8 kinézet, lineáris színtérben.
  - A háló csúcsonként a testrészt hordozza. Ezt a betöltő a palettás UV-ból olvassa ki: a 8. palettasor oszlopa.
  - A példány `iLook.x` bájtja adja a kinézet sorát.
  - Új fajhoz vagy kinézethez (tetem, királynő) új sor kell, Blender nem.
  - A `palette.py` 8. sora ugyanazokat a színeket tartalmazza, hogy a Blender-előnézet a játékbeli színt mutassa. Egy teszt ellenőrzi, hogy a kettő egyezik.
  - A 9–15. palettasor az évszakos sorok tartaléka marad.
- **Csonttábla-adatok a manifestben.**
  - A futásidejű manifest `creature` bejegyzése tartalmazza a tábla méretét, a klipek helyét, a csontokat, a foglalatokat és a lépéshosszt. Külön `.anim.json` nincs.
  - A táblát a `tools/assets/bakeAnim.ts` süti a nyers `.glb` animációiból: csontonként egy kvaternió és egy eltolás, 60 Hz-en, a hurok záró képkockája nélkül.
  - A szerződés talajkontaktus-ellenőrzése ugyanezt a táblát játssza le, amit a játék rajzol.
- **Animációk nélküli futásidejű `.glb`.**
  - Az optimalizáló a csontozott modellből eltávolítja az animációkat; a hálók és a skin maradnak.
  - A nyers `.glb` a klipekkel együtt commitolva marad. A későbbi `SkinnedMesh` (hangya-mód) onnan vagy egy külön futásidejű változatból jöhet.
- **Részenkénti átvétel.**
  - A részek: `mesh.<objektum>` szintenként, `rig`, `action.<klip>` és `materials`; a kellékeknél csak a hálók és az anyagok.
  - A manifest részenként tárolja a tulajdonost (`script` vagy `hand`) és az utolsó ujjlenyomatot. Az ujjlenyomat sha256, a lebegőpontos értékek 1e-5-re kerekítve.
  - A szkript csak a saját részeit generálja újra, a klipeket a csontváz tényleges nyugalmi pózából.
  - Ha egy szkript tulajdonú rész kézzel megváltozott, a pipeline megáll.
  - Mielőtt a pipeline egy átvett fájlt ment, időbélyeges másolat készül a gitignore-olt `assets-src/blend/backup/` mappába.
  - Egy új rész, amit a recept az átvétel óta kapott, a szkripté.

## Következmények

- **Új faj és tetem:** egy színtáblasor, kódból, assetmunka nélkül. A színtábla jelenleg 8 sor; ha több kinézet kell, a magasság nő, a formátum nem változik.
- **Kétféle színforrás:** a hangya színe a játékban és a Blenderben két helyen van leírva. A teszt őrzi az egyezésüket, de egy színváltoztatás mindkét fájlt érinti.
- **Testrész az UV-ból:** a betöltő csak a 8. sor oszlopát ismeri testrésznek, minden más UV a „test” részre esik. Egy kézzel átfestett háló is helyes testrészt kap, ha a 8. sor celláit használja.
- **A csonttábla mérete:** a tábla szélessége a klipekkel nő. A dolgozó tervezett hét klipje (`idle`, `walk`, `carry_walk`, `dig`, `feed`, `rest`, `dead`) 60 Hz-en 506 képkocka, épp az 512-es keret alatt. A `tend` (M1-07) már túllépi. Akkor vagy a keretet emeljük (a WebGL2 legalább 2048 texel széles textúrát enged), vagy a lassú klipeket 30 Hz-en tároljuk; ezt az M1-07 dönti el.
- **Kevesebb ellenőrzési út:** a manifest egyetlen forrás, ezért a betöltőnek és a `bakeAnim`-nak nincs mit egyeztetnie egy külön JSON-nal.
- **Az átvétel ára:** egy átvett assetnél a `sourceHash` csak a szkript részeinek frissességét jelzi. A kézi részekért a tulajdonos felel; a szerződés-ellenőrzés így is lefut rájuk.
- **Teszt Blender nélkül:** az átvétel Node-oldali logikáját álfuttatóval tesztelik. A Blender-oldali utat kézzel próbáltuk ki, és a PR-ben szerepel.

## Elvetett lehetőségek

- **Palettasor fajonként:** minden fajhoz a teljes palettát újra kellene sütni, vagy a testrészeket több sorba szétszórni. A testrész→szín leképezés így is kódban élne.
- **Csúcsszín a hálóban:** a szín beégne a modellbe, és új fajhoz új modell kellene.
- **Külön `.anim.json`:** még egy fájl, amit le kell tölteni, gyorsítótárazni és egyeztetni, miközben a manifest úgyis tételenként leírja az asseteket.
- **Egész fájlos átvétel részek nélkül:** egyszerűbb, de akkor a szkript a kézzel finomított háló mellett sem tudná újragenerálni a klipeket, pedig a terv ezt ígérte.
- **Az ujjlenyomat a fájl hash-éből:** a `.blend` minden mentéskor változik (felhasználói felület, idők), ezért nem mondaná meg, melyik rész változott.
