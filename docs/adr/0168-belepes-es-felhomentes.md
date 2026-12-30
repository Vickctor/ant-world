# ADR-0168: Belépés és titkosított felhőmentés

- **Állapot:** Elfogadva (a célok a tulajdonos döntései; a megoldás Claude javaslata)
- **Dátum:** 2026-12-30

## Kontextus

A tulajdonos ugyanazt a kolóniát több eszközön szeretné játszani, a saját tárhelyét használva, csak meghívóval, kevés gondozással és kevés személyes adattal. Aki nem lép be, annál semmi nem változhat.

## Döntés

- **Nincs e-mail és jelszó.** A meghívó tárolót nyit; a böngésző véletlen titkos kódot készít hozzá. A másik eszköz ugyanezzel a kóddal lép be, linkként vagy QR-kódként. A link sosem léptet be magától: a játékos hagyja jóvá.
- **A játék nem tartalmazza a kiszolgáló címét.** A meghívó és a belépő link hozza magával, a link `#` utáni részében, amelyet a böngésző nem küld el. Csak biztonságos (`https`) címet fogadunk el.
- **Titkosítás a böngészőben** (AES-GCM, a kulcs a titkos kódból): a kolónia, a név és a kép olvashatatlanul megy fel. Az elveszett kódot senki nem tudja pótolni; ezt a profil ki is írja.
- **A helyi mentés marad az elsődleges.** A felhőbe a már elmentett állapot másolata megy: 15 másodperccel az indulás után, játék közben kétpercenként, és amikor a lap háttérbe kerül. Hiba vagy hálózathiány nem állítja meg a játékot.
- **Egyszerre egy eszközön fut a kolónia.** A másik eszköz a kezdőképernyőn átveheti; az első ekkor megáll, és szól.
- **Melyik kolónia folytatódik?** Ha közben más eszközön játszottak, a felhőben lévő. Kivétel, ha itt hálózat nélkül, később játszottak: akkor a frissebb, vagyis az itteni; a másikat a felhő egy ideig megőrzi. Frissen belépett eszköz mindig a felhő kolóniáját veszi át, a sajátját a Mentések közé teszi. A döntést a kezdőképernyő előre kiírja, addig semmi nem változik.
- **Kijelentkezés és törlés** a profilban. A `?debug` cím kolóniái sosem mennek fel.
- Új csomag: `uqr` (függőség nélküli QR-kód-rajzoló), csak a `ui` rétegben.

## Következmények

- A játék kódja nyilvános, ezért a kérések formája látszik benne; cím, kulcs és a kiszolgáló kódja nem.
- Aki a belépő linket megkapja, megnyithatja a kolóniát. Külön eszközt kizárni nem lehet; ilyenkor a felhőmásolat törlése és új meghívó segít.
- Átvételkor az első eszköz utolsó, legfeljebb két perce elveszhet.
- A mentés formája nem változik.
