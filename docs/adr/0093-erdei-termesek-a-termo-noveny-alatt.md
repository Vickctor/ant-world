# ADR-0093: Erdei termések a termő növény alatt; az almaszelet és a keksz eltűnik

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-18

## Kontextus

A tisztáson eddig almaszelet és kekszmorzsa is feküdt, ahogy a régi kertben. Az erdőben (M7-02, [ADR-0088](0088-nagy-erdo.md)) ez nem hiteles. A tulajdonos azt kérte, hogy az erdőben ne almaszelet legyen. Helyette legyenek erdei bogyók, lehullott és rothadó gyümölcsök: különböző növények termései, amelyeket a hangyák valóban megrágnak.

A tulajdonos döntései (2026-12-18):

- mind a négy csoport kell: bogyók, lehullott gyümölcs, rothadó gyümölcs, makk és mogyoró;
- a termés a termő növény alatt fekszik;
- az almaszelet és a keksz mindenhonnan tűnjön el;
- az évszak fajonként számít.

## Döntés

- **Kilenc új élelemfajta:**
  - szamóca, málna, szeder, fekete áfonya és kökény;
  - vadalma és vadkörte;
  - makk és mogyoró.

  Mindegyik a `FOOD_KINDS` végére került, a `puddle` után, így a régi kódok nem változnak. A modellek új receptből készülnek (`assets-src/recipes/fruit.py`).
- **A növények fajt kapnak:**
  - A bokor lehet málna, szeder, áfonya, mogyoró vagy kökény.
  - A fiatal fa lehet fenyő, tölgy, vadalma vagy vadkörte.
  - Az aljnövényzet foltjainak kb. harmada erdei szamóca.
  - A két nagy törzs egyike öreg tölgy.
  - A faj a dolog seedjéből jön (`forestSpecies`), ezért minden játékban ugyanaz az erdő.
  - A bokrok, a fák és a szamócafoltok saját rajzot és saját kártyát kapnak, forrással.
- **A termés a termő növény alatt fekszik** (`FruitBearers`):
  - A bokornál a lombja szélén és kicsit azon túl.
  - A fiatal fánál a koronája alatt.
  - A tölgynél a törzs négyszeres sugarán belül.
  - A szamócánál a foltban.

  A felderítő, amelyik talált egy szedret, tudja, hol lesz a következő. A termést egy saját seedelt húzás adja tízpercenként (`FoodSpawner.drawFruit`, egy saját azonosítóval a résben). Minél többet terem egy növény, annál valószínűbb. Eső alatt nem hullik termés.
- **Évszak fajonként:**
  - a szamóca késő tavasszal és nyáron érik;
  - a málna és az áfonya nyáron;
  - a szeder nyár végén és ősszel;
  - a vadalma, a vadkörte, a makk és a mogyoró ősszel;
  - a kökény ősszel és télen.

  Télen csak a kökény, a makk és a kevés megmaradt alma fekszik a növények alatt.
- **A tisztás termő növényei:** kézzel elhelyezett, napos növények a fészek körül: három szamócafolt, egy málnabokor és egy vadalmafa. A napon négyszer annyit teremnek, mint az árnyékban. Nyáron napi 3–4 termés hullik a tisztásra, kb. 140 mg cukorral, ősszel több. Ez pótolja a régi almaszelet és keksz cukrát, így a nyári hét egyik módban sem fogy ki a cukorból. A helyük kerüli a régi kert köveit, leveleit, növényeit, a bejáratot, a szemétdombot és a golden save-ek élelmét.
- **Rothadás:** a puha gyümölcs egy idő után rothadni kezd: megbarnul, megpuhul, de a hangyák még isszák a levét. Az élelem kártyáján ilyenkor ez áll: „Rothad”. Később megpenészedik, és eltűnik. A rothadás a lerakás idejéből számolódik, nem kerül a mentésbe. A makk és a mogyoró nem rothad, csak lassan megromlik.
- **Az almaszelet és a keksz eltűnik:** a súlyuk nulla, ezért nem jönnek többé, és a debug panelről is lekerültek. Egy régi mentés darabjai ott maradnak, amíg el nem fogynak.
- **Hivatkozások átállítva:**
  - A „keksz” bélyeget a makk és a mogyoró is megadja, a címe „Makk és mogyoró”.
  - Az „alma” bélyeget bármelyik lehullott gyümölcs megadja, a címe „Lehullott gyümölcs”.
  - A küldetések élelem-jutalma áfonya.
  - A krónika lakomája vadalma vagy vadkörte.
- A tisztás tízperces esélye a két kiesett fajta nélkül számolódik újra. A rovar súlya marad, ezért a fehérje nem csökken.
- A mentés sémája nem változik. A régi mentések betöltődnek, és a következő réstől az új számokkal jön az élelem.

## Következmények

- Az erdőben a terméshez a növényt kell megtalálni. Ez a felderítést és a feromonutakat jutalmazza (MS-04, MS-06).
- Ősszel bőven van cukor, tavasszal kevés: a tavasz a levéltetvekre és a magvakra épül.
- A nyári hét normál módjának alsó határa 90-ről 85 hangyára csökkent: a 23-as seeddel a 7. napon 89 hangya van, cukorhiány nélkül.
- A `FOOD_KINDS` most 30 fajta. A hordott falat színei is eltolódtak, de a hangyák nem mentődnek, így ez nem gond.

## Elvetett lehetőségek

- **Az almaszelet megtartása a tisztáson:** a tulajdonos mindenhonnan ki akarta venni.
- **Csak több mézharmat a kiesett cukor helyett:** egyszerűbb lett volna, de akkor a tisztáson nem lenne termés. A tulajdonos a termő növény alá kérte a termést.
- **A rothadás mentése:** fölösleges, mert a lerakás idejéből mindig kiszámolható.
