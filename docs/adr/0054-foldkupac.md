# ADR-0054: Földkupac a bejárat körül

- **Állapot:** Elfogadva (M3-01b)
- **Dátum:** 2026-12-16

## Kontextus

Az M3-01 óta a hangyák golyónként kiássák a kijelölt helyet, és a földet a bejárat elé viszik. Ott ez eddig csak egy szám volt (`moundMm3`). Ebben a lépésben a föld valódi kupaccá válik, és a talajt emeli. A tulajdonos döntései (2026-12-16):

- A kert meglévő, 6 mm-es bejárati kupaca marad, és arra nő az új föld.
- A felszín rácsa marad 5 mm-es.
- A legutóbb letett néhány száz golyó egyenként látszik, aztán beleolvad a kupacba.
- Az eső okozta lapulás később jön, külön lépésben.

## Döntés

### Állapot és írási kapu

- Új `SurfaceRaise`: mintánként tartja, hány mm földet hordtak a tervrajz szerinti talajra. Mentett (`world.mound`, séma 26, `V25_TO_V26` migráció), és az állapot-hash része. Csak a nem nulla mintákat menti, így egy friss kert mentése alig nő.
- A `SurfaceTerrain.raise(k, mm)` és a `slide(from, to, mm)` az egyetlen kapu, amin át a hordott föld változik. A `slide` legfeljebb annyit mozgat, amennyi a mintán hordott föld, így a tervrajz talaja sosem csúszik el. A `heightAt` és a `sampleHeight` a hordott földdel együtt adja a magasságot. A hangyák ezt élőben olvassák, így a kupacon járnak, és a navigációt nem kell újraépíteni.
- A `SurfaceRaise` gyűrűben tartja a legutóbbi 300 golyó helyét is. Ez csak a nézetnek szól: se nem mentett, se nem része a hash-nek.

### Lerakás és lejtő

- A `Digging` errand a golyót ott teszi le, ahol a hangya áll (`WorldOps.deposit(mm3, x, z)`). Ha a felszínre sem jutott ki, akkor a bejáratnál.
- Az `EntranceMound` a golyó térfogatát bilineárisan a négy szomszédos mintára osztja. A bejárat 6 mm-es körén (`clearRadiusMm`) belüli mintákra nem tesz földet. Ha mind a négy sarok ilyen, a golyót a körön kívülre tolja.
- A `GranularSettler` veremmel dolgozik: ahol két szomszéd között a lejtő meredekebb a nyugalmi szögnél (`reposeSlope` = 0,75, kb. 37°), a többlet fele lecsúszik. Ezután a szomszédot is megnézi, legfeljebb `settleSteps` = 256 lépésig golyónként. A lyuk fölé csúszó föld a túloldali mintára kerül, mert a hangyák kihordják, ami a lyukba peregne. Így a kupac kráter lesz, nyitott tölcsérrel a közepén. A térfogat pontosan megmarad (teszt).
- A kupac a meglévő bejárati kupacra nő: a tervrajz 6 mm-es kupaca a talaj része marad, a hordott föld arra rakódik.

### Nézet

- A nézet saját `GardenGround`-ot kap (`GameWorld.sceneGround`), egy üres `SurfaceRaise`-zel. Ebbe a `SimulationPort` új `Mound` lekérdezése tükrözi a magasságokat. A válasz a `version` alapján gyorsítótárazott másolat, így élő modellobjektum nem jut át a nézetbe.
- A `MoundMirror` dönti el, mit kell frissíteni:
  - változott a magasság: a felszíni háló helyben frissül (`TerrainView.updatePatch`), a normálok a kupac lejtőjével együtt;
  - legalább 6 mintával nőtt a csupasz folt (0,3 mm hordott föld fölött): a fű újraépül, és a kupac alól eltűnik.
- A `MoundPelletsView` a legutóbbi golyókat kis gömbökként rajzolja, egyetlen összesütött geometriában (`bakeCopies`, mint a szemétdomb), amit csak változáskor süt újra.

### Debug

- Új parancs: `DebugAddSoil {pellets}`. A debug panel „Föld a kupacra” sorában az „Egy kis kamrányi” gomb 12 000 golyót (6400 mm³) szór a bejárat körüli gyűrűre, és ezt a kupackészlethez is hozzáadja. Így a kupac egy kattintással kipróbálható, napokig tartó ásás nélkül.

## Következmények

- A régi, 25-ös sémájú mentések kupackészlete (`moundMm3`) szám marad: a migráció nem rakja le a földet, mert nem tudni, hová hordták. Az új golyók már a talajra kerülnek. Az M3-01 óta eltelt rövid idő miatt ez kevés földet érint.
- A friss golyók helye nem mentett: betöltés után a kupac megvan, de az egyenként látszó golyók csak az újakkal jönnek vissza.
- Az eső okozta lapulás (erózió) külön lépés. A `GranularSettler` és a `slide` kapu ehhez is használható lesz.
- A szimuláció költsége golyónként legfeljebb 256 csúszási lépés, ami az ásás ritka eseményéhez (kb. 34 s-onként ásónként) elhanyagolható.

## Elvetett lehetőségek

- **Finomabb, 1–2 mm-es rács a bejárat körül:** szebb kupac lett volna, de két rács között kellett volna magasságot és navigációt átadni. A tulajdonos az 5 mm-nél maradt.
- **A kupac külön meshként a talaj fölött:** a hangyák nem járnának rajta, és a fű átlógna rajta.
- **Minden golyó egyenként, örökre:** egy kamra több tízezer golyó, ami sok rajzolást és mentést jelentene. A régi golyók ezért beolvadnak a magasságmezőbe.
