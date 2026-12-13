# ADR-0022: Készletek, anyagcsere és a cukor- és fehérjejelző

- **Állapot:** Elfogadva (M1-04)
- **Dátum:** 2026-12-13

## Kontextus

Az M1-04-ben a kolónia először fogyaszt: van készlete, a hangyák esznek belőle, és a HUD mutatja, mennyi maradt. A gyűjtés még nincs meg (M1-06), és élelem is csak az M1-05-ben jelenik meg a kertben. Ezekben kellett dönteni:

1. Mit tárol a modell, és mit számol ki belőle?
2. Mennyit eszik egy hangya, és honnan tudjuk?
3. Mekkora legyen a kezdő tartalék, és mit mutasson a jelző?
4. Hogyan lesz a szabály lépésméret-független?
5. Mi lesz a régi mentésekkel, és a mentés óta hozzáadott rendszerekkel?
6. Melyik fázisban induljon az új játék?

## Döntés

- **Készlet a modellben, jelző számolva:**
  - A `Colony` része a `Stores`: cukor és fehérje mg-ban. Ez a fészekben tárolt és a dolgozók begyében vitt élelem együtt; a kettőt majd a munka választja szét, ha kell (M1-06).
  - A jelző nem tárolt érték. A `NeedsEvaluator` a készletből és a mai fogyasztásból számolja: hány biológiai napra elég a készlet. Így a jelző nem csúszhat el attól, ami tényleg van.
- **Csak cukor és fehérje** (a tulajdonos választása):
  - A HUD most csak ezt a kettőt mutatja.
  - A víz és a páratartalom az időjárással (M1-09), a tisztaság a hulladékkal (M1-10) jön, a saját lépésével.
- **Fogyasztás a fajprofilból:**
  - A `SpeciesProfile` a `content/species/lasiusNiger.ts` adataiból dolgozik: kasztonként napi cukor és fehérje (mg/nap).
  - A számok forrásai lent vannak. Ahol nincs mért érték, ott becslés áll, és a becslés módja.
  - A királynő fehérjeigénye a petézést is fedezi. A lárvák saját igénye a fiókákkal jön (M2-01).
- **Két valós napnyi tartalék** (a tulajdonos választása):
  - Egy új kolónia kezdő tartaléka élelem nélkül kb. két valós napig tart normál tempóban. A ×20-as tempóban ez 40 biológiai nap (`content/balance/needs.ts`); a készlet a kolónia 40 napi fogyasztása.
  - A jelző teljes skálája is 40 nap. 35% alatt (kb. 17 valós óra) „fogyóban”, mézszínű; 15% alatt (kb. 7 óra) „mindjárt elfogy”, piros és lüktet.
  - A súgó kiírja, mennyi valós idő múlva fogy el a mostani tempóban („Élelem nélkül kb. 1 nap 20 óra múlva fogy el.”).
  - A 40 nap játékegyensúly, de közel van a valósághoz: a fészek belsejében dolgozók élelem nélkül medián 45 napig élnek 25 °C-on, a gyűjtők 10 napig (lent, Források).
- **Lépésméret-független szabály:**
  - A `Metabolism` minden hangyára a faja napi igényét veszi ki, az eltelt biológiai idővel arányosan, üres készletnél megállva. Ez lineáris, ezért 300 × 1 s ugyanazt adja, mint 1 × 300 s, akkor is, ha a készlet közben kiürül.
  - A szabályokat a `RuleSystem` (`economy`) futtatja másodpercenként, a legutóbbi futás óta eltelt biológiai idővel.
  - Az éhezés hatásai (lassulás, elhullás) a nehézségi módokkal jönnek (M2-03), a hőmérséklet és a napszak az M1-12-vel és az M4-gyel.
