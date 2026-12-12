# ADR-0003: Élő és távolléti munka egyetlen varrattal

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-12

## Kontextus

Élőben a hangyák ténylegesen odasétálnak az ételhez, a lárvákhoz, a szemétdombhoz. A távollét kiszámításakor ez túl drága (napokat kell másodpercek alatt lefuttatni), de az eredménynek hasonlónak kell lennie, különben a játékos igazságtalannak érzi. Ugyanez a probléma jön elő később az ezres kolóniánál is.

## Döntés

- A szabályok, a `DemandPlanner`, a `LaborAllocator` és a `WorldOps` közös.
- Csak a munka végrehajtása cserélhető (`LaborModel` stratégia): `AgentLabor` (térbeli hangyák) és `ThroughputLabor` (dolgozók × teher ÷ útidő).
- Az útidő a kolónia élő játékából mért mozgóátlag (`TripStats`, a mentés része); adat hiányában a `Pathfinder` távolságából becsült.
- Kalibrációs teszt: 10, 50, 150 és 300 hangyás kolóniák fél órán át mindkét módban, ugyanabból a mentésből; a behordás ±25%-on, a mérők és a fiókák ±10%-on belül egyezzenek.

## Következmények

- A két mód nem tud „szétcsúszni”, mert csak egy szűk réteg különbözik.
- A `ThroughputLabor` később az ezres kolónia háttérnépességét is kiszolgálja.
- A kalibrációs teszt lassabb a többinél; a CI-ban külön lépésként fut.

## Elvetett lehetőségek

- **Teljesen külön távolléti modell:** gyors, de óhatatlanul eltérne az élő játéktól.
- **Az ágensszimuláció gyorsított futtatása távollétben:** napok esetén túl lassú.
