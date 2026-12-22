# ADR-0106: Ritka anyagok és kincskamra

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-22

## Kontextus

Az M5-05 a fejlesztési fa 3. szintjét az erdő ritka anyagaihoz köti ([ADR-0090](0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md)). A tulajdonos 2026-12-22-i döntései:

- mind a négy anyagfajta legyen: gyanta, fenyőtű és famorzsa, mag elaioszómával, ritka rovar;
- csak osztaggal lehessen megszerezni őket;
- külön kamratípusban tárolják, és ez a kamra fejlesztéssel nyílik;
- felderítés után látszanak;
- állandó fajta helyeken jelenjenek meg, de véletlenszerűen (a gyanta csak fenyőn, de nem mindig ugyanazon a fán);
- a 3. szint ára 1–2 féle anyag néhány darabja legyen, téma szerint;
- három új ritka zsákmányfaj legyen (aranyos futrinka, szarvasbogár-lárva, pattanóbogár), és a meglévő bogár meg pók is adhasson ritkán ritka részt;
- a gyantának valódi hatása is legyen.

A lépés túl nagy egy PR-nek, ezért két részre bontjuk.

## Döntés

**M5-05a** (ez a lépés): a három növényi anyag, a kincskamra és a gyanta hatása. **M5-05b**: a ritka zsákmány, a ritka részek és a 3. szint ára.

- **Anyag mint darab.** A gyanta, a fenyőtű és az ibolyamag az élelem darabjaihoz hasonló darab (`FoodKind`: `resin`, `needles`, `violetSeed`), saját tömeggel (`materialMg`), cukor és fehérje nélkül. Így a látás, a köd, a kártya, az osztag útja és a mentés a meglévő utakat használja. Egy hangya egy falatot (1 mg) visz belőle. A falatot a hulladék helyén viszi, ezért a hangyák mentése nem változik.
- **Lelőhelyek.** A `MaterialSpawner` minden élelemrésben saját, seedelt húzással dönt; élőben és távollétben ugyanaz jön.
  - A gyanta a fenyőtörzsek és a fenyőcsemeték tövénél jelenik meg, a fenyőtű egy tágabb gyűrűben a fenyők alatt, az ibolyamag a virágfoltoknál.
  - A hely minden alkalommal véletlenszerűen választott fajta hely, így a gyanta nem mindig ugyanannál a fánál van.
  - Évszak szerint: ibolyamag tavasszal és nyáron jön, fenyőtű főleg ősszel; esőben semmi.
- **Csak osztag.**
  - A felderítők, a keresgélő gyűjtők és a távolléti felfedezés átlépik az anyagot.
  - A munkaelosztó (`LaborAllocator`) és a távolléti beosztás (`AwayRoster`) nem ad rá gyűjtőt. Szállítási munkát csak az osztag tesz ki rá.
  - Távollétben az osztagok nem dolgoznak ([ADR-0064](0064-osztagok-a-szabad-hangyakbol.md)), ezért ott senki nem hordja az anyagot. Az osztag a visszatéréskor folytatja.
- **Kincskamra.**
  - Új fejlesztés a fészek ágon (`treasury`, szülője a hulladékkamra, 40 dolgozótól nyílik). Utána a negyedik kamracél (`treasury`) kijelölhető a meglévő ásási eszközzel.
  - Egy kincskamra kb. 110 mg anyagot tart (0,1 mg/mm³, becslés). Ami nem fér el, elvész.
  - Kincskamra nélkül az osztagparancs anyagra `no-treasury` okkal visszautasítva jön vissza. Ha a kamra megtelt, a szállítás vár.
- **A gyanta hatása.**
  - A tárolt gyanta csökkenti a fészekben maradt hulladék ártalmát a tisztaságmérőn: legalább 40 mg gyanta 30%-kal (becslés).
  - A gyanta felezési ideje 30 biológiai nap (`ResinWear`, lépésméret-független).
  - Forrás: az erdei hangyák a fészekbe hordott fenyőgyantával védekeznek a kórokozók ellen (Chapuisat et al. 2007; Christe et al. 2003).
- **Mentés.** 53-as séma. A `V52_TO_V53` üres kincskamrát és 0. szintű `treasury` fejlesztést ad a régi kolóniáknak; ehhez tartozik a `v53` golden save. A hash csak akkor számolja a kincskamrát, ha van benne valami, így a régi kolóniák hash-e nem változik.

## Következmények

- Az M5-05b a fejlesztések 3. szintjét a `Treasury` készletéből fizeti.
- A három anyag most a meglévő modelleket használja saját színnel: a gyanta borostyánszínű csepp, a fenyőtű és az ibolyamag a mag modellje. Saját modell később jöhet.
- Új darabfajta a `FOOD_KINDS` végére kerül. A `CARRY_KINDS` kódjai eltolódtak, de a mentés név szerint tárolja őket.

## Elvetett lehetőségek

- **Külön anyagrendszer a darabok helyett.** Ugyanazt a látást, ködöt, kártyát és osztagutat újra kellett volna írni.
- **A hangyák mentésének új vivőhelye.** Mentésváltozással járt volna, nyereség nélkül: egy hangya egyszerre vagy hulladékot, vagy anyagot visz.
- **Távollétben is hordó osztag.** Az osztagok távollétben ma semmit nem dolgoznak; ezt egyetlen esetre megtörni nagyobb változás, mint amennyit ér.
