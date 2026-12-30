# ADR-0164: Több eszközös mentés saját tárhelyen, titkosítva

- **Állapot:** Elfogadva (a tulajdonos döntései; a részletek Claude javaslatai). Módosítja: [ADR-0018](0018-mentes-es-idougras.md) („nincs szerver”)
- **Dátum:** 2026-12-30

## Kontextus

A tulajdonos ugyanazt a kolóniát több eszközön szeretné folytatni. A mentés ma csak a böngészőben él. Fontos az alacsony költség, a kevés karbantartás, az adatvédelem és az, hogy a játék közben ne akadjon meg semmi.

## Döntés

- **Saját szerver a tulajdonos tárhelyén**, PHP 8.2+ és MySQL, a `server/` mappában, MVC-felépítéssel. Futáshoz sem Composer, sem cron nem kell. A telepítés kézi: a `pnpm server:package` zipet készít.
- **Meghívóval használható.** A tulajdonos az admin oldalon ad egyszer használható, 7 napig élő kódot.
- **Nincs fiók.** A böngésző egy hosszú titkos kódot készít. Ebből származik a belépő token és a titkosító kulcs; a kulcs soha nem jut a szerverre. A szerver csak a token hash-ét és olvashatatlan csomagokat tárol. A kódot elvesztve a felhőmentés nem nyitható meg.
- **A játék továbbra is helyben ment**, a felhő csak másolat. Hálózat vagy szerver nélkül minden ugyanúgy megy.
- **Egyszerre egy eszköz játszik.** A játékjog 12 percig él, a feltöltés megújítja, másik eszköz egy gombbal átveheti.
- **Ütközéskor a frissebb nyer** (a tulajdonos döntése). Csak akkor fordul elő, ha két eszközön hálózat nélkül játszottak. A vesztes állás 30 napig megmarad a szerveren, és vissza lehet hozni. Új eszköz első összekapcsolásakor mindig a felhőben lévő kolónia folytatódik, hogy egy friss, üres kolónia ne írhassa felül.
- **A mentés nem veszhet el félúton.**
  - Minden feltöltés új változat; csak a legutóbbira épülőt fogadja el a szerver.
  - Előbb a fájl készül el, utána egy tranzakcióban a bejegyzése. A csonka feltöltés nem lesz mentés, az ismételt feltöltés nem készül el kétszer.
  - Megmarad az utolsó 3 változat és 7 napig minden nap utolsó mentése.
- **A repó nyilvános, ezért a szerver címe nem kerül bele**, ahogy kulcs, beállítás és tárhelyadat sem. A játék a címet a meghívóból tudja meg (MF-02). A védelem nem a kód titkosságán múlik, hanem a tárhelyen lévő `config.php` kulcsán és a játékosok véletlen kódjain.
- **Kevés adat, magától fogy.** Nincs név, e-mail és IP-cím az adatbázisban vagy a szerver saját naplójában. Törlés gombbal azonnal, 12 hónap használaton kívül magától. A takarítás feltöltés után, naponta egyszer fut.

## Következmények

- A PHP és az adatbázis frissen tartása, valamint a tárhely saját (webszerver-) naplójának kezelése a tulajdonos dolga. Ez a napló IP-címeket őrizhet, erről az adatkezelési tájékoztatónak szólnia kell.
- A titkosítás mellett is személyes adatnak számíthat az azonosító, ezért a kliens kiadása (MF-02) előtt tájékoztató kell.
- A böngésző bezáráskor legfeljebb 64 KB-ot küld el biztosan, a mentés ennél nagyobb. Ezért játék közben kell gyakran feltölteni; az utolsó pár perc kimaradhat a felhőből, de helyben megvan.
- A kiadott `Schema` lépések nem változhatnak, csak újak jöhetnek.
- Az online szomszédok ([ADR-0123](0123-online-szomszedok.md)) szervere továbbra is Cloudflare-re van tervezve. Az MO-01 elején kell eldönteni, hogy marad-e a külön szerver; addig a `server/` név ezé.

## Elvetett lehetőségek

- **Cloudflare Workers:** kevesebb karbantartás és közös alap a szomszédokkal; a tulajdonos a meglévő tárhelyét választotta.
- **E-mailes belépés:** levélküldés, elfelejtett jelszavak és személyes adatok kezelése.
- **Rákérdezés ütközéskor:** biztosabb, de a tulajdonos a kérdés nélküli folytatást kérte.
- **A mentések az adatbázisban:** a 300 KB-os csomagok a megosztott tárhely adatbázisát növelnék.
