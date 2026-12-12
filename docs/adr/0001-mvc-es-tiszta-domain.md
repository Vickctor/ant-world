# ADR-0001: MVC rétegek és tiszta, determinisztikus modell

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-12

## Kontextus

A cél tiszta, OOP, MVC felépítésű kód, ami az MVP után is jól bővíthető. A játék napokig fut valós időben, a távollétet gyorsan ki kell számolni, és a játékszabályokat tesztekkel kell védeni, mert a kódot sok, egymást követő ülésben írjuk.

## Döntés

- A modell (`src/domain`) tiszta TypeScript: nem importál DOM-ot, Reactot, Three.js-t, és nem olvassa közvetlenül az órát vagy a véletlenszám-generátort.
- A modell determinisztikus: seedelt, forkolható `Rng`; az időt a `TimeKeeper` adja át; a napszakot egy `Calendar` porton kérdezi.
- A vezérlőréteg (`src/application`) parancsokat állít sorba, prezenterekkel view modelt készít, és portokat (interfészeket) definiál; az infrastruktúra ezeket valósítja meg.
- A nézetek (`src/view3d`, `src/ui`) csak a `SimulationPort`-on és a modell típusain keresztül látják a modellt.
- A szabályokat három eszköz kényszeríti ki: külön, DOM nélküli tsconfig a `domain`-hez; architektúra-teszt (importmátrix és tiltott tokenek); Biome import-tiltások.

## Következmények

- A szabályok és a teljes szimuláció böngésző nélkül, gyorsítva tesztelhető; a hibák `stateHash` alapján reprodukálhatók.
- A szimuláció később egy egységként workerbe költöztethető (`WorkerSimulationPort`).
- Több átadási kód (DTO-k, pillanatkép, prezenterek) kell, mint egy „mindent mindenhonnan elérünk” megoldásnál.
- A determinizmus csak azonos JavaScript-motoron garantált (a matematikai függvények motoronként eltérhetnek); böngészők közötti visszajátszást nem ígérünk.

## Elvetett lehetőségek

- **ECS-architektúra:** 300 hangyánál nincs rá teljesítményszükség, és a cél kifejezetten az OOP.
- **Közös React-állapot a játékállapotnak:** a szimuláció összekötődne a felülettel, és nem lehetne fej nélkül futtatni.
