# ADR-0034: Valósághű fejlesztések, megfigyelések, döntési jegyzetek, életrajz és kerti év

- **Állapot:** Elfogadva (részben felülírja: [ADR-0059](0059-strategiai-irany-a-kert-mint-ellenfel.md))
- **Dátum:** 2026-12-14

## Kontextus

Az M2-02b után a tulajdonos megkérdezte, milyen koncepcionális változtatásokat érdemes most meghozni. Az áttekintés szerint a technikai alap jó, a játékban viszont kevés a döntés, és nincs elég ok a növekedésre:

- a csúszkákat és a jelöléseket a játékos beállítja, aztán ritkán nyúl hozzájuk, a fiókák pedig 2–3 nap alatt fejlődnek;
- egy gyereknek egy rövid alkalommal nincs mit tennie;
- a tervezett fejlesztésbolt (teherbírás, gyorsaság a tartalékból, [ADR-0012](0012-a-jatekos-szerepe-es-a-fejlodes.md)) játékos ötlet, és ütközik a valós biológiával;
- a hangyáknak van nevük, de nincs történetük;
- a valós naptár miatt egy decemberben induló játék hónapokig telelő kolóniát mutat ([ADR-0013](0013-evszakok-es-teles.md)).

Hat javaslatból a tulajdonos egy kérdéssorozatban döntött.

## Döntés

### 1. Fejlesztésbolt: részletes, sok fejlesztéssel, valósághűen

- **Minden fejlesztés egy valódi hangyaviselkedés vagy építmény.** Nincs „+10% gyorsaság”. A fejlesztés leírása elmondja, mit csinálnak ilyenkor a valódi hangyák, forrással.
- **Forrás nélkül nincs fejlesztés.** Egy fejlesztés csak akkor kerül a boltba, ha forrás igazolja a fekete kertihangyánál vagy közeli rokonánál; az alábbi területek és példák ötletek, amiket a saját lépésük ellenőriz. Ahol egyszerűsítünk, a leírás kimondja.
- **A hangyák idővel valósítják meg.** A tartalék az anyag és az energia, a munka a dolgozóké:
  - az építmény (például tetűistálló) órák alatt épül fel, a hangyák hordják hozzá a földet, és látszik, ahogy nő;
  - a biológiai fejlesztés (például bőven etetett lárvák) a következő nemzedékkel hat: a jobban táplált lárvákból nagyobb dolgozók kelnek.
- **Négy terület:**
  - **Fészek és építmények:** napkamra egy kő alatt, mély telelőkamra, raktárkamra, szellőzés, bejáratkráter.
  - **Levéltetű-gazdálkodás:** földből épített tetűistálló a szár körül, új telep egy másik növényen, a tetvek áthordása, télen tetűtojások a fészekben.
  - **Dolgozók és fiókák:** bőven etetett lárvák (nagyobb dolgozók, többet bírnak), a királynő kiemelt ellátása, létszám.
  - **Gyűjtés és útvonalak:** erősebb toborzás, tartósabb nyom, nagyobb felderített terület, tapasztalt gyűjtők útvonal-emlékezete.
- **Az MVP-ben 5–6 fejlesztés**, a többi az MVP után. A javasolt MVP-készlet (a pontos listát és a forrásokat az M2-08 elején véglegesítjük):

  | Fejlesztés | Terület | Mikor | Hogyan valósul meg |
  | --- | --- | --- | --- |
  | Bőven etetett lárvák | dolgozók és fiókák | M2-08 | folyamatos többletfehérje; a következő nemzedék nagyobb |
  | A királynő kiemelt ellátása | dolgozók és fiókák | M2-08 | több dajka marad mellette; többet petézik |
  | Új levéltetű-telep | levéltetű-gazdálkodás | M2-08 | a hangyák tetveket hordanak át egy másik növényre |
  | Erősebb toborzás | gyűjtés és útvonalak | M2-08 | nagyobb élelemhez több gyűjtő indul, a nyom tovább tart |
  | Tetűistálló | levéltetű-gazdálkodás | M3-02b | földgolyókból burok a tetvek körül; védi őket, és több mézharmatot adnak |
  | Napkamra a kő alatt | fészek és építmények | M3-02b | kamra egy napsütötte kő alatt; ott gyorsabban fejlődnek a fiókák |

