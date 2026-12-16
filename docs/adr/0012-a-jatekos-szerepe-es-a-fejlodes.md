# ADR-0012: A játékos a kolónia akarata – irányítás belülről, fejlődés a tartalékból

- **Állapot:** Elfogadva (a fejlesztéseket valósághűre cseréli, és döntési jegyzetekkel, megfigyelésekkel kiegészíti: [ADR-0034](0034-fejlesztesek-megfigyelesek-es-kerti-ev.md); a szerepet megerősíti, krónikával és statisztikával kiegészíti: [ADR-0040](0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md); a közvetett irányítást közvetlen parancsokkal bővíti, és tétet ad: [ADR-0059](0059-strategiai-irany-a-kert-mint-ellenfel.md))
- **Dátum:** 2026-12-13

## Kontextus

Az eredeti gondozási körben a játékos kívülről látta el a farmot: ételt tett az arénába, feltöltötte az itatót, nedvesítette a fészket, takarított. A szabadtéri színtérben ([ADR-0011](0011-szabadteri-szinter.md)) a tulajdonos úgy döntött, hogy **kívülről nem avatkozik be**: az élelem, az eső és később a ragadozók maguktól, véletlenszerűen jelennek meg. A játéknak ugyanakkor kell, hogy legyen döntési tere és hosszabb távú célja; a tulajdonos ehhez fejlődési réteget kért a gondozás mellé.

## Döntés

**A játékos szerepe: a kolónia akarata.** Közvetetten irányít, a végrehajtás a hangyáké.

- **Munkamegosztás:** arányok a gyűjtés, a dajkálás és az ásás között, később az őrség is. A `LaborAllocator` ezeket súlyként veszi figyelembe a hasznossági pontszámban; az egyedi hangyák továbbra is maguk választanak.
- **Felszíni jelölések:** „innen gyűjtsetek” és „ezt kerüljétek”. A jelölt helyhez kötött munkák kiemelt, illetve tiltott célok lesznek.
- **Kamrajelölés a szeletben:** fiókakamra, készletkamra, telelőkamra. A fészeképítész ezeket a terv kiindulópontjaként használja (M3).
- **Téli utasítások:** a bejárat lezárása és a tartalék adagolása ([ADR-0013](0013-evszakok-es-teles.md)).
- **Egyedek:** a hangyák kijelölhetők, elnevezhetők, követhetők, de egyenként nem irányíthatók.

**A világ magától változik.** A véletlen élelem, az időjárás és a téli események seedelt, időrésekhez kötött húzással jönnek. Így élőben és a távollét kiszámításakor ugyanazok, a lépésmérettől függetlenül.

**Élelem:**
- **Véletlen források:**
  - természetes táplálék: mézharmatcsepp, elhullott rovar, magvak, gyümölcsdarab;
  - játékos ételmaradék: kekszmorzsa, almaszelet, süteménydarab.

  Évszaktól és időjárástól függő gyakorisággal jelennek meg.
- **Állandó forrás:** levéltetű-telep egy növényen. Mézharmatot ad, ha a hangyák gondozzák. Évszakfüggő, és télen tojásként telel.

**A mérők** (cukor, fehérje, víz, páratartalom, tisztaság) a kolónia állapotát mutatják. A készletekből, a nedvességmezőkből, a dolgozók ellátottságából és a hulladékból számolódnak. A játékos a döntéseivel hat rájuk, nem közvetlen feltöltéssel.

**Fejlődés:**
- **Fizetőeszköz:** a készlet „elkölthető tartaléka”, vagyis az a rész, ami meghaladja a kolónia előre látható szükségletét (télen a teleléshez szükséges mennyiséget).
- **Feloldás:** a nagyobb fejlesztéseket bélyegzők (mérföldkövek) nyitják meg.
- **MVP:** csak kolóniatulajdonságok fejleszthetők:
  - létszámkorlát;
  - teherbírás;
  - gyorsaság;
  - a fiókák fejlődése;
  - a gyűjtés és az ásás hatékonysága.
- **Később:** védekezés, kertbővítés, kinézet.
- **Tartalom:** a fejlesztések adatként élnek (`content/upgrades`). A modellben a faj alapértékeit módosító tényezőként jelennek meg (`ColonyTraits`), nem új `if`-ágként.

## Következmények

- **Kikerülő parancsok:** `DropFood`, `RefillWater`, `MoistenNest`, `CleanArena`, `TreatMold`, `ConfirmRelocation`.
- **Új parancsok:** `SetWorkShares`, `MarkSurface`, `ClearMark`, `MarkChamber`, `SealEntrance`, `SetRation`, `BuyUpgrade`.
- **A `CareController` helyett** egy `ColonyController` kezeli az utasításokat és a fejlesztéseket.
- **A modell bővül:** `WorkShares`, `MarkRegistry`, `Upgrades`, `ColonyTraits`, `FoodSpawner`, `AphidColony`. Mindegyik a mentés és az állapot-hash része.
- **A távollét igazságosabb:** a játékos döntései (arányok, jelölések) távollétben is érvényesek, és nincs elmaradt etetés, ami miatt a kolónia „büntetést” kapna.
- **Az egyensúly új kérdései** (M2-09): mennyi a véletlen élelem, és milyen ütemben jönnek a fejlesztések, hogy a játék ne váljon számnövelő darálássá.
- **A hangya-mód** (MVP után) változatlanul illeszkedik: a játékos hangyája ugyanazokat az akciókat és a `WorldOps`-ot használja.

## Elvetett lehetőségek

- **Láthatatlan kéz** (a játékos teszi le az ételt, hessenti el a ragadozót): a tulajdonos nem akar kívülről beavatkozni.
- **Kertészeszközök** (csipesz, pipetta, öntözőkanna): ugyanaz a probléma, és sok extra modellt igényelne.
- **Csak megfigyelés és fejlesztés (idle):** túl kevés döntés.
- **Csak stratégia** (egyetlen irány választása): túl kevés döntés.
- **Egyedi hangyák irányítása:** 300 hangyánál aprólékos. A hangya-mód későbbre marad.
- **Csak élelemből vagy csak mérföldkövekből fizetett fejlesztések:** az egyik darálásra csábít, a másik túl kevés választást ad.
