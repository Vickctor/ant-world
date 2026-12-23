# ADR-0123: Játékosabb kolónia: szűkösség, szintek és döntések belépéskor

- **Állapot:** Elfogadva (a tulajdonos döntése; későbbi mérföldkő, MJ)
- **Dátum:** 2026-12-23

## Kontextus

A tulajdonos szerint a játék túl egyszerű és teljesen önjáró: belépéskor mindig minden 100%-on van.

Mérés (egy új, normál módú játék egy kerti hónapja játékos nélkül, nyár közepén, három seeddel):

- a kolónia 12–16 nap alatt eléri a 300-as plafont;
- a víz, a nedvesség és a tisztaság szinte mindig 100% körül jár, a plafontól a fehérje is;
- a cukor a plafon környékén napokig 1–5% között áll, de a létszám ettől nem csökken;
- a `pnpm balance` hetében a fehérje 63 ránézésből egyszer sem üres. Az [ADR-0050](0050-kiegyensulyozas-egy-nyari-het.md) hangolásakor 16–20-szor volt az. A valószínű ok az azóta érkezett sok új élelem ([ADR-0091](0091-kattinthato-erdo-es-lassan-fogyo-tetemek.md), [ADR-0098](0098-elelem-es-felfedezes-a-bejart-erdoben.md)).

## Döntés

1. **Kimerülő területek.** Ahol sokat gyűjtöttek, ott pár napig kevesebb élelem terem. A térképen látszik, melyik terület gazdag; a játékos jelöli ki a következőt.
2. **Szűkös munkaerő.** Nem jut mindenre hangya, ezért a beosztás valódi választás.
3. **Hanyatlás magára hagyva.** Normál módban a kolónia 2–3 valós napig tartja magát, utána fogy. Egy távollét alatt legfeljebb a dolgozók ötöde-hatoda vész el, és ennyi is csak hosszú, 3–5 napos távollétben. A kolónia normál módban nem hal ki.
4. **Növekedési szintek.** A továbblépéshez egy új igényt meg kell oldani, és fejlesztési pont is kell; a kettő együtt nyitja meg a szintet.
5. **Döntések belépéskor.** Távollét után 2–3 helyzet vár, mindegyikre több válasz van, és mindegyiknek ára van.
6. **Kolóniaszabályok kevés hellyel.** Induláskor egy szabályhely van, fejlesztéssel legfeljebb négy. Ez pontosítja az [ADR-0121](0121-kolonia-szabalyok-okok-nyomok-es-orokolt-jelleg.md) 1. pontját.
7. **Régi mentések.** Azonnal az új szabályokkal futnak. Betöltéskor egyetlen hangya sem vész el; a hiányzó szintek csak a petézést fogják vissza.

A gyerekmód békés marad. A valósághű módban a veszteség határa nem érvényes, a kolónia továbbra is kihalhat; ez Claude javaslata, az MJ-01 elején erősítjük meg.

A részletes számok (szintek küszöbei, a terület visszatöltődése, a fogyás üteme) a lépések elején, méréssel dőlnek el.

## Következmények

- Új mérföldkő: **MJ – Játékosabb kolónia**, az M10 után és az M11 előtt, így a bevezető és a végső kiegyensúlyozás már az új szabályokra épül. Addig a játék önjáró marad.
- Az MJ-ben a szűkösség az első, mert enélkül a belépéskori döntéseknek nincs súlya.
- A `summerWeekCheck.ts` határait és a normál mód 72 órás távolléti plafonját az MJ-01-ben újra kell hangolni.
- A kimerülés és a hanyatlás élőben és távollétben ugyanaz a szabály; a mentés sémája bővül, migrációval.

## Elvetett lehetőségek

- **Megél, de megreked:** a tulajdonos valódi tétet akart, ezért a kolónia hosszú távollétben fogy.
- **Csak kevesebb élelem:** gyors, de nem ad új döntést.
- **Átmeneti hét vagy választható régi mód a régi mentéseknek:** kétféle szabályt kellene karbantartani.