- **Ami marad az [ADR-0012](0012-a-jatekos-szerepe-es-a-fejlodes.md)-ből:** a fizetőeszköz a szükségleten felüli tartalék, és a nagyobb fejlesztéseket bélyegzők nyitják meg. A fejlesztések adatként élnek (`content/upgrades`).
- **Ami változik:** a fejlesztés nem azonnali szorzó.
  - Egy épülő fejlesztés munkát és anyagot kér, és halad (`ColonyProjects`, mentett állapot).
  - A kész fejlesztés hatása a `ColonyTraits`-en át, vagy az egyedeken (például a hangya mérete a kikeléskor) jelenik meg.
- **Távolléti pár** ([ADR-0033](0033-tavollet-szaballyal-meretkorlat-es-a-hurok-maradeka.md)):
  - az építés térbeli munka: távollétben a mért útidőből halad;
  - a biológiai fejlesztések szabályok: ugyanaz a kód fut élőben és távollétben.

### 2. A hosszú távú cél a nászrepülés, az MVP után

Egy érett kolónia szárnyas királynőket és hímeket nevel, és nyáron kirepülnek. Ez a fejlesztések csúcsa és a játék hosszú távú célja. Az MVP után jön (M9), mert az évszakokra és egy érett kolóniára épül; az MVP terjedelme nem nő.

### 3. Megfigyelések a terepnaplóban

- **Külön „Megfigyelések” oldal** a terepnaplóban, a bélyegzőktől függetlenül.
- **Mindig 3 nyitott feladat**, például „keress egy hangyát, amelyik bábot cipel”. A teljesített helyére új jön abból, amit a kolónia állapota és az évszak lehetővé tesz (bábok nélkül nincs bábcipelés).
- **Teljesítés kattintással:** rákattintasz egy hangyára, amelyik épp azt csinálja. A modell a tick határán ellenőrzi a hangya állapotát (`RecordObservation` parancs).
- **Jutalom egy érdekesség** az adott témáról, két szövegszinten, forrással. A teljesített megfigyelések gyűjteményként visszaolvashatók. Ez a későbbi lexikon és „Tudtad?” kártyák első része.
- A feladatok adatként élnek (`content/observations`: feltétel tevékenységkódokkal), a szöveg az `i18n`-ben. Távolléti párjuk nincs: csak a játékos teljesítheti őket.

### 4. Döntési jegyzetek

- **Mikor:** amikor egy alkalom adódik (nagy élelem esett, eső közeledik, sok a lárva és kevés a fehérje, sok a hulladék), a napló egy csendes jegyzetet ad két-három lehetőséggel, például „Almaszelet esett. Gyűjtsenek most többen?”.
- **A játék nem áll meg.** A választás a meglévő eszközök ideiglenes eltolása (arányok, jelölések), parancsként.
- **Ideiglenes:** a választás csak az alkalom végéig hat (amíg a falat tart, amíg az eső el nem áll), utána minden visszaáll.
- **Válasz nélkül nem történik semmi:** a jegyzet lejár, és a kolónia a mostani beállításokkal, magától boldogul. Távollétben nem keletkezik jegyzet.
- **Javasolt korlátok** (a lépésben hangoljuk): egyszerre legfeljebb egy nyitott jegyzet, néhány kerti óránként legfeljebb egy új, és a beállításokban kikapcsolható.
- Az ideiglenes eltolás modellállapot (`TemporaryDirectives`, a lejárat feltételével), a mentés és a hash része. A lejárat szabályként fut, élőben és távollétben ugyanúgy.
- Az M2-06b pontosította ([ADR-0039](0039-donesi-jegyzetek-es-ideiglenes-eltolas.md)): három alkalom (eső, fehérje, hulladék), az élelemről nincs jegyzet, a jelölések nem tolódnak el, és a jegyzet a felületé, nem a modellé.

### 5. Életrajz és halálhír (M2-03)

- **Az adatlapon a hangya élete:** hányadik napon kelt ki, hány falatot hordott, hány fejőutat tett, hány fiókát etetett, és néhány „első” (ő találta az első almát).
- **Halálhír:** egy ismerős hangya (akit a játékos átnevezett, kijelölt vagy követett) halála csendes naplósort kap normál és valósághű módban. Gyerekmódban nincs halál. Az M2-03 az adatot és az eseményt adja, a naplósor az M2-06 naplójával jelenik meg.
- **Távolléti pár:** a távollétben végzett munka a `ThroughputLabor` arányában oszlik el a munkát végző hangyák számlálóin (M2-05).

### 6. Ellenfél az MVP után: a hangyaleső

