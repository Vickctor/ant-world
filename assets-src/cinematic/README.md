# Filmes minőségű assetek

A tulajdonos kérése (2026-12-30): ezeket a modelleket meg kell tartani, és a játéknak is ilyen részletesnek kell lennie, ebben a stílusban. A forrás itt a kód; a háló futáskor készül belőle.

| Fájl | Mi van benne |
| --- | --- |
| `ant.py` | Fekete kerti hangya (dolgozó és királynő): részenkénti háló, szőr, összetett szem, láb-IK |
| `spider.py` | Farkaspók: szőrminta, nyolc szem, csáprágók, láb-IK |
| `walk.py` | Járás: a talajhoz rögzített talpak, bármilyen felületen |
| `world.py` | Talaj, morzsák, kvarcszemek, fűszálak, moha, szkennelt kövek és ágak |
| `shots.py`, `run.py` | A 15 másodperces film snittjei és a képkockánkénti renderelés |
| `comp.py`, `audio.py` | Utómunka (pára, fény, színek) és a szintetizált zene, zörejek |
| `sdf.py`, `bl.py` | Közös háló- és szőrépítő, anyagok, Blender-segédek |
| `fetch.py` | A CC0 szkennelt anyagok letöltése a Poly Havenről |

Futtatás: Python 3.13, `pip install bpy==5.3.1 scipy scikit-image pillow`. A szkriptek a szkennelt anyagokat a saját mappájuk melletti `ph/` mappában keresik.

Laptopon a `gentle.sh`-val rendereld a filmet: minden magot használ, a legalacsonyabb prioritással, és 20 perc munka után 5 percet pihen. Állítható: `THREADS=4 WORK_MIN=10 REST_MIN=10 ./gentle.sh`. Bármikor megszakítható, a kész képkockákat kihagyja.

A teljesítménymérést (`pnpm test:perf`) szintenként, szünetekkel futtasd (`-g medium`, majd később `-g high`), és ne render közben.

A játék ezeket közvetlenül nem használja: a hálók ide túl nagyok (egy hangya kb. 400 ezer lap). A játékba a hangya egyszerűsített szintjei kerülnek (`bake_game.py`).

## Filmes kinézet a játékban (`?look=film`)

A film hangyája, talaja, fényei és színei a játékmotorban; a kapcsoló nélkül a játék a megszokott ([ADR-0173](../../docs/adr/0173-filmes-kinezet.md)).

- Kipróbálás: `pnpm dev`, majd `http://localhost:5173/?look=film` (nélküle a mostani kinézet).
- `bake_game.py`: a filmes szobor négy részletességi szintje a `public/film/ant.bin` fájlba.
- `compare.cjs`: azonos nézetek képe a két kinézetből, futó `pnpm dev` mellett: `node assets-src/cinematic/compare.cjs <mappa> clearing,close,nest`.
- `public/film/*.webp`: Poly Haven, CC0 (`brown_mud_dry`, `excavated_soil_wall`).
