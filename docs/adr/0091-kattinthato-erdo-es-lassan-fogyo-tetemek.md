# ADR-0091: Kattintható erdő és lassan fogyó tetemek

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-18

## Kontextus

A tulajdonos élőben játszik a nagy erdővel (M7-02a), és interaktívabb világot kér. Egy elhullott rovarra kattintva szeretné látni, mi az, mennyi fehérje van benne, és mennyi maradt belőle, ahogy a hangyák hordják (mint az Age of Empires-ben a nyersanyag). Egy legyet három hangya szinte azonnal eltüntetett. A magvakra, a pitypangra, a fákra és az erdő többi elemére sem lehetett kattintani.

A tények:

- A modell már mg-ban tartja egy élelem maradékát (`FoodItem.leftMg`, `takenMg`), és a 3D-ben a darab zsugorodik is, de kártyája nem volt. Az élelemre kattintás csapatot tervezett (MS-05b).
- A döglött légy 2 mg-os volt (0,4 mg fehérje), egy hangya egyszerre 1 mg-ot visz, ezért két forduló alatt elfogyott. Egy fordulóval ugyanannyi fehérjét hoz haza, mert a sűrűség (fehérje / tömeg) számít.
- Kattintani csak hangyára, élő rovarra, kamrára és pitypangra lehetett. Az erdő dolgai (törzsek, csemeték, rönkök, bokrok, kövek, virágok, gombák, páfrányok, moha) a `ForestLayout`-ban megvannak, de csak rajzolva.

## Döntés

A tulajdonos döntései (2026-12-18):

- **A tetem tovább tart.** A rajzolt méret marad, de egy tetem tízszer annyi tömeget és fehérjét tart (`CARCASS_PLENTY = 10`). Egy forduló ugyanannyit hoz, ezért tízszer annyi forduló kell: egy légy kb. 20, egy elejtett bogár kb. 60, egy farkaspók kb. 180. Ez a természetes dögökre és a vadászott zsákmányra is érvényes.
- **A napi fehérje kb. másfélszeres.** A döglött legyek ritkábban jönnek: a súlyuk 34 helyett 5,9, a rés esélye 0,4 helyett 0,4 · 71,9 / 100, így a többi élelem ugyanolyan gyakori marad. Az erdő természetes fehérjéje kb. 1,5-szeresére nő (teszt). A vadászott zsákmány tízszerese a réginek, mert a tulajdonos ezt választotta a példák láttán.
- **Élelem-kártya** a jobb felső sarokban: mi ez (gyerek módban egyszerűbben), a tápanyag maradéka az egészhez képest (mg, élőben frissül, csíkkal), meddig friss és mikor tűnik el. A gombbal csapat tervezhető érte. Az élelemre kattintás ezentúl kártyát nyit, nem csapatot tervez. Kijelölt csapatnál a kattintás továbbra is odaküldi a csapatot.
- **Minden erdei dolog kattintható:** öreg fenyő, csemete, korhadó farönk, bokor, kő, vadvirágok, gomba, páfrány, mohapárna, lehullott levél és szemétdomb. A pitypang a saját lapján kapja meg ugyanezt. A kártya csak azt mondja el, mi ez a természetben, és mit jelent a hangyáknak (vagy hogy semmit). Játékbeli hasznot nem ígér: a ritka anyagok gyűjtése az M5-05-tel jön ([ADR-0090](0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md)).
- **Szöveg:** két rövid mondat, gyerek módban egyszerűbb, és egy valós, forrással ellátott érdekesség a „Bővebben” alatt.

Megvalósítás (az én döntéseim):

- A kártyák a `FoodItem` lekérdezésből (`SightAnswers.foodItem`) dolgoznak. Csak a látott élelem kattintható. Az egész tápanyag a maradék és a `leftShare` hányadosa, mert a hangyák arányosan visznek.
- Az erdő dolgait egyszerű függőleges hengerek találják meg (`uprightPick`, `UprightPicker`, `thingSpots`): törzs, csemete szára és koronája, a rönk hengersorként, a lapos dolgok korongként. A talaj eltakarja, ami mögötte van. Mozgatásonként néhány száz henger, mesh-raycast nélkül.
- A kattintás sorrendje: hangya, élő rovar, kamra, élelem, pitypang, erdei dolog (`GroundCards`). Egyszerre egy kártya van nyitva.
- Séma nem változik: a tömegek az élelem adatában vannak, a régi mentések darabjai a régi tömegükkel fogynak el.

## Következmények

- A tetemek körül hosszabban dolgoznak a hangyák, a hordás látható. Egy vadász osztag tovább hord, mielőtt feloszlik.
- A kolónia gyorsabban nő, mert több a fehérje. A `pnpm balance` a mérföldkő végén újrafut, és ha kell, a vadászott zsákmány része külön hangolható.
- A kalibráció (ADR-0037) nem tesz le vadászott zsákmányt. Egy elejtett bogár 60 forduló, egy farkaspók 180, ez több, mint amit 10 dolgozó fél óra alatt elhord, és amúgy is az osztagé (MS-09). Ha ott maradt, a 10 dolgozós arány 0,58 lett: azt mérte, melyik élelmet választják előbb, nem azt, mennyit hordanak. Nélküle 12 seed összege 1,08, a teljes táblázat a régi tűrésen belül van. Ugyanezért kimarad a tócsa is ([ADR-0092](0092-surubb-zapor-harmat-es-tocsak.md)): ötszáz begynyi vizet tart.
- Ritkább, de nagyobb élelem: a felderítés (MS-04) számít jobban, mert kevesebb a darab.
- Több helyen lesz kéz a kurzor. Az e2e-segéd (`openPreyCard`) minden kártyánál továbblép.
- A fenyő, a gomba és a többi szövege a mostani helyettesítő modellekhez illik. Az M7-03/04 Blender-modelljei után a fajnevek pontosíthatók.

## Elvetett lehetőségek

- **Nagyobb rajzolt tetemek:** a tulajdonos a mostani, „aranyos” méretet akarta megtartani.
- **Kisebb falatok:** ugyanaz a tetem lassabban fogyna, de a kolónia kevesebb fehérjét kapna, és minden más darabos élelem is lassulna.
- **Feldarabolás a helyszínen, a hordás előtt:** látványos, de új munkafázis a `LaborModel`-ben, élő és távolléti változattal. Talán később.
- **Fehérjecsík a 3D-ben a tetem fölött:** a tulajdonos csak a kártyát kérte.
- **Gyűjthető kéreg és gyanta már most:** a tulajdonos a „csak a természet” változatot választotta; a gyűjtés az M5-05-é.
