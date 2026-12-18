# ADR-0088: A nagy erdő: 2 × 2 m, a régi kert tisztás a közepén, csempénként betöltve

- **Állapot:** Elfogadva; a 2 × 2 m-es csempés M7-02b-t felülírja: [ADR-0090](0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md)
- **Dátum:** 2026-12-18
- **Lépés:** M7-01 (mérés); az M7 mérföldkövet átírja, és az M7-01 – M7-05-öt az M5-03 elé hozza (kiegészíti az [ADR-0083](0083-hullamok-elobb-latvany-es-jatekelmeny.md) sorrendjét)

## Kontextus

A tulajdonos jóval nagyobb felfedezhető területet kért, és azt, hogy a dolgok csak akkor töltődjenek be, amikor felfedezték őket. A hadiköd ([ADR-0086](0086-hadikod.md)) már tudja, hol járt a kolónia. A kert most 50 × 50 cm, a felszíni navigációs rács 5 mm-es (100 × 100 cella).

A tulajdonos döntései (2026-12-18):

- **Méret és hely:** 2 × 2 m, az M5-03 előtt. Az egész vegyes erdő, a régi kertfolt változatlanul a közepén tisztásként; a felületen „kert” helyett „erdő”.
- **Elemek:** rönkök és gyökerek, moha és páfrány, gombák, tobozok és tűlevelek, avar a fák tövében, 1–2 nagy fatörzs gyökérzettel. Mivel a fák hangyaléptékben 20 m magasak, kis fák és csemeték is kellenek, amelyek lombja belefér a képbe.
- **Élet:** dús zöld, fű mindenütt; virágok és élénk színek; mozgó dísz-állatok (lepkék, katicák, csigák); szél, fényfoltok, porszemek. A formák szabálytalanok és természetesek, nem négyzetesek.
- **Hatások:** finom területhatások (járássebesség, talaj, élelem és rovarok fajtái).
- **Kamera:** az egész erdő fölé húzható.
- **Láthatóság:** a fű közelről lapul, és széthajlik a hangyák körül, hogy a hangyák és az elemek a sűrű fűben és az avarban is látszanak.
- **Teljesítmény:** gyengébb, integrált GPU-s laptopon is kb. 60 fps.
- **Régi játékosok:** a mentett kolónia nem veszhet el; rövid hír mutatja be az erdőt.
- **Lépések:** előbb mérés helyettesítőkkel, aztán a terület, a modellek két részben, végül a láthatóság.

## Mérés (M7-01)

`/?spike=garden&size=50|100|200`, 300 hangya mind a felszínen, közepes fű, `pnpm test:perf tests/perf/forestSize.perf.ts`, Apple M5 Pro, headless Chrome. A 100 és 200 cm-es jelenet a régi folt köré rakott helyettesítő erdő: kb. 42 000 fűcsomó és 0,8–1 millió háromszög 2 × 2 m-en, minden egyszerre betöltve és rajzolva.

| Méret | CPU p95, 4× lassítva (WebGPU / WebGL 2) | GPU egy rajzolásra, áttekintés | Távolságmező (cellák) | NPC-tick | Mentés: látás + nedvesség | JS-halom |
| --- | --- | --- | --- | --- | --- | --- |
| 50 cm | 2,1 / 1,6 ms | 0,86 / 1,99 ms | 0,72 ms (8 859) | 0,37 ms | 11 + 12 KB | 28 MB |
| 100 cm | 3,5 / 2,7 ms | ≤ 1,72 / ≤ 2,76 ms | 1,37 ms (33 803) | 0,41 ms | 46 + 47 KB | 39 MB |
| 200 cm | 7,8 / 6,6 ms | ≤ 4,66 / ≤ 5,70 ms | 5,44 ms (145 105) | 0,36 ms | 183 + 188 KB | 61 MB |

A „≤” felső korlát: ott a telítéses mérésben már a CPU is korlátozott. A ritkább, korábbi helyettesítő erdővel (fű csak a régi folton) 2 × 2 m-en a CPU p95 2,2–2,5 ms, a GPU 1,10 / 1,94 ms volt.

