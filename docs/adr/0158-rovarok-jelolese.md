# ADR-0158: A rovarok messziről látható jelölése

- **Állapot:** Elfogadva (a tulajdonos kérésére; a kinézet Claude javaslata)
- **Dátum:** 2026-12-29

## Kontextus

Az [ADR-0157](0157-tobb-rovar-a-feszek-korul.md) óta szinte mindig van mire vadászni, de egy 4–6 mm-es rovar a megszokott nézetben kb. 10 képpont, a fű és a levelek közt nehéz észrevenni. Az [ADR-0072](0072-ellenfelek-jelolese-es-eselye.md) még elvetette az állandó jelölést, hogy a kert nyugodt maradjon; a tulajdonos most a jelölést választotta.

## Döntés

- Minden rovar fölött, amelyet a hangyák ismernek, egy kis **tű** áll: sötét korongon borostyán rovar, krém peremmel. A farkaspóké **piros háromszög felkiáltójellel**, ezért színek nélkül is más.
- A tű a képernyőn mindig ugyanakkora (24 képpont), bármilyen messze van a kamera, és a növények fölött látszik.
- **Közelről eltűnik:** ahogy a rovar 16 képpontról 30-ra nő, a tű elfogy. Hangya-módban és a fészekben nincs.
- **A tűre kattintás a rovarra kattintás.** A hangyáknál is előbbre való, mert fölöttük látszik.
- Az esély és a nehézség címkéje ([ADR-0072](0072-ellenfelek-jelolese-es-eselye.md)) a tű fölé került, és továbbra is csak kattintásra vagy kijelölt osztaggal jelenik meg.

## Következmények

- Csak a nézet változik; mentés, szimuláció és a rejtett rovarok szabálya nem. Amit a hangyák nem láttak, annak jelölése sincs.
- Két rajzolási hívás, képkockánként nincs allokáció.
- Új fajta magától megkapja a rovar tűjét; ha a hangyákra vadászik, a `PreyLayer`-ben kell veszélyesnek jelölni.

## Elvetett lehetőségek

- **Krémszínű korong:** kipróbálva, a fehér virágokkal összetéveszthető volt.
- **Nagyobb rovarok:** a valós méret a játék látványának alapja.
- **Csak a minitérképen jelölni:** ott eddig is látszottak, mégsem segített.
