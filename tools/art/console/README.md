# A konzol képei

Ezekkel a szkriptekkel készült a játékfelület konzoljának néhány képe (ADR-0105): a talajszegély (`crest.webp`, `hill.webp`) és a kijelölés panel portréi (`portrait_*.jpg`). A szkriptek a repó `assets-src/raw` modelljeiből (glTF) rajzolnak, numpyval és OpenCV-vel; a kimenet a `src/ui/assets/console` mappába kerül.

```bash
pip install numpy opencv-python
cd tools/art/console
python3 scene.py      # a terv háttérképei (forest, alarm, nest .jpg): csak a mound.py előnézetéhez kellenek, a repóba nem kerülnek
python3 portrait.py   # portrait_ant, portrait_spider, portrait_queen, portrait_cat
python3 mound.py      # mound.webp (itt, a forrás), és a c.jpg / c2.png előnézet
python3 crest.py      # a mound.webp-ből a felület képei: crest.webp, hill.webp (numpy és Pillow kell hozzá)
```

- A sorrend számít: a `mound.py` a `scene.py` által rajzolt `forest.jpg`-re teszi rá a kupacot az előnézethez.
- A `soil.jpg` (a konzol talaja) a tervvel együtt érkezett, ezek a szkriptek nem rajzolják újra.
- A szkriptek a tervezőtől jöttek, tömör stílusban; a repóban csak az útvonalakat igazítottuk.
