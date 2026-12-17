# ADR-0084: Hang kódból

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-17
- **Lépés:** M5-01

## Kontextus

A játék eddig néma volt. A terv CC0 felvételeket javasolt, amelyeket a tulajdonos egyenként hagyott volna jóvá, és amelyek nagyobb letöltést jelentettek volna.

A tulajdonos döntései (2026-12-17):

- **Forrás:** minden hangot a játék maga kelt, Web Audio szintézissel; nincs hangfájl, nincs letöltés, nincs licenckérdés.
- **Zene:** ritka, nyugodt dallamok, pár percenként egy; köztük csak a kert hangjai szólnak.
- **A kert hangja** az időjárást, a napszakot, a nézetet (a fészekszeletben tompa) és a kamera közelségét (közelről a hangyák neszezése) követi.
- **Hangerő:** a zene és a többi hang külön csúszkán állítható a beállításokban, és a HUD-on egy hangszóró gomb némít. Az M billentyű foglalt, ezért a némításnak nincs billentyűje.
- **Eseményhangok** ebben a lépésben csak veszélyre és sikerre szólnak; kikelésre és kattintásra nem.
- **Indulás:** a hang alapból be van kapcsolva, és az első kattintásra szólal meg (a böngésző szabálya).
- **Gyorsításkor** (5×, 20×) minden fajta hang ritkítva szól; a veszély hamarabb újra szólhat, mint a siker.

## Döntés

- **`AudioPort`** (`application/ports`): `unlock`, `ready`, `setVolumes`, `setAmbience`, `play(cue)` és `playMelody(melody)`. Két eseményhang van, a `danger` és a `success`. A kert hangja egy `AmbienceMix`: a szél, az eső, a madarak, a tücskök, a rovarzümmögés és a neszezés hangereje (0 … 1), valamint egy tompítás.
- **`AudioDirector`** (`application/audio`) a prezenterek 4 Hz-es ütemén fut.
  - **Eseményhangok:**
    - veszély: `SpiderCame`, `SpiderStruck`, `GuardsFought`, `HuntBegan`, `BroodDrowned`;
    - siker: `DigMarkDone`, `ObservationMade`, `StampEarned`, `FoodFound`, `UpgradeDone`.
  - **Ritkítás:** a valós idő szerint ugyanaz a fajta hang legfeljebb 1,5 másodpercenként (veszély) vagy 4 másodpercenként (siker) szól.
  - **A kert hangja** a `Weather`, a `Day` és a `Season` válaszaiból, valamint a nézetváltóból jön.
  - **Dallam:** az első 20 másodperccel a hang indulása után szól, utána 2,5–5 percenként.
  - **A hangerő** csak akkor megy tovább, ha változott.
- **`ambienceMix`:** tiszta függvény, a számok a `content/balance/audio.ts`-ben vannak.
  - Napkeltekor madárének, napközben kevesebb madár, éjjel tücskök (12 °C felett).
  - Rovarzümmögés 16 és 26 °C között erősödik.
  - Esőben és hóban a madarak és a rovarok elhallgatnak.
  - A fészekszeletben minden tompa; a kamera közelségének felső szakaszán hallik a neszezés.
- **`MelodyWriter`:** seedelt pentaton dallam, amely a tonikán nyugszik meg. Tavasszal és nyáron világos, ősszel és télen lágyabb hangsor szól, évszakonként más alaphangon; éjjel lassabb, alatta tartott kvint.
  - A véletlen a játék seedjéből levált saját ág (`audio`), így a játék húzásait nem zavarja.
- **`WebAudioService`** (`infrastructure/audio`): az `AudioContext` az első kattintásra vagy billentyűre jön létre.
  - Hangerők: fő hangerő a némításhoz, alatta külön zene- és effektcsatorna.
  - A kert hangja (`AmbienceSynth`):
    - zajból: szél (barna zaj, lassú hullámzással), eső (fehér zaj a sziszegő sávban), zümmögés;
    - véletlen időpontokban: madárcsicsergés, tücsökciripelés, neszezés.
  - A rövid hangok a `voices.ts`-ben; a dallam halk visszhanggal szól.
- **A kamera közelsége:** a `CameraRig.closeness()` (0 a legtávolabb, 1 a legközelebb, logaritmikusan) a `SceneViews.closeness`-en át jut a rendezőhöz.
- **Beállítások:** a `DeviceSettings` új mezői a `music`, az `effects` és a `muted`; a gépen maradnak, a mentésbe nem kerülnek.
- **Felület:** a beállításokban „Hang” csoport, benne a „Zene” és a „Kert és jelzések” csúszka; a HUD-on hangszóró gomb.

## Következmények

- Nincs `CREDITS.md`, és nincs letöltendő hangfájl; a csomag alig nő.
- A hangok kevésbé élethűek, mint egy felvétel; a hangszínek és a számok a `voices.ts`-ben és az `audio.ts`-ben hangolhatók.
- A debug panel pókja `SpiderCame` esemény nélkül jön, ezért nem szól rá a veszélyjelzés; a valódi napi pók igen.
- Távollétben nincs hang: a szimuláció eseményei ilyenkor a távolléti naplóba mennek, nem a buszra.
- A mikroanimációk és a hozzájuk tartozó hangok (mézharmatcsepp, porfelhő) az M5-02-ben jönnek; minden fontos hang vizuális párja az M11-03 elfogadási feltétele.