- **Mentés:**
  - A 3-as sémában a `world.colony.stores` tartja a készletet. Egy 2-es sémájú kolónia `null`-t kap, és betöltéskor a kezdő tartalékot.
  - Ha a mentésből hiányzik egy azóta hozzáadott rendszer (így az `economy`), az a mentés órájától indul, nem nulláról. Különben az első futás a játék teljes múltját felszámolná: egy hetes kolónia egy lépésben megenné a tartalékát.
- **Az új játék a Kolónia fázisban indul:**
  - Az induló kolónia megalapozott kolónia ([ADR-0020](0020-kolonia-es-nevek.md)); az alapítás a kémcsővel jön (M4).
  - Az alapítás ×200-as tempója a tartalékot kb. 5 valós óra alatt kiürítené, és a „gyorsítva” bélyegző is félrevezető volt egy kész kolóniánál.
  - A régi mentések megtartják a fázisukat. A `/?debug` panelen a fázis átállítható.

## Források

A fajadatokat egy célzott irodalomkeresés gyűjtötte; minden forrás meg lett nyitva. Ahol a Lasius nigerre nincs mért érték, ott becslés áll, és a becslés módja. A táblázat a most használt számok mellett a későbbi lépésekhez (gyűjtés, fiókák, élettartam) is rögzíti a talált adatokat.

