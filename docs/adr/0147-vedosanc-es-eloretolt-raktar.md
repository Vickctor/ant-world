# ADR-0147: Védősánc és előretolt raktár

- **Állapot:** Javaslat (a szabályokat és a számokat Claude választotta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-24

## Kontextus

Az M8-03 magasított peremet kér a bejárat köré, és egy raktárat a távoli élelem mellé, amit ki is lehet rabolni. Mindkettő az ADR-0146 közös földmunkájával épül.

## Döntés

- **Egy nyilvántartás.** A `domain/works/Earthworks` tartja a sáncot és a raktárakat; mindkettő `EarthRing`, vagyis egy `BuildSite`. Építési sorrend: utak teteje, sánc, raktárak.
- **Védősánc:** 240 golyó.
  - Az eső és a felhőszakadás vizének a kész hányad szerint legfeljebb 70%-át tartja kint. A bejárat lezárása továbbra is többet ér, de az leállítja a munkát, a sánc nem.
  - A kész sáncnál a farkaspók nem leshet a bejáratnál; az utakon igen.
- **Előretolt raktár:** legfeljebb kettő, egyenként 90 golyó, legalább 12 cm-re a bejárattól és egymástól, a belső 2 m-es kertben.
  - A 25 cm-en belüli élelmet a gyűjtők ide hordják, ha a raktár jóval közelebb van, mint a fészek. Onnan külön hordó munka viszi haza.
  - 40 mg fér bele, vízből és ritka anyagból semmi. Az élelem 30 óráig friss benne; friss adag hozzáadásakor az idő tömeg szerint átlagolódik.
  - A készlet közönséges élelemdarab (`depot`), ezért a hordás, a romlás, a kártya és a távollét változtatás nélkül működik rá.
  - Az osztagok mindig haza visznek.
- **Kirablás:** kerti naponta egy seedelt húzás raktáranként, 35% eséllyel a készlet 30–70%-a vész el. Az az őrhely védi meg, amelyik a farkaspókot is távol tartja.
- **73-as séma:** `world.works`. Régi mentésben semmi sem épült, és a játék ujjlenyomata a régi.

## Következmények

- A raktár a szeletet gyorsabban menti le a földről, de a teljes hazaút hosszabb munka: közeli élelemhez nem éri meg, ezért oda nem is hordanak.
- Feladott raktárral a benne lévő élelem elvész.
- A rablók nem látszanak, csak a hírük. Látható rivális hangyák egy későbbi mérföldkőben jöhetnek.
- Az esélyek és a méretek nincsenek a `pnpm balance`-szal beállítva.

## Elvetett lehetőségek

- **Külön raktárkészlet saját szabályokkal:** megkettőzte volna a romlást, a hordást és a távollétet.
- **Raktár bárhol a 20 m-es erdőben:** a durva rácson a hangya nem áll meg pontosan a perem mellett.
