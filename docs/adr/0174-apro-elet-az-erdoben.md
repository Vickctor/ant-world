# ADR-0174: Apró élet és mozgó környezet, csak a nézetben

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-31

## Kontextus

Az MV-03 ([ADR-0167](0167-eleven-erdo.md)) az állandó mozgást adja: repülők, talajlakók, hulló és sodródó dolgok. Ezek nem hatnak a kolóniára. Eddig a lepke, a katica és a csiga élt így a `ForestLife`-ban.

## Döntés

- **A modell nem tud róluk.** Nincs új mentett adat, nincs távolléti pár. A helyük az idő és a lakhelyük (`Home`) függvénye; csak az elugró állatoknak van saját kis állapotuk.
- **Tíz új állat, mindnek lakhelye van:** poszméh, méh, szitakötő, szúnyograj, szentjánosbogár, földigiliszta, ászkák, ezerlábú, ugróvillások, szöcske. Minden virág egy fajé, így nem ülnek egymásban.
- **Mikor van itt valaki** (`critterShares`): az évnap, a fény, az időjárás, a nedvesség és a harmat dönti el. Giliszta eső alatt és után, szúnyograj naplementekor, szentjánosbogár nyári éjjel, szöcske nyáron és kora ősszel.
- **Megijednek:** a talajlakók a hangyák járta helyekről húzódnak el, és a kattintásra is odébb mennek vagy elugranak.
- **Környezet** (`ForestAir`): egyenként hulló levél, makk a tölgyek alatt, vízcsepp a virágokról, bolyhos mag, ringó pókfonál, vonuló felhőárnyék a lombárnyék ugyanazon képletében.
- **Kártya:** mindegyik kattintható, forrásolt érdekességgel; hangya-módban a testesebbek tömörek.
- **Ár:** fajonként egy rajzolás; ami messze van a nézett helytől, nem rajzolódik. A „kevesebb mozgás” mindet megállítja.

## Következmények

- Aki elmegy, nem marad le semmiről: ezek csak látványok.
- Ha egy ilyen állat később hatna a kolóniára (például a hernyót elviszi a madár, MV-06), azt a modellbe kell tenni.
- A leveleken gördülő víz helyett a virágokról lecseppenő csepp készült el: a gördülő csepphez minden levél alakját követni kellene.
- A debug panel „Kisállatok” gombjai odaviszik a kamerát ahhoz, aki éppen itt van.

## Elvetett lehetőségek

- **Modellbeli állatok:** mentés, migráció és távolléti számolás kellett volna olyasmihez, ami semmire sem hat.
- **Blender-modellek:** az alakok kicsik és egyszerűek, kódból elég részletesek, és nem kell értük letölteni semmit.