Mit mutat:

- **A fű a CPU-keret gondja.** Minden képkockában mind a 42 000 csomót végigjárja a ritkítás; 2 × 2 m-en a CPU p95 7,8 ms, a keret 6 ms.
- **A GPU-n a mindent egyszerre rajzolás a gond.** Az áttekintő kép 2 × 2 m-en 4–6 ms az M5 Pro-n, ami gyenge laptopon sokszorosa.
- **A távolságmező 400 × 400-as rácson keret fölött van:** 5,4 ms, a keret 0,33 ms (1 ms ÷ 3, ADR-0015).
- **A mentés és a memória elfér:** a két rács együtt kb. 370 KB JSON-ban, a halom kb. 60 MB.
- **A hangyák tickje nem függ a mérettől.**

## Döntés

**2 × 2 m-es vegyes erdő, a régi kertfolt a közepén változatlanul, tisztásként.** A felületen „erdő”. A világ 5 mm-es rácsa marad, de minden, ami a mérettel nő, csempékre bomlik:

- **Csempék:** a talaj, a kellékek és a fű 25 cm-es csempékre bomlik (8 × 8 csempe), mindegyik saját rajzolási egységgel és saját fűtárolóval. Csak a felfedezett csempék töltődnek be (a hadiköd `explored` rácsa szerint, egy csempényi peremmel); a fel nem fedezett erdő halvány, egyszerű talaj és sziluett. A látótéren kívüli csempét nem rajzoljuk és nem ritkítjuk.
- **Fű:** a ritkítás csempénként, csak a látható csempéken fut; távol a csempe egyetlen kevésbé sűrű változatra vált.
- **Útkeresés:** a távolságmező csempénként vagy durvább rácson épül, és csak a cél környékén finomodik (az M7-02 elején mérve, keret: 0,33 ms).
- **Mentés:** a látás- és a nedvességrács ritkán, csak a nem alapértékű csempékkel kerül a mentésbe. A régi mentések kertje a közepére kerül (migráció és golden save), a kolónia érintetlen.
- **Sorrend:** M7-01 mérés → M7-02 a nagy erdő (terület, csempék, migráció, hír) → M7-03 erdei modellek I (fák, csemeték, bokrok, rönkök, avar) → M7-04 modellek II és élet (virágok, gombák, páfrány, moha, dísz-állatok, fény, területhatások) → M7-05 láthatóság a fűben és az avarban → M5-03 nagy események → M7-06 hálószövő pók → M7-07, M7-08 erdőrészek (a korábbi „kertrészek”).
- **Formák:** a csupasz földfolt, a tisztás széle és az erdő foltjai szabálytalan, hullámzó körvonalak, sehol nem négyzetek vagy egyenesek.

## Következmények

- A kert négyszer szélesebb, a terület tizenhatszoros; a felderítés, az utak és a veszélyek messzebbre nyúlnak.
- A csempézés minden nézetet érint (talaj, kellékek, fű, köd), és a világmodellt is (navigáció, látás, nedvesség); az M7-02 ezért nagy lépés, szükség esetén kettébontjuk.
- A régi mentések betöltése a szabály szerint kötelező: migráció, golden save, és a kolónia sosem indul újra.
- A mérőjelenetben a teljes, dús erdő egyben marad mint felső korlát; a csempés változat az M7-02 mérésében hasonlítható hozzá.

## Elvetett lehetőségek

- **1 × 1 m:** a régi terv; a tulajdonos nagyobb felfedezést kért, és csempézéssel a 2 m is elfér.
- **Minden egyszerre betöltve:** a mérés szerint 2 × 2 m-en a CPU- és a GPU-keretet is túllépi.
- **Durvább, 10 mm-es navigációs rács mindenhol:** a hangya 6 mm-es; a tisztáson a 5 mm-es rács pontossága kell, ezért csak az útkeresés durvul el ott, ahol szabad.
- **Valós léptékű fák lombbal:** hangyaléptékben a lomb a kép fölött volna; helyette kis fák és csemeték adják a zöldet.
