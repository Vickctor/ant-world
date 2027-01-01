# ADR-0180: Felderítés parancsra az egész erdőben, részletes bejárt terület

- **Állapot:** Elfogadva
- **Dátum:** 2027-01-01

## Kontextus

A tulajdonos jelezte, hogy nem tud messzire felderíteni, és a látható terület sem részletes. Két ok volt:

- Osztagot, őrhelyet és „Gyűjtsetek itt” jelölést a játék csak a középső 2 × 2 méteren fogadott el. A felderítők hatótávja a létszámtól függ (1,5–5 m), ezért azon túl semmi nem derült ki.
- Az [ADR-0103](0103-reszletessegi-szintek-a-nagy-erdoben.md) szerint fű és aljnövényzet csak ott látszott, ahol 5 kerti percen belül járt hangya. 20×-os sebességnél ez 15 másodperc, utána a terület kopár és szürke lett.

## Döntés

- **Parancsok:** osztag, őrhely és „Gyűjtsetek itt” az egész 20 m-es erdőben kiadható, a felfedezetlen részen is. Amerre a hangyák járnak, az a terület ismertté válik. A feromonút, a raktár és az „Ezt kerüljétek” a 2 m-es erdőben marad, mert a finom rácsra épülnek.
- **Látvány:** a fű és az aljnövényzet minden bejárt régióban megmarad, a nézett helyhez legközelebbi 120-ban (gyenge gépen 48-ban). Az apró állatok továbbra is csak a most látott régiókban élnek. A fátyol 40% helyett 16%.
- **Zászlók:** 1,4 m-nél messzebbről nagyobbra rajzoljuk őket, és a tervezett osztag helyét is zászló jelöli.

Az élelem és a rovarok láthatósága nem változik: ahol nincs hangya, ott nem látszanak. A felderítők hatótávja és a mentési séma is a régi.

## Következmények

- Kevés hangyával is fel lehet deríteni a távoli erdőt, de az osztag addig a fészektől hiányzik, és esőben hazamegy.
- Távollétben a felderítők továbbra is csak a saját hatótávjukon belül fedeznek fel.
- Több a rajzolási hívás. 1920 × 1080, WebGPU, közepes minőség, öt nap felfedezés után, 160 régióval mérve, a képkockaidő mediánja:

| Nézet | Aljnövényzet nélkül | 160 régióval |
| --- | --- | --- |
| Az egész erdő | 2,4 ms, 276 hívás | 4,2 ms, 597 hívás |
| Közeli | 1,9 ms, 40 hívás | 2,3 ms, 68 hívás |

Ezután csökkent a korlát 120-ra; azzal nem mértem újra.

## Elvetett lehetőségek

- A felderítők hatótávjának növelése: a létszámhoz kötött növekedés a tulajdonos korábbi döntése, és a játékos így sem dönthetné el, merre menjenek.
- A fátyol teljes elhagyása: akkor nem látszana, hol nincs most hangya.
