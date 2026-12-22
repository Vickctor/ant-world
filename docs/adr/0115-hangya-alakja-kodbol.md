# ADR-0115: A hangya alakja kódból, a Blenderben készült csontvázon

- **Állapot:** Elfogadva (MR-03; a tulajdonos átvételével)
- **Dátum:** 2026-12-23

## Kontextus

A minta ([ADR-0112](0112-realisztikus-latvany-a-pwa-ban-mintajelenettel.md)) szőrös, fényes hangyáját kód rajzolja, 18 külön részből, képkockánként CPU-n mozgatva. A játékban több száz hangya mozog csonttáblából, szintenként egy rajzolási hívással, és a klipek (járás, etetés, tetem) a Blender-receptekből jönnek.

## Döntés

- **Az alak kódból, a mozgás a Blenderből.** A betöltő a `.glb` csontvázára építi rá a minta részeit nyugalmi pózban (`crowd/antMesh.ts`), minden részt egyetlen csonthoz kötve. A klipek és a csonttábla nem változtak, ezért a mozgás ugyanaz. A talpak a forrásmanifest talppontjaira kerülnek (a futásidejű manifest új `feet` mezője): a pipeline talpellenőrzője minden szinten, minden klipben 2% alatti csúszást mér. A dolgozó és a királynő arányai az `antBuilds.ts`-ben vannak.
- **Négy részletességi szint:** szőrös (33 ezer háromszög), közeli (7100), közepes (1400), távoli (350). A szőrös szintből egyszerre legfeljebb 10 hangya látszik a magas, 6 a közepes és 0 az alacsony fokozaton; a többi a következő szintet kapja.
- **Kitin a tömeganyagban.** A `CrowdMaterial` fényes, vékony helyeken áteső fényű; a kinézetsor, a világosságszórás, a teli begy és a cipelt darab megmaradt. A zsákmányrovarok az MR-06-ig a régi, lapos anyagot kapják.
- **Fiókák és készletek példányosított kupacokban** (`nest/Heap.ts`), áteső fényű anyaggal (`SoftMaterial`).
- **A készlet- és a kincskamra mutatja, mi van benne:** mézharmatcseppek, fehérjemorzsák, ritka anyagok a kamra telítettsége szerint, és a még ki nem hordott hulladék. A már meglévő `Chambers` és `Waste` lekérdezést olvassa, a modell nem változott.
- **Közelebb lehet menni:** a kertben 40 helyett 22 mm-ig, a fészekben 5 helyett 8-szoros nagyításig.

## Következmények

- A hangya alakja a kódban módosítható, Blender nélkül; a csontváz és a klipek továbbra is a receptből jönnek. A receptben lévő hangyaháló a játékban már nem látszik, a pipeline szerződéséhez és a talajkontaktus ellenőrzéséhez marad.
- A `brood.glb` kellékeit a játék már nem használja; a nézegető és a rajzkészítő eszköz (`tools/art`) igen.
- A magas szint közeli kertnézete 7,3 ms maradt a 8 ms-os keretből: az MR-04 növényeinek ennyi helyük van.

## Elvetett lehetőségek

- **Az új háló Blenderben:** ugyanazt az alakot másodszor is meg kellett volna írni Pythonban.
- **A minta mozgatója a játékban:** hangyánként 18 rajzolt rész és CPU-munka; 300 hangyánál nem fér bele.