| Mi | Érték | Feltétel | Forrás |
| --- | --- | --- | --- |
| Dolgozó hossza | 3,5–5 mm | – | Collingwood 1979, *The Formicidae of Fennoscandia and Denmark* ([GBIF](https://api.gbif.org/v1/species/100120075/descriptions)) |
| Dolgozó tömege | **becslés:** kb. 1 mg élő, 0,3–0,5 mg száraz | – | a *L. flavus* 0,32 mg-os száraz tömegéből (Wright 1989, [Actes Coll. Ins. Soc. 5](https://dictionnaire-amoureux-des-fourmis.fr/Noms%20propres/Publis/1989/ACTES-COLLOQUES-INSECTES-SOCIAUX-VOL5-Wright.pdf)) és kb. 0,38-as száraz/élő arányból |
| Királynő hossza és tömege | 8–9 mm; száraz tömeg 15,5 mg a nászrepüléskor; **becslés:** kb. 30 mg élő | terep | Collingwood 1979; Boomsma és Isaaks 1985, [Behav Ecol Sociobiol 18](https://link.springer.com/article/10.1007/BF00299234) |
| Anyagcsere | **becslés:** kb. 0,3 µl O₂/mg/óra 20 °C-on, 0,44 25 °C-on | nyugvó | 15 faj átlaga (Mason, Kwapich és Tschinkel 2015, [Physiol Entomol](https://www.bio.fsu.edu/Tschinkel/5%20Mason%20et%20al.%20phen_12099_Rev2_EV%20final%20proof.pdf)), Q10 = 2-vel átszámolva; 1 µl O₂ ≈ 21 mJ |
| Dolgozó napi cukra | **becslés:** 10–13 µg nyugalomban, a gyűjtők ennek többszörösét; a játékban **25 µg** | 20–25 °C | az anyagcseréből, 1 mg szacharóz ≈ 16,5 J |
| Királynő napi cukra | **becslés:** **150 µg** | – | a dolgozóéból a tömeg 0,75. hatványával skálázva, a petézés energiájával |
| Fehérje | Mért fejenkénti igény nincs. Az 1:5 fehérje–szénhidrát arányú étrenden a dolgozók medián élettartama kb. 290 nap, az 5:1-esen a gyűjtőké 21 nap. A játékban dolgozónként **5 µg**, a királynőnek **30 µg** naponta (becslés) | 25 °C | Dussutour, Poissonnier, Buhl és Simpson 2016, [J Exp Biol 219](https://journals.biologists.com/jeb/article/219/6/824/16726/Resistance-to-nutritional-stress-in-ants-when) |
| Éhezés | A gyűjtők medián 10 napig (legfeljebb 59), a fészek belsejében dolgozók medián **45 napig** (legfeljebb 112) bírják élelem nélkül | 25 °C | Dussutour és mtsai. 2016 |
| Petézés fiatal kolóniában | kb. 2–4 pete naponta (30–65 fióka a 17. napon) | 21 °C | Teggers, Deegener és Libbrecht 2021, [Sci Rep 11](https://doi.org/10.1038/s41598-021-82559-9) |
| Begy | legfeljebb 1,8 µl; egy útra kb. 0,5 µl | 0,6 M szacharóz, 22 °C | Mailleux, Detrain és Deneubourg 2006, [J Exp Biol 209](https://journals.biologists.com/jeb/article/209/21/4224/16321/Starvation-drives-a-threshold-triggering); Mailleux és mtsai. 2009, [C R Biol 332](https://comptes-rendus.academie-sciences.fr/biologies/articles/en/10.1016/j.crvi.2008.10.005/) |
| Mézharmat | 27–42 µg cukor µl-enként (3–4%), a legjobban látogatott növényen kb. 70 µg | 20 °C | Fischer, Völkl és Hoffmann 2005, [Eur J Entomol 102](http://www.eje.cz/pdfs/eje/2005/02/06.pdf) |
| Fejlődés | petétől az első járó dolgozóig kb. 42 nap | 23–24,5 °C | Konu, Kulmuni és Viljakainen 2023, Insect Mol Biol 32 (doi 10.1111/imb.12809); Szabó, Nagy és Tartally 2024, [Biol J Linn Soc 142](https://academic.oup.com/biolinnean/article/142/4/397/7342048) |
| Kolónia mérete és élettartam | 18 ± 8 dolgozó 8 hónaposan, 250 ± 79 20 hónaposan; a dolgozók átlagosan 309–434 napig élnek | labor, 22 °C | Kramer, Schaible és Scheuerlein 2016, [Exp Gerontol 85](https://www.rug.nl/research/gelifes/tres/publications/_pdf/Kramer_etal_ExpGerontol_2016.pdf) |
| Járás | 23,5–26 mm/s | labor | Poissonnier és mtsai. 2026, [Insectes Sociaux](https://epub.uni-regensburg.de/79499/) |

Ellenőrzés: a kezdő kolónia (királynő és 12 dolgozó) naponta 0,45 mg cukrot és 0,09 mg fehérjét eszik, a 40 napos tartalék 18 mg cukor és 3,6 mg fehérje. Egy µl mézharmat (kb. 30 µg cukor) egy dolgozónak kb. egy napra elég.

A leggyengébb számok a tömegek, az anyagcsere és belőle a napi cukor: ezekre nincs Lasius niger-mérés. A kiegyensúlyozás (M2-08) ezeket hangolhatja, a forrásokat ehhez a táblázathoz kell igazítani.

## Következmények

- Az M1-05 élelme és az M1-06 gyűjtése tölti a készletet; a jelzők csak a beérkezett élelemtől javulnak.
- Új szabály (petézés, fejlődés, romlás) ugyanígy a `RuleSystem` listájába kerül, saját lépésméret-függetlenségi teszttel (`tests/support/ruleFixtures.ts`).
- A nehézségi módok (M2-03) a fogyasztást a `DifficultyPolicy` szorzójával módosítják, nem a fajadatokat.
- A távollét kiszámítása (M2-05) ugyanezt a szabályt futtatja nagy lépésekkel.

## Elvetett lehetőségek

- **Tárolt jelzőérték, amit a szabályok csökkentenek:** elcsúszhat a valódi készlettől, és két igazságforrás lenne.
- **Mind az öt jelző most, a többi helyőrzővel:** a tulajdonos csak a cukrot és a fehérjét kérte; a többi a saját rendszerével érkezik.
- **A jelző a teljes készletet mutatja mg-ban:** a szám nem mond semmit a játékosnak; a „hány napra elég” érthető, és a kolónia méretével együtt nő.
- **Hosszabb tartalék (egy hét):** a tulajdonos a két napot választotta, hogy a gyűjtés hiánya hamar érezhető legyen.
