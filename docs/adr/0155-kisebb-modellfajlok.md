# ADR-0155: Kisebb modellfájlok

- **Állapot:** Elfogadva (a tulajdonos kérésére; a részletek Claude javaslatai)
- **Dátum:** 2026-12-25

## Kontextus

Az első indulás kb. 8 MB-jából 3,2 MB a modelleké. A már használt meshoptimizernek van erősebb fokozata.

## Döntés

- Az `optimize.ts` a meshopt `high` szintjével tömörít. A csúcsok helye, a textúrakoordináták és a csontsúlyok pontossága nem változik, csak a felületi normálisok kerülnek 8 bitre.

## Mérés

- A 21 modell gzippel 3,20 MB helyett 1,98 MB, tömörítés nélkül 4,77 helyett 3,36 MB.
- A pók, az elejtett rovarok és a bokrok képe az asset-nézegetőben szemre azonos (az átlagos eltérés 0,02 alatt a 255-ből).
- Az indulás ideje 20 Mbit/s-on, 4× lassított processzorral nem változott mérhetően; lassabb hálózaton számít.

## Elvetett lehetőségek

- **AVIF képek WebP helyett:** az eredeti képek helyett a már tömörített WebP-ből kellene készülniük. Jó minőségen (q75) a nyolcból hét nagyobb lenne, erősebb tömörítésnél (q60) a normáltérképek sokat veszítenek (28 és 32 dB).
