# ADR-0125: Élethűbb pálya: csomós fű, valódi domborzat, kis vizek

- **Állapot:** Elfogadva (a tulajdonos döntése)
- **Dátum:** 2026-12-23

## Kontextus

Az M9-01 képein a hangyák jók, a pálya nem. A tulajdonos három mintaképet adott; a kérése: a pálya legyen élethűbb, de ne ritkább, és a hangya belső nézetben is jól látsszon. A mostani állapot:

- **Fű:** egyenletes szőnyeg, magas szinten 300 csomó/dm², csomónként 9 szál, 34 mm névleges magassággal. Hangyaszemből fal; a szálak töve sötét és egyenesre vágott.
- **Domborzat:** a tisztáson néhány mm-es hullámok, tehát szinte sík.
- **Talaj:** szürkésbézs, 1–2 cm-ről elmosódik. A felderítetlen részek fátyla tovább fakítja.
- **Háttér:** üres, szürkészöld köd.

## Döntés

A fő hangulat a napos erdőszél (1. minta): meleg barna föld, friss zöld növények, erdő a háttérben. A pálya részei:

| Rész | Hol | Milyen |
| --- | --- | --- |
| Fészektér | a bejárat körül kb. 10 cm | nyílt, kitaposott föld, apró kavics |
| Csomós rét | a mostani gyep helyén | sűrű, 2–7 cm magas csomók, köztük 2–6 cm széles, kanyargó talajsávok |
| Vízmosás | a réttől a mélyedésig | 1–3 cm mély árok, omló földfallal (a 3. mintából) |
| Mélyedés | a vízmosás alján | sekély állandó víz, csillogó iszap, moha (a 2. mintából) |
| Gyökeres rész | a vadalma és a nagy fák töve körül | kiálló gyökerek, gallyak, kéregdarabok |
| Kőcsoportok | a rét szélén és a vízmosás mentén | kékesszürke kövek, körülöttük kavics |

Szabályok:

1. **Nem ritkul.** A fűcsomók száma legfeljebb 10%-kal térhet el a mostanitól; csak a helyük és a formájuk változik. A széles levelű növények ezen felül jönnek.
2. **A hangya látszik.** A talajsávok összefüggő hálózatot alkotnak a bejárattól az erdőig. A képpróbán a sávban 10 cm-re álló hangya takarás nélkül látszik.
3. **A domborzat valódi.** A `GardenGround` alakja változik, a hangyák ezen járnak. A bejárat, a kupac és a fészekszelet sávja a mostani magasságán marad.
4. **A víz akadály** a navigációban; az élelem, a rovarok és a jelölések nem kerülhetnek bele.
5. **Régi kolónia nem veszhet el.** A mentés a kupacot a tervrajz fölötti magasságként tárolja, ezért az új domborzatra is ráül. Ami betöltéskor vízbe vagy kő alá esne (hangya, élelem, jelölés, őrhely, út), a legközelebbi járható helyre kerül. Régi mentéses teszt őrzi.
6. **A hangyák nem változnak,** sem a modelljük, sem a színük.
7. **Keret:** a `docs/REALISM.md` teljesítménykerete marad.

A munka négy lépés az M9-02 előtt: M9-01b (fű, talaj, háttér), M9-01c (domborzat), M9-01d (növények, gyökerek, kövek), M9-01e (vizek).

## Következmények

- A felülnézeti kép is megváltozik. Az M9-01b eddigi megkötése („a felülnézeti kép nem változhat”) megszűnik.
- Az új domborzat és a víz megváltoztatja az útvonalakat, ezért az M9-01c és az M9-01e után `pnpm calibrate` kell.
- A hangya-mód irányítása (M9-02) négy lépéssel később jön, viszont már a végleges terepre készül.
- A 20 m-es erdő ugyanezt a füvet és talajt kapja, a kézzel tervezett részek viszont csak a középső tisztáson lesznek.

## Elvetett lehetőségek

- **Egybefüggő rét, csak az utakon ösvénnyel:** az ösvényen kívül a hangya továbbra sem látszana.
- **Csak látványbeli egyenetlenség:** nem érinti a modellt, de a terep nagyjából sík maradna.
- **A patakpart vagy a kanyon fő hangulatként:** egy-egy részként kerülnek a pályára.

## Mérés az M9 végén (2026-12-23)

A dombok és a tócsa miatt az élő hangyák kissé kevesebbet hordanak, ezért a távolléti hordás hatékonysága 0,95-ről 0,88-ra csökkent (`AWAY_BALANCE.efficiency.haul`). Az 50 dolgozós kalibráció tizenkét seed összegét nézi, mert egy-egy futás azon múlik, mikor akadnak rá a felderítők az élelemre.
