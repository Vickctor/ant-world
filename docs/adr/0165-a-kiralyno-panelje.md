# ADR-0165: A királynő panelje, és a királynő jár a kamrák között

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-30

## Kontextus

A tulajdonos jelezte, hogy a királynő legyengült és alig petézik, miközben minden készlet tele van, és a játék élelmet meg vizet kér neki. Három oka volt:

- A királynő a játék végéig a 3 cm mélyen lévő alapítókamrában maradt. Az esővíz a bejáraton át eláztatja ezt a kamrát, és az elázott kamrában fél nap alatt elfogy az ereje, bármennyi az élelem. Öt új játékból, 20 nap alatt, háromban bele is halt.
- A szöveg minden bajra élelmet és vizet kért.
- A petézés többi fékje (pl. hogy a kolónia elérte a mostani szintjét) sehol nem látszott.

## Döntés

- **A királynő jár a kamrák között** (`QueenRoaming`): kb. 10 biológiai óránként húz egy sorrendet, a fiókakamrákat háromszoros súllyal, és az első száraz kamrába megy. Az elázott kamrát elhagyja, ha van szárazabb. Kimentéskor és télen a kolóniával tart. A hely a magból és az időből következik, ezért élőben és távollétben ugyanaz. Ha nem fiókakamrában jár, a peték a petekupacra kerülnek.
- **Saját panel** a lenti sávban; a királynőre kattintva is ez nyílik. Megmutatja az erejét, a gyengülés valódi okát, a gyógyulásig hátralévő órákat és azt, hol jár. A „Mi fogja vissza a petézést?” lista a legerősebb négy féket adja, mindegyikhez teendővel. Az élettörténete a naplóban marad.
- **Két új kérés** az ütem és a katonák mellett:
  - *A királynő egyen előbb:* ínségben kétszer olyan sokáig bírja, a dolgozók ötödével hamarabb pusztulnak.
  - *Kíséret:* legfeljebb hat dajka marad vele a szokásosakon felül; mindegyik 25%-kal gyorsítja a gyógyulást, de a lárváktól hiányzik.
- A gyógyulás ideje kíséret nélkül marad egy valós nap.

## Következmények

- 76-os séma: `colony.rearing.queenFirst` és `escort`; régi mentésben ki vannak kapcsolva.
- Ugyanaz az öt játék a változás után: egyben sem halt meg a királynő, és 40–63 óra helyett 5–26 órát állt vízben. Egyetlen kamránál továbbra sincs hova mennie; ilyenkor a panel mélyebb kamrát és a bejárat lezárását ajánlja.
- A fiókák első helye az első fiókakamra, nem az, ahol a királynő éppen jár.

## Elvetett lehetőségek

- **A játékos jelöli ki a királynő kamráját:** a tulajdonos azt kérte, hogy járjon, mint a valóságban.
- **Gyorsabb gyógyulás:** a tulajdonos az egy napot megtartotta; a kíséret adja a gyorsítást.