Az első ellenfél a hangyaleső (M6): tölcsércsapdát ás a laza, száraz talajba, és elkapja a belecsúszó hangyákat. A felszíni jelölésekkel kerülhető el. Katica nem lesz. A többi ragadozó (pók, madár) és a rivális kolónia utána jöhet.

### 7. Kerti év a valós naptár mellett

- **Az új játékban választható:**
  - **valós naptár:** ahogy az [ADR-0013](0013-evszakok-es-teles.md)-ban, ez az alapértelmezés;
  - **kerti év:** egy évszak kb. 1–2 valós hét, és a játék nyáron indul. A tél így is eljön, csak rövidebb.
- **Mi gyorsul:** csak az évszak. A napszak fényei továbbra is a gép óráját követik, és a fiókák tempója sem változik (petétől dolgozóig 2–3 nap), így egy kerti nyár néhány nemzedéknyi.
- **Rögzített játékonként:** a választás a mentés része (`config`), menet közben nem váltható, mert az évszak ugrana.
- **Determinisztikus:** a kerti év évszaka a fali időből számolódik (a játék kezdete és egy szorzó), így élőben és távollétben ugyanaz.
- A pontos hosszakat és a kezdést (az alapítással a nyár végén, vagy egy kis kolóniával a nyár elején) az M4 dönti el, kiegyensúlyozással.

### 8. Ütemterv

A sorrend marad (M2 → M3 → M4 → M5). Három lépés kerül be sorszámváltás nélkül:

- **M2-06b Döntési jegyzetek**, az M2-06 naplója után;
- **M2-07b Megfigyelések**, az M2-07 terepnaplója után;
- **M3-02b Építmények: tetűistálló és napkamra**, a fészeképítész után.

Kibővül az M2-03 (életrajz), az M2-08 (valósághű fejlesztések), az M4-01 és az M4-05 (kerti év), az M6 (hangyaleső) és az M9 (a többi fejlesztés és a nászrepülés). Az ütemterv 51 lépés.

## Következmények

- **Több döntés és több tennivaló egy rövid alkalomra:** három megfigyelési feladat, egy-egy döntési jegyzet, és a látványosan épülő fejlesztések.
- **Az ismeretterjesztés előrébb jön:** a megfigyelések érdekességei és a fejlesztések leírásai forrással készülnek. Ez tartalomírási munka (a tények forrását ellenőrizni kell).
- **Új modellrészek:** `ColonyProjects`, `TemporaryDirectives`, a megfigyelések állapota (`progress.observations`), a hangyák életrajza és mérete, a kerti év a `config`-ban. Mind a mentés és az állapot-hash része; a sémaváltásokat a saját lépésük hozza, migrációval.
- **Új parancsok:** `StartProject` (a `BuyUpgrade` helyett), `RecordObservation`, `ChooseNote`.
- **Az [ADR-0012](0012-a-jatekos-szerepe-es-a-fejlodes.md) MVP-fejlesztéslistája** (létszámkorlát, teherbírás, gyorsaság, fiókafejlődés, gyűjtési és ásási hatékonyság) helyére a fenti, valósághű lista lép.
- **Az [ADR-0013](0013-evszakok-es-teles.md) kockázatai** (csendes tél, lassú téli kezdés) a kerti évvel választhatóan elkerülhetők.
- **Hosszabb út:** három új lépés és a nagyobb M2-08. Cserébe a játéknak már az MVP-ben van miért visszatérni.

## Elvetett lehetőségek

- **Nászrepülés + életstratégia a fejlesztésbolt helyett:** a tulajdonos részletes, sok fejlesztéses boltot kért, valósághűen.
- **Azonnal ható fejlesztések:** egyszerűbb, de nem valósághű, és nem látszik, ahogy a kolónia megvalósítja.
- **A teljes bolt az MVP-ben:** túl hosszú lenne az út; a tulajdonos 5–6 fejlesztést kért.
- **Megfigyelések a bélyegzők között, vagy fényképpel:** a tulajdonos külön oldalt és egyszerű kattintást választott.
- **Tartós döntések, vagy alapértelmezett választás válasz nélkül:** a jegyzet csak ideiglenesen tol el, és csendben lejár. Így a távollét nem dönt a játékos helyett.
- **Katica a levéltetveknél, vagy ellenfél már az MVP-ben:** a tulajdonos más rovart kért, az MVP után.
- **Nyári v0.1 kiadás az ásás és a tél előtt:** a tulajdonos a mostani sorrendet tartja.
- **Csak kerti év:** a valós naptár marad az alapértelmezés; a kerti év választható mellette.
