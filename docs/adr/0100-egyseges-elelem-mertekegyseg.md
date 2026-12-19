# ADR-0100: Egységes élelem-mértékegység: mg és a készletsáv %-a egymás mellett

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-19

## Kontextus

A tulajdonos jelezte (2026-12-19), hogy nem egyértelmű, mennyi az élelem: három helyen háromféle egységet mutatunk.

- **Fent a készleteknél:** %, vagyis hány nap tartalék a teli sáv `fullBioDays` napjához képest.
- **Az osztagkártyán és a küldetésben:** „falat”, ahol egy falat egy hangya egy rakománya, kb. 1 mg.
- **Az élelemkártyán:** mg.

A „falat” szó ráadásul az „Amíg távol voltál” oldalon egy egész élelemdarabot jelentett. A küldetés pedig 0/15-öt mutatott, miközben az osztag már 26 falatot hordott, mert csak az osztag végeztével számolt.

## Döntés

A tulajdonos döntései:

- **Mindenhol mg és % egymás mellett.** A % mindig a fenti készletsávhoz mér: mennyivel nőne vagy nőtt a sáv.
  - **Fent:** „62% 120 mg”, a mg kisebb betűvel; a buborékban „Cukor: 62% (120 mg), elég.”
  - **Élelemkártya:** „7,1 / 13,0 mg (+42%)”: a maradék ennyivel töltené a sávot.
  - **Osztag sora:** „Hord: 18 falat · 4 mg (+23%)”, rövidítve, mert a sor 17rem széles. Kinyitva egy teljes mondat: „Eddig 4 mg fehérje került hozzájuk: +23% a fenti sávon.”
  - **„Amíg távol voltál”:** „A fészekbe 16 mg cukor (+5%) és 3 mg fehérje (+12%) került.” Az egész élelemdarab neve itt „darab” lett, nem „falat”.
- **A küldetés továbbra is falatot számol**, de menet közben: minden felvett falat azonnal lépteti (új `SquadTook` esemény), nem az osztag végén.
- **A sáv 100%-a:** amennyit egy ekkora dolgozó kolónia `fullBioDays` nap alatt eszik (`NeedLevel.fullMg`). Ugyanez a szám adja a fenti %-ot, így a kettő mindig összeillik.
- **Az osztag a felvett mg-ot is számolja** tápanyagonként (`Squad.carried`). A séma ezért 50-re nő. A migráció a régi osztagoknak üres összeget ad, a falatjaik megmaradnak; új golden save: v50.

## Következmények

- A % 1%-tól egész, alatta egy tizedes; a nagyon kicsi mennyiség „+<0,1%”.
- A sáv 100%-nál megáll, de az élelemkártya és az osztag %-a ennél több is lehet. Ez szándékos: azt mutatja, mennyit érne a sávon.
- A kolónia növekedésével ugyanaz a mg kisebb %. Az „Amíg távol voltál” oldal a sávot az összefoglaló első megjelenésekor nézi.
- Ha egy régi mentésben egy osztag menet közben volt, a már felvett falatjai a nyitott küldetésnek nem számítanak bele. Csak az új falatok léptetik.
