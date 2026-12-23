# ADR-0141: A kolóniaszabályok: feltételek, tettek, sorrend, türelmi idő

- **Állapot:** Javaslat (a döntéseket és a számokat Claude javasolta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-24

## Kontextus

Az M10-11 ([ADR-0121](0121-kolonia-szabalyok-okok-nyomok-es-orokolt-jelleg.md), [ADR-0123](0123-jatekosabb-kolonia.md) 6. pont) „ha… akkor…” szabályokat kér.

## Döntés

- **Feltételek:** fogy a cukor vagy a fehérje (10 biológiai napnál kevesebbre elég), sok a lárva (dolgozónként 0,5 felett), sok a szemét (tisztaság 60 alatt), eső jön vagy esik, pók jár a kertben.
- **Tettek:** 3, 5, 10 vagy 20 szabad hangya gyűjteni, tetvészni, takarítani vagy dajkálni; mindenki haza; bejárat lezárása.
- **Ideiglenes:** csak a szabad (tartalék) hangyákból küld, a játékos beosztása nem változik. A szabály által lezárt bejáratot a feltétel elmúltával nyitja ki.
- **Ütközés:** a listában feljebb álló szabály kapja a hangyákat előbb.
- **Türelmi idő:** egyszer átváltott szabály 2 kerti percig marad úgy (`content/balance/colonyRules.ts`).
- **Helyek:** induláskor 1, az új „Kolóniaszabályok” fejlesztés három szintjével legfeljebb 4; a fejlesztés 25 dolgozónál nyílik.
- **Tartalék önsegítsége:** a meglévő sürgős segítség változatlanul megmarad, nem lett belőle szabály, hogy szabály nélkül a viselkedés ne változzon.
- **Látszat:** a „Munka” részleteiben mondatként szerkeszthető, a működő szabály jelölve; a távolléti összefoglaló megmondja, melyik lépett életbe.
- Mentés: 69-es séma (`directives.rules`, `chronicle.lastAbsence.rules`). Az új fejlesztés régi mentésben 0 szintű.

## Következmények

- Élőben és távollétben ugyanaz a rendszer (`ColonyRuleSystem`, másodpercenként) kapcsol.
- Szabály nélkül az állapot-hash és a viselkedés a régi.
