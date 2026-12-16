# ADR-0066: Vadászat osztagokkal: a létszám dönt

- **Állapot:** Elfogadva (MS-09)
- **Dátum:** 2026-12-16

## Kontextus

A kertben rovarok élnek ([ADR-0065](0065-elo-zsakmany-a-kertben.md)), a játékosnak pedig osztagai vannak ([ADR-0064](0064-osztagok-a-szabad-hangyakbol.md)). Az összecsapás szabálya hiányzott. A nagy dolgozók külön szerepe az MS-13-ban jön.

A tulajdonos döntései (2026-12-16):

- a veszteség a csapat méretétől függ: jól méretezve 0–1 hangya, túl kevéssel 2–4, és a zsákmány elmenekül; valósághű módban nagyjából a duplája;
- a jutalom **csak fehérje**, fajtánként más, egy elhullott légy többszöröse, darabonként hazahordva;
- gyerekmódban **senki nem hal meg**: a sérült hangya kilép, hazamegy és pihen;
- a katicalárvát könnyű elűzni és nehéz megölni;
- az esélyt **egy szó** mutatja a csúszka mellett: „kevés”, „kockázatos”, „jó esély”, „biztos”;
- indítás kattintással (kijelölt osztaggal) vagy a rovar kártyájának „Vadászat” gombjával;
- a játékos bármikor visszahívhatja az osztagot; magától akkor vonul vissza, ha a harmada kiesett;
- győzelem után az osztag hazahordja a zsákmányt, és **feloszlik**.

## Döntés

- **Nincs új csapatfajta.** A `FormSquad` és a `SendSquad` kap egy `preyId` mezőt. Az osztag célja így hely, élelem vagy rovar.
- **Menet** (`HuntSystem`, `Hunting` megbízás): az osztag kb. 24 mm-re a rovar köré gyűlik, és együtt támad, amikor a háromnegyede ott van, vagy az elsők 90 másodperce várnak. A hely követi a rovart. A rovar futhat, de elfárad. A növényről lejön, ha a csapat alatta van.
- **Küzdelem** (`Struggle`): amíg hangyák tartják, három dolog halad állandó ütemben: fogy az ereje, közeledik a következő sérülés, és közeledik a kiszabadulás. A két utóbbi Poisson-folyamat. A küszöböt a rovar saját seedelt folyama adja, a haladás a mentés része. Ezért az eredmény **nem függ a lépésmérettől**, és a félbehagyott harc ugyanúgy folytatódik.
- **Erőviszony:** kiszámított „kellő létszám” fajtánként: bogár 12, poloskalárva 9, katicalárva 18, hernyó 8. Kevesebb hangyával tovább tart, négyzetesen veszélyesebb, és könnyebben kiszabadul. A kellő létszám 1,15-szöröse fölött a rovar nem szabadul ki. Akkor sem, amíg a többi hangya még csak odaér (`ringed`); enélkül a jó méretű csapat is az első másodpercekben vesztett volna.
- **Kimenetek:** elejtve; kiszabadult, de egy darabja ott maradt (a hús negyede); megmenekült; elűzve (katicalárva); visszavonultak; elment a kertből; visszahívva (távollét).
- **Zsákmány:** az elejtett rovar élelem lesz (`preyBeetle` és társai). Fehérje: bogár 1,3 mg, poloskalárva 0,9 mg, katicalárva 1,8 mg, hernyó 1,0 mg, szemben a légy 0,4 mg-jával.
- **Módok:** a `DifficultyPolicy` két új értéke: `huntKills` (gyerekmódban hamis) és `huntToll` (valósághűben 2). A gyerekmódban sérült hangya 2 kerti óráig pihen (`Squads.hurt`).
- **Távolléti pár:** távollétben a kolónia nem vadászik. Az első hosszú lépés visszahívja az osztagot.
- **Felület:** az esélyszó a tervezőn és az osztag kártyáján; a támadás kezdetén a játék 1×-re lassít; a hír elmondja, hogyan ért véget, és hány hangya esett ki; az elejtés bekerül a krónikába. Harc közben az osztag karikája és a hangyák gyűrűi eltűnnek, a zászló félreáll, hogy a harc látszódjon.
- **Mentés:** 33-as séma. A rovar ereje és sérülésszámlálói a `world.prey`-ben, az osztag vadászata és a pihenők a `directives`-ben vannak. A `V32_TO_V33` ép rovarokat és vadászat nélküli osztagokat ad.

