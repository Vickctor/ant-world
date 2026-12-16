# ADR-0002: Időmodell – biológiai gyorsítás és távollét

- **Állapot:** Elfogadva (az évszakokkal, a fázisokkal és a dátumfüggő kezdéssel kiegészíti: [ADR-0013](0013-evszakok-es-teles.md); a teljes szimulációt ülés közben 5×-re és 20×-ra gyorsítja: [ADR-0061](0061-sebesseg-szunet-es-a-kert-oraja.md))
- **Dátum:** 2026-12-12

## Kontextus

A játék valós időben telik, zárt állapotban is. Az alapítás 15–20 perc alatt mutatja meg azt, ami normál tempóban 2–3 nap, és a valóságban 6–8 hét. A hangyáknak közben természetes sebességgel kell mozogniuk. A böngésző a háttérbe tett fület lassítja, a gép alszik, a felhasználó átállíthatja az órát.

## Döntés

- Négy óra: fali óra (távollét, napszak), monoton óra (képkockák), szimulációs idő (`simMs`, mozgás) és biológiai idő (`bioMs`, minden szabály).
- A gyorsítás a biológiát skálázza: `bioMs += bioScale × dt`. Az alapítás alatt `bioScale ≈ 200`, a mozgás közben valós sebességű.
- A szimuláció 20 ms-os alaplépéssel halad; a rendszereknek saját periódusa van (NPC 100 ms, gazdaság 1 s, később a játékos 20 ms); minden érték másodpercre vetített.
- Rés (rejtett fül, alvás, indítás): `effective = min(gap, nehézségi korlát)`, lépésméret `max(5 perc, effective / 8640)`, fali időbélyeggel, időszeletelve. A gép órájának visszaugrása nem ad jóváírást.
- Az alapítás és a költözés alatt a távolléti idő befagy.
- A távollét eseményei egy `AwayJournal`-ba mennek, ebből készül az összefoglaló.

## Következmények

- A gyorsított alapítás és a normál tempó ugyanazokkal a szabályokkal fut.
- A hangya-mód reszponzív mozgása új, 20 ms-os rendszerként jön, az ütemező átírása nélkül.
- Minden szabálynak lépésméret-függetlennek kell lennie; ezt teszt őrzi.

## Elvetett lehetőségek

- **A teljes szimuláció gyorsítása:** ×200-as tempónál a hangyák átrepülnének a járatokon, és a szimuláció költsége is ×200 lenne.
- **Fix tickenkénti értékek:** a lépésméret változtatása (távollét) mindent elrontana.
