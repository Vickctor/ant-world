# ADR-0139: Kezdés a dátum szerint

- **Állapot:** Javaslat (a döntéseket és a számokat Claude javasolta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-24

## Kontextus

Az M10-09 a valós naptárban a dátumtól függő kezdést kér: leszállás és alapítás nyár végén, telelő vagy ébredő kis kolónia ősztől tavaszig.

## Döntés

- **Kerti év (alapbeállítás):** változatlan, a nyári kolóniával indul (a lépés által nyitva hagyott kérdés: nem kezdünk alapítással nyár elején).
- **Valós naptár:** június 1. – július 14. a nyári kolónia; július 15. – augusztus 31. alapítás; egyébként kis kolónia (királynő, 6 dolgozó, 4 lárva).
- **Alapítás:** 60 másodperc leszállás, majd ×200-as alapítás; az első dolgozók kikelése után a szokásos tempó. Az induló fiatalok (3 báb, 3 lárva, 4 pete) miatt az első dolgozó 15–20 perc alatt kel ki; ez egyszerűsítés.
- A pók az alapítás alatt nem bántja a bezárkózott királynőt.
- A szárnyas királynő és a `dealate` animáció **nem készült el** (Blender-asset kell hozzá); a leszállás ideje alatt a királynő a szokásos modellel látszik.

## Következmények

- A debug `DebugSetPhase` és a meglévő mentések viselkedése nem változik; mentési séma nem változott.
