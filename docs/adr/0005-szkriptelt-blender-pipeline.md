# ADR-0005: Szkriptelt Blender-pipeline

- **Állapot:** Elfogadva (a megvalósítás részleteit rögzíti: [ADR-0016](0016-asset-pipeline-megvalositasa.md))
- **Dátum:** 2026-12-12

## Kontextus

A megjelenéshez Blendert szeretnénk használni. Az eredeti terv szerint a modelleket kézzel, kezdő Blender-tudással készítetted volna, ami lassú, és a kódnak várnia kellett volna rá. A gépen még nincs Blender.

## Döntés

- Claude Blender-Python szkriptekkel (receptekkel) generálja a modelleket, csontvázakat, animációkat és a sütött textúrákat, fej nélküli Blenderrel; te kézzel finomíthatsz.
- Blender 5.3, Homebrew-val telepítve; a verziót egy fájl rögzíti, a szkriptek ellenőrzik.
- Két fázis: Blender (helyben) → nyers `.glb`/`.png` (commitolva); Node (helyben és CI-ban) → optimalizált assetek, csonttábla, manifest.
- Alapból a recept az igazság; kézi munkához az `assets:adopt` parancs részenkénti tulajdonjogot ad, és a szkript soha nem ír felül kézzel módosított részt.
- Szerződés (mértékegység, tengelyek, nevek, súlyozás, animációk), amit export előtt és után is ellenőrzünk.
- Egy közös színpaletta-textúra, néhány sütött textúra (fa, üvegmaszat), a talajszemcse numpy-val generálva.

## Következmények

- Az assetek reprodukálhatók, verziózhatók, és paraméterátírással gyorsan változtathatók.
- A CI-ban nincs Blender, ezért a nyers kimenet a repóban van, és egy `sourceHash` jelzi az elavult receptet.
- A szkriptelt modell könnyen „helyes, de unalmas”; ezért stílus-jóváhagyási kapu van az M0-09-ben.
- A Blender 5.x API-változásai két fájlra korlátozódnak (`writer.py`, `export.py`).

## Elvetett lehetőségek

- **Kézi modellezés:** lassú, és a kódnak várnia kellene rá.
- **pip-es `bpy` modul:** ugyanazt a telepítést kell látnod Blenderben, amin a szkriptek futottak.
- **Részletes PBR-textúrák mindenhol:** nagyobb fájlok, több munka, és nem illik a low-poly stílushoz.
