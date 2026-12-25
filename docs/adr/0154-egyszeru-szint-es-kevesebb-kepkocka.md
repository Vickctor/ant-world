# ADR-0154: „Egyszerű” szint és kevesebb képkocka

- **Állapot:** Elfogadva (a tulajdonos kérésére; a számok Claude javaslatai)
- **Dátum:** 2026-12-25

## Kontextus

A közepes szint egy képe a tisztáson 6,2 ms, az alacsonyé 0,8 ms (M5 Pro, WebGL 2, 1080p). Egy átlagos laptopnak az egyik sok, a másik fölöslegesen szegényes. A leggyengébb gépeken pedig az alacsony szint is kevés lehet.

## Döntés

- **Új szint az alacsony és a közepes között** (`light`, a felületen „egyszerű”): 1024-es árnyék minden második képkockában, közepes fű, egyszerű anyagok, képhatások és élsimítás nélkül, legfeljebb 1,2 millió képpont.
- **Az első indulás mérése** (ADR-0150) 0,3 ms fölött ezt adja, és csak 1 ms fölött az alacsonyt. A visszaléptetés is egyesével megy, a közepesről az egyszerűre.
- **„Kevesebb képkocka” kapcsoló** a beállításokban, alapból kikapcsolva: kb. 30 kép/s, egyenletesen. A `PerfGovernor` ilyenkor a képkockaidő felét kapja, így nem veszi lassúságnak.

## Mérés

Egy rajzolás ideje (ms), M5 Pro, 1080p-s ablak, WebGL 2 / WebGPU:

| Szint | Tisztás | Erdő | Teljes erdő | Fészek |
| --- | --- | --- | --- | --- |
| Alacsony | 0,78 / 0,75 | 0,71 / 0,62 | 0,71 / 0,66 | 0,23 / 0,18 |
| Egyszerű | 1,01 / 0,91 | 0,90 / 0,86 | 0,83 / 0,89 | 0,23 / 0,20 |
| Közepes | 6,19 / 5,28 | 2,98 / 2,19 | 2,92 / 2,13 | 1,74 / 1,10 |

A kapcsolóval 60 helyett 30 kép/s rajzolódik.

## Következmények

- Akinél a korábbi mérés alacsonyt adott, annál az marad, amíg az „automatikus” gombbal újra nem mér.
- Az 1 ms-os küszöb becslés, gyenge gépen nem mértük.

## Elvetett lehetőségek

- **A 30 kép/s magától bekapcsolva:** a játékos észrevenné, de nem tudná, miért.
- **FSR 1 felskálázás:** alacsony szinten feleannyi képpont is csak 0,8-ról 0,6 ms-ra csökkenti az időt.
