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

A játék ezeket még nem használja: a hálók ide túl nagyok (egy hangya kb. 400 ezer lap), játékhoz egyszerűsített szintek és sütött normáltérképek kellenek.
