# ADR-0145: Döntések belépéskor: valódi helyzetek, áras válaszokkal

- **Állapot:** Javaslat (a helyzeteket, a válaszokat és a számokat Claude javasolta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-24

## Kontextus

Az MJ-03 ([ADR-0123](0123-jatekosabb-kolonia.md)) szerint távollét után 2–3 valódi helyzet várja a játékost, többféle, áras válasszal.

## Döntés

A lista az utánaszámolás végén, egyszer készül, a kolónia akkori állapotából. Legfeljebb három helyzet kerül bele, ebben a sorrendben:

| Helyzet | Mikor | Válaszok |
| --- | --- | --- |
| Fogy az élelem | a cukor vagy a fehérje 50% alatt | gazdagabb terület, több gyűjtő, takarékos adag |
| Kimerült a terület | a gyűjtőterület „szegény” | ugyanaz (gazdagabb terület csak akkor, ha érezhetően jobb a mostaninál) |
| Pók járt az úton | a távollétben pók ölt hangyát | több őr, a gyűjtők fele itthon marad |
| Zsúfolt fiókakamra, vagy tele készlet | a kamrák szerint | új kamra és ásók, más petézési ütem |
| Szemetes fészek | a tisztaság 50% alatt | szabad hangyák vagy gyűjtők takarítanak |

- Mindegyikre lehet „Marad így” a válasz. Az ár a válasz alatt áll.
- A válasz a játékos szokásos parancsait küldi, ezért új modellszabály, távolléti pár és **mentésváltozat nem kell**. A hangyákat a válasz pillanatában érvényes beosztásból mozgatja.
- Az új kamra helyét a játékos jelöli ki; a válasz előveszi az ásóeszközt.
- A lista a nézeté: ha a játékos az összefoglaló bezárása után újratölt, az el nem döntött helyzetek elvesznek.

## Következmények

- Ha a kolónia rendben van, nem jelenik meg semmi: nem találunk ki gondot.
- A helyzetek egy része más hírben is látszik (terület, kamrajavaslat); itt együtt, az árukkal vannak.
