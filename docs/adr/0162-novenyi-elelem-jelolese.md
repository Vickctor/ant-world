# ADR-0162: A gyümölcs, a termés és a mag messziről látható jelölése

- **Állapot:** Elfogadva (a tulajdonos kérésére; a kinézet Claude javaslata)
- **Dátum:** 2026-12-30

## Kontextus

A rovarok tűi ([ADR-0158](0158-rovarok-jelolese.md)) óta a vadászat lehetőségei messziről is látszanak, a lehullott gyümölcs viszont csak közelről vehető észre a fű és a levelek közt. A tulajdonos ugyanolyan jelölést kért a növényi élelemnek is.

## Döntés

- Minden **növényi élelem** fölött, amelyet a kolónia látott, tű áll: sötét korongon rózsaszín gyümölcs zöld levéllel. Ide tartozik az erdő gyümölcse, a makk, a mogyoró és a mag.
- A tű szabályai ugyanazok, mint a rovaroké: a képernyőn mindig ugyanakkora, közelről elfogy, hangya-módban és a fészekben nincs.
- **Romlott vagy elfogyott darabon nincs tű.** A rothadó gyümölcs megtartja, mert a hangyák a levét még isszák.
- **A tűre kattintás az élelemre kattintás:** megnyitja a kártyáját, osztaggal pedig a gyűjtés célja lesz. Ahol egy rovar tűje is ott van, a rovaré az elsőbbség, és az látszik felül.
- Feromonút rajzolásakor a tű nem számít, hogy a vonal ne ugráljon.

## Következmények

- Csak a nézet változik; mentés, szimuláció és a rejtett élelem szabálya nem.
- Egy rajzolási hívással több, képkockánként nincs allokáció.
- A tűt a közös `PinMarks` rajzolja, a kert kattintásait a `GameScene`-ből kivált `GardenPicks` dönti el.
- Új növényi élelmet a `FoodPins` listájába kell felvenni.

## Elvetett lehetőségek

- **Minden élelem jelölése:** a vízcseppek, a mézharmat és a tetemek tűivel zsúfolt lenne a kép; a kérés a növényi élelemről szólt.
- **Fajonként külön tű:** 24 képponton a bogyók nem különböztethetők meg, a kártya megnevezi őket.
