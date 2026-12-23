# ADR-0116: Közös növény- és tárgyanyag, levél- és kéregképpel

- **Állapot:** Elfogadva (MR-04; a tulajdonos átvételével)
- **Dátum:** 2026-12-23

## Kontextus

A kert és az erdő minden kelléke egyetlen, színpalettából festett anyagot használt: a háromszög UV-pontja egy színcellára mutatott. A sokszögekből álló levelek és a sima törzsek a szkennelt talajon játéknak látszottak. A `SeasonLook` is a palettából tudja, mi növény, tehát a paletta nem hagyható el egyszerűen.

## Döntés

- **A palettacella marad az alap, a cellán belüli hely új jelentést kap.** A cella pontos közepe sima felület. Bármely más pont a levélatlasz vagy (a kéregcelláknál) a kéregkép egy helye. Így a glb szerződése, a meshopt-tömörítés, az évszakok és a termés elrejtése változatlan, és minden kellék egy anyag marad.
- **Egy táblázat mondja meg, mi miből van** (`gfx/realistic/surfaceTable.ts`): érdesség, áteső fény, erezet, kéreg, moha. Teszt veti össze a `palette.py` celláival.
- **`NatureMaterial`:** levélmaszk az árnyékban is, normáltérkép, áteső fény, kéregdombor, moha a törzsek alján és tetején, kőszemcse.
- **Levelek hajtott lapokból**, az atlaszból kivágva. A receptek kerete megnőtt, a részletességi szintek megmaradtak.
- **A levélatlasz és a kéregkép saját szkriptből készül** (`tools/art/surfaces`). Az atlasz az ambientCG CC0 levélképeire épül, a kéreg teljesen számított, nem fénykép.
- **Fű két csomóval:** közel öt, távol három háromszög szálanként, hajlással, erezettel, áteső fénnyel.
- **Az aljnövényzet a játékban új, kódból készült alakokat kap** (`app/scene/forest/undergrowth`). A régi helyettesítő erdő a mérőjelenethez (`app/spike/forest`) költözött.

## Következmények

- Új növényhez elég a recept és a táblázat egy sora; új kép vagy anyag nem kell.
- A cellán belüli hely miatt az UV 14 bites (`OPTIMIZE_VERSION` 3); a paletta képét ezért nem szabad átméretezni.
- Az anyag nem másolható a saját színével együtt közvetlenül: árnyalt másolathoz a `tintedCopy` kell (romlott étel).
- Az MR-05 a fák és a háttér munkáját erre az anyagra építi.

## Elvetett lehetőségek

- **Külön anyag levélnek, kéregnek, kőnek:** kellékenként két-három rajzolási hívás lett volna egy helyett.
- **Letöltött kéreg- és mohaszkennek:** fényképszerűbb lenne; a letöltéshez a tulajdonos engedélye kell, ezért nyitott kérdés maradt.
