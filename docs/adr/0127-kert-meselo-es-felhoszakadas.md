# ADR-0127: Kert-mesélő és felhőszakadás

- **Állapot:** Elfogadva (a tulajdonos döntései)
- **Dátum:** 2026-12-23

## Kontextus

Az M5-03 ritka, nagy tétű eseményeket hoz, döntéssel és következménnyel. A lépés túl nagy volt egyben, ezért kettébontottuk: az M5-03a a közös keret és a felhőszakadás, az M5-03b a lakoma és a veszteségek magyarázata.

A tulajdonos döntései:

- Normál módban 2–3 naponta jön valami.
- Nyitott bejáratnál a víz gyorsabban és mélyebbre folyik, mint esőben. Fiókák és dolgozók is megfulladhatnak, a királynő soha; a sekély raktárból elázik valamennyi.
- A döntés kártyán jön, a gombok rögtön parancsot küldenek, a játék 1×-re lassít.
- A lakoma évszakonként más lesz.

## Döntés

- **Kert-mesélő** (`StorySystem`): 2–3 kerti naponta, nappal dönt. A napot, a percet és a sorsolást a seed és a nap adja, így élőben és távollétben ugyanaz. Az esély évszaktól és módtól függ (nyáron 60%, tavasszal és ősszel 50%, télen 0; gyerekmódban ×0,6, valósághűben ×1,2). A lakoma elkészültéig a többi alkalom csendes.
- **Kímélet:** 20 dolgozó alatt nem jön vihar. Gyenge (40 fő alatti vagy nélkülöző) kolónia nem kap kettőt egymás után, sem olyankor, amikor pók jár az erdőben. Gyerekmódban soha nem jön két rossz esemény egymás után.
- **Felhőszakadás** (`Storm`, az időjárás része): 1–2 órával előre látszik, két óráig tart. Az óráit az időjárás-lánc esőnek adja, ezért az előrejelzés, az önműködő zárás és a talaj ugyanazzal az esővel számol. A lezárt bejáratot a vihar végéig nem nyitják ki maguktól.
- **Víz:** az esőé 36, a felhőszakadásé 48 voxel mélyre ér, két és félszer gyorsabban. A fiókamentés célja ehhez igazodik.
- **Veszteség** (`FloodSystem`): tízperces résenként számol, ezért lépésméret-független. Végig nyitott bejáratnál a dolgozók kb. 4%-a és az elérhető raktárak készletének 30%-a vész oda. Valósághű módban kétszer annyi hangya, gyerekmódban senki, és feleannyi élelem.
- **Távollét:** ha a játékos nem volt ott az előjelnél, vagy a vihar előtt elment, enyhe vihar jön: közönséges eső vize, fele veszteség.

## Következmények

- 57-es séma: `world.story` és `world.weather.storm`. Régi mentésben még nem volt esemény, az első 2–3 nap múlva jön.
- Új halálok: `flood`.
- A számok a játék saját számai, nem mért adatok; az M11-05 kiegyensúlyozása felülvizsgálja őket.

## Elvetett lehetőségek

- **Külön vihar-időjárás (új `WeatherKind`):** minden évszaktáblát, nézetet és szabályt bővíteni kellene, pedig a hangyáknak ez is eső.
- **A döntési jegyzet (ADR-0039) bővítése:** az a munkamegosztást tolja el egy időre, itt viszont közvetlen parancsok kellenek, visszaszámlálással.
