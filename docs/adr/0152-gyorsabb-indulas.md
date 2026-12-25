# ADR-0152: Gyorsabb indulás

- **Állapot:** Elfogadva (a tulajdonos kérésére; a számok Claude javaslatai)
- **Dátum:** 2026-12-25

## Kontextus

Négyszeresen lassított processzoron az indulás 6,2 s volt, ebből 2,7 s a talaj hálójának felépítése. Ennek nagy részét a felületi normálisok vitték el: pontonként négyszer számolták újra a domborzat folytonos alakját. A rovarok modelljei (kb. 2,5 MB) csak a jelenet felépítése után kezdtek letöltődni, és a töltőképernyő rájuk is várt.

## Döntés

- **A lejtés a kész magasságrácsból jön**, ahol a talaj egyenletes (a minta 0,15 mm-en belül van a két szomszédja közti egyenestől). A bejárat pereménél, a vízmosás falánál és a szélen marad a pontos alak. A pontok 99,9%-án 0,8°-on belüli az eltérés.
- **A rovarok modelljei a jelenet építése közben töltődnek**, nem utána.

## Mérés

| | Előtte | Utána |
| --- | --- | --- |
| Talajháló (Node, M5 Pro) | 788 ms | 193 ms |
| Indulás, 4× lassított processzor | 6,2 s | 4,2 s |
| Ugyanez 20 Mbit/s-os hálózattal, üres gyorsítótárral | 9,3 s | 6,0 s |

## Elvetett lehetőségek

- **A ritka rovarok betöltése játék közben:** modellenként kb. 50 ms megakadás lenne gyenge gépen.
- **Több útvonalmező a gyorsítótárban:** háromszoros mérettel ugyanannyit kellett számolni.
- **Tömörített (KTX2) textúrák:** a 61 MB videomemória nem szűk keresztmetszet, a letöltés pedig nőhetne.
