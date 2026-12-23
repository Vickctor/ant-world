# ADR-0131: Különleges erdőrészek: rönk, napos lejtő, mohás mélyedés

- **Állapot:** Javaslat (a tulajdonos átvételére vár)
- **Dátum:** 2026-12-23

## Kontextus

A [PLAN](../PLAN.md) szerint egy erdőrészhez a felderítők megtalálják az átjárót, a hangyák utat építenek oda, és egy fejlesztés nyitja meg. A jellegüket és a listájukat az M7-07 elejére hagytuk.

## Döntés

- **Három hely**, a fészektől 6–8 dm-re, mindegyik saját talajjal, élelemmel és veszéllyel:

| Erdőrész | Lépés | Élelem | Veszély | Mi véd ellene |
| --- | --- | --- | --- | --- |
| Korhadó rönk | M7-07 | szúlárvák: gyakori, fehérje | százlábú, télen alszik | legalább 6 hangyás őrhely vagy osztag |
| Napos lejtő | M7-08 | virágon kívüli nektár: cukor | déli hőség | időzítés, kerülőjel |
| Mohás mélyedés | M7-08 | földigiliszta: ritka, sok fehérje | összegyűlő esővíz | kerülőjel eső idejére |

- **Megnyitás:** a kapu két feltétele a megtalált átjáró és egy élő feromonút, amely legfeljebb 60 mm-re visz tőle. A nyitás egy szint a fejlesztési fa új „Erdőrészek” ágán, 1 pontért, a többletből. Egyszerre egy fejlesztés épül, ezért a sorrend a játékos döntése.
- **Élelem:** kétóránként seedelt húzás, élőben és távollétben ugyanaz. A nyitott erdőrész élelméről a kolónia azonnal tud, felderítő nem kell hozzá.
- **Kár:** nyitás után fél óráig nincs. Naponta legfeljebb 4 hangya és a dolgozók 5%-a, távollétenként és erdőrészenként legfeljebb 2. Gyerek módban a hangya csak megijed és hazaszalad.
- **Kerülőjel:** ha a közepe az erdőrészben van, az egész erdőrészt lezárja; ha a játékos leveszi, a gyűjtők maguktól visszajárnak.

## Következmények

- 60-as séma: `world.wilds` és a `wild` halálok. A `V59_TO_V60` fel nem fedezett erdőrészeket ad, a régi kolóniák megmaradnak. Az átjárók fejlesztései séma nélkül jönnek: ha egy mentésben nincsenek, 0. szintűek.
- A megnyitás előtt is be lehet sétálni; az átjárót elzáró forgács csak látvány. Így az útkereső nem kap új falat.
- A mennyiségek a játék becslései (`src/content/balance/wilds.ts`); az M11-05 felülvizsgálja őket.

## Források

- A barna százlábú (*Lithobius forficatus*) kövek és korhadó fa alatt él, éjjel vadászik apró gerinctelenekre ([Wikipedia](https://en.wikipedia.org/wiki/Lithobius_forficatus)), tapintással ([Nature, 1945](https://www.nature.com/articles/156537a0.pdf)). Hangyára vadászó megfigyelést nem találtam: ez a játék feltevése.
- A fekete kerti hangyát látták bükkönyök virágon kívüli nektárján ([Winnall](https://www.wbrc.org.uk/WORCRECD/32/Winnall_Rosemary--Ants_and_Extra-floral_.html)); a gyepűbükkönyt Svédországban tíz hangyafaj látogatta ([Lenoir és Pihlgren, 2006](https://agris.fao.org/search/en/records/65de2fd5b766d82b18fc7dc6)).
- A fekete kerti hangya hőtűrésére, fulladási idejére és gilisztafogyasztására nem találtam forrást: ezek becslések.

## Elvetett lehetőségek

- **Fallal elzárt terület:** új akadályt kérne az útkeresőtől, és a felderítők is beleakadnának.
- **Anyag vagy élelem az átjáróért helyben:** új munkafajta volna; a fejlesztés munkája ugyanazt adja.
