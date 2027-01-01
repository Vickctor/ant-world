# ADR-0167: Eleven erdő – nagy állatok, új veszélyek és állandó mozgás a nászrepülés előtt

- **Állapot:** Elfogadva (a tulajdonos döntései)
- **Dátum:** 2026-12-30

## Kontextus

A tulajdonos szerint az erdőben kevés a mozgás: a lepke, a katica és a csiga ([ADR-0122](0122-erdoreszek-es-elet.md)) ritka, és semmi nem lép kapcsolatba egymással. A nászrepülés magában kevés lenne a játék végére; előbb fantáziadús, részletgazdag élmény kell. A ragadozók közül a madár, a hangyaleső és a katica eddig az MVP utánra (M12) volt téve.

## Döntés

Új mérföldkő: **MV – Eleven erdő**, még az MVP-ben. A sorrend: **MV → M8-17 (2027-01-01-jén elvetve) → M11-01 – M11-04 → M6 → M11-05, M11-06.** Ez módosítja az [ADR-0126](0126-naszrepules-a-vegen.md) sorrendjét: a nászrepülés a legutolsó játéktartalom, csak a kiegyensúlyozás és az átvétel követi, mert azok a nászrepülésig játsszák végig a játékot.

A tulajdonos döntései:

- **Mozgalmasság:** közelről szinte mindig mozog valami a képen, és pár percenként jön egy kisebb jelenet.
- **Kismadár:** árnyéka átsuhan, leszáll, ugrál, forgatja a fejét, csipeget. Magot, rovart és néha hangyát eszik. Gyerekmódban csak magot.
- **Új veszélyek:** kismadár, hangyaleső, kifejlett katica a levéltetveken, béka vagy gyík. Rivális hangyák nem jönnek.
- **Veszteség:** egy nagy állat normál módban akár 5–10 hangyát is elvihet, de a veszélyes látogatás ritka, és mindig van előjele, amely időt ad a riadóra.
- **Ártalmatlan élet:** repülők, talajlakók, mozgó környezet, és ritkán egy nagy látogató (sün, mókus).
- **Tápláléklánc:** az állatok egymásra is hatnak, látványosan; a maradékot a hangyák hazahordhatják.
- **Jelenetek:** hang és egy kattintható jel a kép szélén, amely odaviszi a kamerát; magától a kamera nem mozdul. Amit a játékos meglesett, lapot kap a terepnaplóban, rövid érdekességgel.
- **Első lépés:** a kismadár, teljes jelenettel.

Ezekből következő szabályok:

- **Ami hat a kolóniára, a modellben él; ami csak látvány, a nézetben.** A veszélyes és az élelmet érintő állatok seedelt, a fali idő réseihez kötött látogatások, távolléti párral (mint a pók). A dísz-állatok mozgása az idő tiszta függvénye (mint a `ForestLife`), nem kerül a mentésbe.
- **Kímélet:** az 5–10 hangya felső határ, nem átlag. Kis kolónia arányosan kevesebbet veszít, gyenge kolóniára nem jön két csapás egymás után (a kert-mesélő szabálya, [ADR-0127](0127-kert-meselo-es-felhoszakadas.md)). Gyerekmódban senki nem pusztul el. Távollétben a [ADR-0143](0143-szukosseg-es-tet.md) hatodos határa a madárra, a békára és a gyíkra is érvényes.
- **Minden veszély ellen van válasz**, a meglévő parancsokkal: riadó, fedett út, őrség, osztag, elkerülő jelölés.
- **A régi mentések hangya elvesztése nélkül töltődnek be**; az új látogatók csak a betöltés után, előjellel jönnek.
- **Teljesítmény:** nagy állatból egyszerre legfeljebb egy van a képen. A dísz-állatok száma a minőségi szinthez igazodik; „Kevesebb mozgás” beállítással megállnak.
- **Fajok és számok:** forrásból, a lépés elején.

## Következmények

- Az MVP hat lépéssel hosszabb; a tulajdonos kérésére ennél több nem lehet. Ha egy lépés túl nagy, a tartalmából hagyunk el.
- Az M12-ből a hangyaleső, a katica és a madár ide kerül; ott a fátyolka, az élősködő királynő és a határháború marad.
- A nagy állatok a hangyáknál több tízszer nagyobbak: a modellhez, a csontvázhoz, az árnyékhoz és a kamerához új megoldás kell. Ez a legnagyobb kockázat, ezért jön elsőként a madár.
- A bevezető (M11-01) a nászrepülés előtt készül, ezért az M6-02 kiegészíti a sajátjával.
- Nyitott marad, hogy az utódlás (új kolónia egy leánykirálynővel, M15) bekerüljön-e az MVP-be; az M6 előtt döntünk róla.

## Elvetett lehetőségek

- **Csak dísz-állatok:** több mozgás lenne, de új döntés nem.
- **Rivális hangyák portyája:** a tulajdonos nem választotta; a határháború az M12-ben marad.
- **A kamera magától a jelenetre ugrik:** kizökkenti a játékost abból, amit éppen csinál.