**Saját döntéseim**, amikről a tulajdonost nem kérdeztük: sikertelen vadászat után az osztag együtt marad, és új célra vár; a támadáskor a játék lassít; a rovar 10 perc alatt szedi össze magát.

## Mérés

20 seed, 120 dolgozó, a teljes játékkal:

| Zsákmány | Csapat | Elejtve, normál | Átlagos veszteség, normál | Elejtve, valósághű | Átlagos veszteség, valósághű |
| --- | --- | --- | --- | --- | --- |
| bogár | 6 / 12 / 17 | 0 / 15 / 20 | 1,3 / 1,4 / 0,7 | 0 / 11 / 20 | 1,5 / 2,2 / 1,3 |
| poloskalárva | 5 / 9 / 13 | 0 / 16 / 20 | 1,2 / 0,9 / 0,5 | 0 / 12 / 20 | 1,5 / 1,6 / 0,8 |
| katicalárva | 9 / 18 / 25 | 0 / 14 / 20 | 1,3 / 1,3 / 0,7 | 0 / 10 / 20 | 1,6 / 2,9 / 1,3 |
| hernyó | 4 / 8 / 11 | 0 / 12 / 20 | 0,9 / 0,7 / 0,2 | 0 / 7 / 20 | 1,1 / 1,5 / 0,6 |

- **Eltérés a kért számtól:** a túl kicsi csapat átlagosan 1–1,5 hangyát veszít, nem 2–4-et. A harmadnyi veszteségnél ugyanis visszavonul: 6 hangyánál ez már a második kiesésnél megtörténik. A két kérés közül a visszavonulást tartottuk meg.
- Egy vadászat az indulástól a végéig kb. 1 perc, utána jön a hazahordás.

`pnpm balance`, normál mód, három seed; a vadászó játékos a napi negyedórás látogatásban végig vadászik:

| | Létszám a 7. napon | Üres fehérje a 63 ránézésből | Üres cukor |
| --- | --- | --- | --- |
| vadászat nélkül | 143 / 154 / 152 | 21 / 21 / 22 | 0 / 1 / 11 |
| vadászattal (8 / 5 / 8 elejtett rovar) | 157 / 161 / 161 | 20 / 16 / 14 | 0 / 1 / 10 |

A vadászat tehát érezhető segítség, de nem dönti el a hetet. Az első napokban kevés a szabad hangya, ezért vadászni inkább a hét második felében lehet.

## Források és egyszerűsítések

- Közös zsákmányszerzés: a közeli rokon *Lasius neoniger* étrendjében a zsákmány tömegének kb. 85%-át csoportok szerzik meg ([Traniello 1983](https://pherobase.com/literature/data/details/R/50413), Oecologia).
- Poloskalárva: [Bulgarini és mtsai, 2021](https://iris.unimore.it/handle/11380/1251605).
- A hangyák elűzik a katicalárvát a levéltetvektől, akár a levél széléről is ledobják; a lárva keserű testnedve csak rövid időre tartja vissza őket ([Marples 1993](https://www.zin.ru/animalia/coleoptera/addpages/andrey_ukrainsky_library/References_files/Marples93a.pdf)).
- **Egyszerűsítés:** arra, hogy hány *Lasius niger* kell egy élő rovar legyőzéséhez, nem találtunk mérést. A kellő létszám, a küzdelem hossza, a veszteség és a hús fehérjetartalma a játék saját száma. Bogárra és hernyóra vadászó *L. niger*-ről sincs terepi forrásunk.

## Következmények

- A fehérje, a kolónia leggyakoribb hiánya, most már a játékos döntésével is pótolható.
- Az MS-11 pókja ugyanezt a küzdelmet használhatja.

## Elvetett lehetőségek

- **Egyetlen kockadobás a végén:** a harc közben nem lenne mit nézni, és nem lenne értelme visszahívni az osztagot.
- **Pontos százalék a csúszkánál:** a tulajdonos az egyszavas becslést választotta.
- **Állandó vadász osztag:** a tulajdonos a feloszlást választotta, így a hangyák újra szabadok.
