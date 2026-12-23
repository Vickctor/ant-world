# ADR-0083: Hullámok – előbb a látvány és a játékélmény

- **Állapot:** Elfogadva (a sorrendet módosítja: [ADR-0124](0124-hangya-mod-elorehozva.md), [ADR-0126](0126-naszrepules-a-vegen.md))
- **Dátum:** 2026-12-17
- **Részben felülírja:** [ADR-0074](0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md) sorrendjét (a tartalmát nem)

## Kontextus

A 2026-12-17-i állapot: 73 lépés kész, 31 van hátra az MVP-ig. Az ADR-0074 sorrendje szerint most a tél apró részletei jönnének (tetűtojások a fészekben, téli tennivalók, penész), utána a dátumfüggő kezdés, a bevezető és a Hangyaév. A hang, a nászrepülés, a nagyobb kert és az építkezés csak ezek után.

A tulajdonos kérése: előbb az kerüljön a játékba, ami egyre több látványt és játékélményt ad, és csak utána az apróbb részletek.

## Döntés

A tulajdonos döntései (2026-12-17):

- **Hét hullám, hatás szerint:**
  1. élő kert: hang, visszajelzések, nagy események;
  2. a nászrepülés;
  3. nagyobb világ;
  4. építkezés;
  5. hangya-mód;
  6. mélység: apró rendszerek;
  7. lezárás.
- **Első hullám:** a hang, a visszajelzések és a nagy események, mert minden addigi és későbbi lépés jobban hat velük.
- **A tél részletei** (tetűtojások a fészekben, téli tennivalók, penész) hátra kerülnek, a mélység hullámába. A tél most is működik: telelés a legmelegebb kamrában, tetűtojások a növényen.
- **Új mérföldkövek, új azonosítók:** a hullámok az M5–M11 mérföldkövek, a lépések új számot és ágnevet kapnak.
  - Az MS és az M4 a kész lépéseikkel lezárul.
  - Az MVP utáni M6–M10 M12–M16 lesz.
  - A megfeleltetés a `MILESTONES.md` „Régi lépésszámok” részében van. A régi ADR-ek és PR-ek nem változnak.
- **A hangya-mód** az építkezés után jön, hogy a nagy kertben, az építmények között lehessen járni vele.

| Mérföldkő | Lépések (korábban) |
| --- | --- |
| M5 Élő kert | M5-01 Hang (M5-01), M5-02 Visszajelzések (M5-01b), M5-03 Nagy események (MS-23) |
| M6 A nászrepülés | M6-01 Szárnyasok nevelése (MS-24), M6-02 Nászrepülés (MS-25) |
| M7 Nagyobb világ | M7-01 Mérés: nagyobb kert (MS-02), M7-02 Nagyobb kertfolt (MS-03), M7-03 Hálószövő pók (MS-12), M7-04 és M7-05 Kertrészek (MS-19, MS-20) |
| M8 Építkezés | M8-01 Nagy dolgozók (MS-13), M8-02 Fedett út (MS-15), M8-03 Sánc és raktár (MS-16), M8-04 Második bejárat (MS-17) |
| M9 Hangya-mód | M9-01 Egyszerű hangya-mód (MS-27) |
| M10 Mélység | M10-01 Tetűtojások a fészekben (M4-02c), M10-02 Téli tennivalók (M4-03), M10-03 Téli események és penész (M4-04), M10-04 Csapatvezetők (MS-14), M10-05 Tetűfarmok (MS-18), M10-06 Fejlesztési ágak (MS-21), M10-07 Küldetések (MS-22), M10-08 A királynő elvesztése (MS-26), M10-09 Kezdés a dátum szerint (M4-05), M10-10 Hangyaév (M4-07) |
| M11 Lezárás → MVP | M11-01 Bevezető (M4-06), M11-02 PWA (M5-02), M11-03 Felület-csiszolás (M5-03), M11-04 Teljesítménykapu (M5-04), M11-05 Kiegyensúlyozás III (MS-28), M11-06 MVP-átvétel (M5-05) |

**Az új sorrend függőségei:**

- **A felhőszakadás** (M5-03) a bejárat lezárásával hárítható el; a sánc (M8-03) később újabb védelem.
- **A nászrepülés csillagait** (M6-02) a mentés őrzi, amíg az év-album (M10-10) el nem készül.
- **A bevezető** (M11-01) a kész rendszereket mutatja be, ezért a végén készül; addig minden új lépés saját naplójegyzettel mutatja be magát.
- **Az MS közös szabályai** érvényesek maradnak az M5–M11 lépéseire:
  - források és számok a lépés elején;
  - gyerekmódban senki nem pusztul el;
  - minden szabálynak távolléti párja van.

## Következmények

- A következő lépés az M5-01 (Hang), nem a tetűtojások behordása.
- A játék hamarabb kap célt (a nászrepülés), nagyobb teret és látható építkezést.
- A tél apró részletei, a fejlesztési ágak és a küldetések később jönnek; addig a mostani rövid küldetések és fejlesztések maradnak.
- **A kiegyensúlyozás** (M11-05, M11-06) a végén egyben történik, sok új rendszerrel. Közben a `pnpm balance` lépésenként jelzi, ha valami nagyon elcsúszik.
- **A régi számok** az ADR-ekben és a PR-ekben maradnak. A kódkommentekben és a terv dokumentumaiban az új számok állnak.
