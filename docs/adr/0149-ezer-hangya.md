# ADR-0149: Ezer hangya

- **Állapot:** Elfogadva (a határt, a növekedés útját és a pihenők állását a tulajdonos választotta; a számok Claude javaslatai)
- **Dátum:** 2026-12-24

## Kontextus

A kolónia 300 hangyánál megállt. A tulajdonos nagyobb kolóniát kért, de úgy, hogy ne mozogjon egyszerre 600–800 hangya.

Mérés a változtatás előtt: a nézet eddig is csak a látható oldalt (erdő vagy szelet) rajzolja, a képen kívüli hangyákat kihagyja. A szimuláció 1000 hangyával képkockánként átlag 0,27 ms volt. A gépnek tehát nem a létszám volt a gond, hanem a nyüzsgés, a hely és az élelem.

## Döntés

- **Legfeljebb 1000 hangya** (`COLONY_LIMITS.maxAnts`).
- **Hely:** egy hangyának 40 mm³ üreg kell 60 helyett. A kész kezdőfészekben így 450 hely van, és a végig kiásott fészek adja ki az ezret.
- **Négy új növekedési szint:** 300, 450, 600 és 800 hangyánál, több kamrával, őrrel és fejlesztési ponttal.
- **A pihenők állnak.** 150 dolgozó fölött a tétlen hangya a kamrában szabad helyet keres (`settle` lépés), és ott áll. Időnként munkát keres, és (150 / létszám)² eséllyel sétál egyet, így nagyjából ugyanannyi sétál, mint egy kis kolóniában. Télen és 150 dolgozóig minden a régi, az utolsó véletlen húzásig.
- **Élelem:** 45 napos próbákban a cukor 200–350 hangyánál megfogta a kolóniát. A 4. szint fölött ezért minden szint 75%-kal nagyobb falatokat ad a kijelölt gyűjtőterületen, az ennyivel lassabban merül ki, és szezonban gyümölcs is terem rajta. A szétszórt élelem nem változik: gyűjtőterület nélkül a nagy kolónia sem él meg.
- **75-ös séma:** aki a régi négy szintet már elérte, megtartja a mostani létszámát, a fiókákkal együtt.

## Következmények

- 60 napos próbákban (250 hangyáról, naponta egy látogatás, a szintek azonnal megadva) a kolónia a 16–20. napra 1000 közelébe nőtt, és 870–1000 között maradt.
- 1000 hangyával a szelet közepes minőségen 1,2 ms, közelről 2,3 ms képkockánként (300-zal 1,1 és 1,9 ms). A szimuláció átlaga 0,22 ms. 72 óra távollét kiszámítása kb. 0,5 s.
- A kicsi kolóniák is kapnak több helyet, ezért a telő fészek később fogja vissza a petézést.
- Gyerekmódban nincsenek szintek, így a bővebb gyűjtőterület sincs: ott a hely nőtt, az élelem nem.

## Elvetett lehetőségek

- **Háttérszimuláció a nem látható hangyáknak:** a mérés szerint nem kell, és kétféle szabályt kellene karbantartani.
- **Csak a határ emelése:** az élelem miatt a játékos sosem érte volna el.
- **Több gyűjtőterület egyszerre:** elvenné a választás súlyát (ADR-0143).
