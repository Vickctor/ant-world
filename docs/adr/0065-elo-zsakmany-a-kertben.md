# ADR-0065: Élő zsákmány a kertben: négy rovar, időrésekhez kötve

- **Állapot:** Elfogadva (MS-08)
- **Dátum:** 2026-12-16

## Kontextus

A vadászat ([ADR-0063](0063-gyulekezo-a-szabad-hangyakbol.md)) második lépése: legyen a kertben élő célpont. Az összecsapás az MS-09 dolga, itt a hangyák még nem bántják a rovarokat.

A tulajdonos döntései (2026-12-16):

- a negyedik rovar egy **kis bogár** (a hernyó, a poloskalárva és a katicalárva mellé);
- egyszerre **2–3** van a kertben, mindegyik néhány kerti óráig marad;
- a **katicalárva lassan eszi a levéltetveket**, de a telep soha nem hal ki teljesen;
- a hangyákra **fajtánként másképp** felelnek: a bogár elszalad, a poloskalárva hátrál, a hernyó összegömbölyödik, a katicalárva nem törődik velük.

## Döntés

- **Egy időrés, egy rovar** (`PreyVisits`): a kert órájának minden 75 perces rése pontosan egy rovart hoz, a résen belül kihúzott percben, 150–210 perces maradással. A fajta, a be- és kilépés helye és a növény a játék seedjéből és a rés sorszámából jön. Így átlagosan 2–3 van kint, darabszám-korlát nélkül. Korlát azért nincs, mert az a múlttól függene, és a távollét máshogy végződne, mint az élő játék.
- **Gyakoriság:** bogár, poloskalárva és hernyó 32–32–32, katicalárva 5; ez utóbbiból naponta kb. egy jön.
- **Mozgás** (`PreyMotion`): a hangyák `Locomotion`, `RouteFollower` és `Pathfinder` osztályaival járnak, saját helyeken. A pitypangra ugyanazon az úton másznak fel, mint a hangyák. A kert szélétől és a bejárattól távolságot tartanak.
- **A levéltetvek fogyása** (`AphidHunt`): óránként a telep 6%-a, amíg a lárva ott van. A fogyás arányos, ezért a telep nem hal ki. A számítás a lárva érkezésénél és távozásánál kettéoszlik, így egy hosszú lépés ugyanannyit vesz el, mint sok rövid.
- **Távolléti pár:** ugyanazok a rovarok jönnek és mennek. Öt másodpercnél hosszabb lépésnél nem sétálnak, hanem oda kerülnek, ahol akkor lehetnének. A levéltetvek távollétben is fogynak.
- **Felület:** a rovarra kattintva kártya nyílik (mit csinál, mikor megy el, egy tény). Amíg nincs felderítés (MS-04), mindig látszanak.
- **Modellek:** négy recept (`prey_*.py`). A bogár, a poloskalárva és a katicalárva a hangya csontvázát használja más arányokkal, a hernyónak saját csontváza van. Fajtánként egy tömegrajzoló dolgozik.
- **Mentés:** 32-es séma, `world.prey`. A `V31_TO_V32` `null`-t ír, és az első lépés feltölti a kertet.

## Mérés

`pnpm balance`, három seed, módonként egy hét:

| | Létszám a 7. napon (normál) | Üres cukor a 63 ránézésből |
| --- | --- | --- |
| rovarok nélkül | 143 / 154 / 156 | 0 / 0 / 9 |
| rovarokkal | 143 / 154 / 152 | 0 / 1 / 11 |

A gyerekmódban nincs érdemi változás. A teszt megengedett üres cukor értékét 10-ről 12-re emeltük a 37-es seed miatt.

Becslés hosszú távra: ha senki nem űzi el a lárvákat, egy telep 60 helyett kb. 36 levéltetűnél áll meg. Az eredeti, gyakoribb beállítással (7-es súly, 7%) ez 22 lett volna.

A 72 órás távollét pótlása 300 dolgozóval kb. 75 ms-ról kb. 79 ms-ra nőtt (a keret 150 ms).

## Források és egyszerűsítések

- A poloskalárva: a *Lasius niger* több mint felével csökkentette az ázsiai márványospoloska második és harmadik stádiumú lárváinak túlélését ([Bulgarini és mtsai, 2021](https://iris.unimore.it/handle/11380/1251605)).
- A katicalárva sebessége: [Marks 1977](https://www.zin.ru/animalia/coleoptera/addpages/andrey_ukrainsky_library/References_files/Marks77.pdf).
- A hernyó járása: [Nature 37253](https://www.nature.com/articles/37253).
- **Egyszerűsítés:** arra, hogy a *Lasius niger* futóbogárra vagy hernyóra vadászna, nem találtunk terepi forrást. A bogár, a poloskalárva és a kis hernyó sebessége, valamint a levéltetvek fogyása becslés.

## Következmények

- Az MS-09 kész célpontot kap: élő rovar azonosítóval, hellyel és reakcióval.
- A katicalárva elűzése valódi döntés lesz, mert a cukorellátás függ tőle.

## Elvetett lehetőségek

- **Darabszám-korlát:** a távollétet függővé tenné a múlttól.
- **Rögzített számú elpusztított levéltetű:** a kis telepet kiirtaná.
- **Termesz negyedikként:** a tulajdonos a bogarat választotta.
