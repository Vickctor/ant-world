# ADR-0129: Lakoma és a veszteségek magyarázata

- **Állapot:** Elfogadva (a tulajdonos döntései)
- **Dátum:** 2026-12-23

## Kontextus

Az [ADR-0127](0127-kert-meselo-es-felhoszakadas.md) kert-mesélője eddig csak felhőszakadást hozott, a többi alkalma csendes volt. A tulajdonos döntései: évszakonként más lakoma jöjjön, pókkal, és döntési kártyával; a nagy veszteségek után két mondat mondja el az okot és a biológiát, forrással.

## Döntés

- **Lakoma** (`FeastSystem`): a kert-mesélő minden olyan alkalma, amely nem felhőszakadás, lakoma. Tavasszal hatalmas hernyó (kb. 40 mg fehérje), nyáron óriási málna vagy szeder, ősszel nagy vadalma vagy vadkörte; télen nincs. 12–22 cm-re hullik a bejárattól, és rögtön látszik.
- **Pók:** a lakoma után 40–80 perccel megjön a farkaspók, és a lakoma körül jár, nem a bejáratnál. Ez a nap egyetlen pókja. Nem jön gyenge (40 fő alatti vagy nélkülöző) kolóniára, sem az elűzése utáni nyugalmi napokon, sem távollétben.
- **Kártya:** „Hordja haza egy osztag” (legfeljebb 15 szabad hangya), „Őrizzék meg” (őrhely, annyi őrrel, amennyi a pókot elűzi), „Várjunk”. Csak az látszik, ami megtehető; két óra után eltűnik.
- **Magyarázat:** a krónikasor alatt mindig látszik, nem a „Bővebben” mögött. Kap ilyet a felhőszakadás (ha volt halott), a pók (ha elkapott valakit), az éhezés, a szomjazás, a legalább 3 hangyát követelő vadászat, a katicalárva (legalább 6 tetű) és a télen elpusztult tetűtelep.
- **Források:** az `src/ui/i18n/huLosses.ts` nevezi meg őket. Ahol a mérés más fajról szól, a szöveg kimondja.

## Következmények

- 58-as séma: `world.story.feast`. A `V57_TO_V58` `null`-t ad.
- Új élelemfajta: `bigCaterpillar`, a meglévő hernyó modelljével, nagyobban.
- A penész még nincs a játékban; a magyarázatát az M10-03 hozza.
- A mennyiségek a játék saját számai; az M11-05 kiegyensúlyozása felülvizsgálja őket.

## Elvetett lehetőségek

- **A lakoma csak a lakomának sorsolt napokon, a többi csendes:** a 2–3 naponkénti ritmus így ritkulna, pedig a tulajdonos ezt kérte.
- **Pók távollétben is:** a játékosnak nem volna módja válaszolni rá; a szokásos napi pók ott is jár.
