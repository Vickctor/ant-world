# ADR-0061: Sebesség és szünet: a kert saját órája

- **Állapot:** Elfogadva (MS-01; részben felülírja: [ADR-0002](0002-ido-modell.md), [ADR-0030](0030-napszak-harmat-es-beallitasok.md))
- **Dátum:** 2026-12-16

## Kontextus

A stratégiai irány ([ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md)) szerint az idő ülés közben szüneteltethető és gyorsítható. A hurok gyorsítása eddig csak a debug panelen volt meg, és a kert órája (élelem, időjárás, napszak) közben a fali idővel haladt. Így a gyorsított hangyák nem láttak több élelmet, csak többet fogyasztottak.

A tulajdonos döntései (2026-12-16):

- a fény és az éjszaka a kert óráját kövesse;
- a játék magától 1×-re lassítson, ha sürgőssé válik egy jelző, kérdez a napló, elkészült egy kijelölt kamra, javaslat jön új kamrára, vagy az ínségben elpusztul az első dolgozó;
- megnyitáskor mindig 1× legyen.

## Döntés

- **Egész lépések gyorsabban.** 5×-ön és 20×-on ugyanaz a 20 ms-os lépés fut, csak többször. A mozgás, a biológia és a kert ideje együtt gyorsul, a szabályok nem tudnak róla.
- **A kert órája elszakadhat a fali órától.** Gyorsításkor minden lépés a saját fali idejét kapja, és a kert órája a lépés többi részével előrébb lép. Az előny megmarad: 1×-en és távollétben a kert valós időben halad tovább onnan, ahol tart.
- **Élőben és távollétben ugyanaz a véletlen világ.** Az élelem és az időjárás a kert órájának réseihez kötött, ezért egy adott kerti órában ugyanaz történik, akármilyen gyorsan értünk oda.
- **A szünet nem hoz pótolni valót.** A fali idő továbbmegy a modellben, minden más áll. A kert órája így a fali idő mögé is kerülhet. Elrejtett fül szünet közben szünet marad; ha bezárják a játékot, a bezárástól számít a távollét.
- **Parancsok szünetben.** A hurok szüneteltetett képkockánként is végrehajtja a sorban álló parancsokat, így a jelölés azonnal látszik.
- **Lassú gép.** 1× felett egy képkocka legfeljebb 10 ms-ig lépteti a szimulációt. Ami nem fér bele, elmarad, és a kert órája sem szalad előre vele: a játék lassabb lesz, nem akadozik.
- **Magától lassítás** (`SpeedPresenter`): a többi prezenter híreit és két eseményt figyel. Minden hír egyszer számít, akkor is, ha 1×-en jött. Az éhhalál egy kerti nap szünet után számít újra elsőnek. A kijelölt szabad ásás elkészülte is ide tartozik.
- **A sebesség nem mentett.** A mentés sémája marad 28; csak az a megkötés szűnt meg, hogy a kert nem lehet a fali idő mögött.
- **Az állapot-hashből kikerült a fali idő.** Egy szabály sem olvassa, és így a különböző sebességű futások közvetlenül összevethetők.
- **Felület:** szünet, 1×, 5×, 20× a kolónia kártyáján, mellette a kert órája. Billentyűk: szóköz, 1, 2, 3. A debug panel fokozatai ugyanezek.

## Mérés

300 hangya, a teljes játék 1920 × 1080-ban, telepített Chrome-ban, Apple M5 Pro gépen (`pnpm test:perf gameSpeed`):

| Processzor | Fokozat | Képkocka/mp | Tényleges sebesség | Szimuláció képkockánként |
| --- | --- | --- | --- | --- |
| teljes | 5× | 60 | 5,0× | 0,6 ms |
| teljes | 20× | 60 | 20,2× | 1,3 ms |
| 4×-esen lassítva | 5× | 60 | 5,0× | 0,6 ms |
| 4×-esen lassítva | 20× | 60 | 19,5× | 1,9 ms |

A 20× ezért marad a legnagyobb fokozat.

## Következmények

- 20×-on egy kerti nap 72 perc, egy petéből 2,5–3,5 óra alatt lesz dolgozó. A napszak, az éjszakai pihenés és a hatórás előrejelzés is gyorsul.
- A kert dátuma a valódi elé kerülhet, és a naplóban is a kert dátuma áll. Az M4 valós naptáránál dönteni kell, hogyan viszonyul ehhez az évszak.
- Egy döntési jegyzet két valós percig vár, ami 20×-on 40 kerti perc volna; ezért is lassít a játék, amikor megjelenik.
- A későbbi nagy események (pók, felhőszakadás) ugyanide kötik be a lassítást.

## Elvetett lehetőségek

- **A fény a gép óráját követi:** az előrejelzés, a hangyák éjszakája és a látvány elválna egymástól.
- **Hosszabb lépések gyorsításkor:** olcsóbb, de a hangyák átugranák az akadályokat, és a futás eltérne az 1×-estől. A mérés szerint nincs rá szükség.
- **A fali idő gyorsítása:** a játék a jövőben járna, és a következő távollétet nem írná jóvá.
