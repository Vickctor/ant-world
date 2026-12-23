# A konzol képei

Ezekkel a szkriptekkel készült a játékfelület konzoljának néhány képe (ADR-0105): a talajszegély (`crest.webp`, `hill.webp`) a talaj (`soil.jpg`) és a kijelölés panel portréi (`portrait_*.jpg`). A `mound.py` a repó `assets-src/raw` modelljeiből (glTF) rajzol, numpyval és OpenCV-vel; a többi a szkennelt talajból és a játék képeiből dolgozik (MR-07). A kimenet a `src/ui/assets/console` mappába kerül.

```bash
pip install numpy opencv-python
cd tools/art/console
python3 scene.py      # a terv háttérképei (forest, alarm, nest .jpg): csak a mound.py előnézetéhez kellenek, a repóba nem kerülnek
python3 mound.py      # mound.webp (itt, a forrás), és a c.jpg / c2.png előnézet
python3 crest.py      # a mound.webp-ből a felület képei: crest.webp, hill.webp (numpy és Pillow kell hozzá)
python3 soil.py       # soil.jpg, és a crest.py képeire a szkennelt talaj; mindig a crest.py után

# a portrék a játék mostani modelljeiről, a repó gyökeréből
pnpm test:perf portraits && python3 tools/art/console/portrait.py
```

- A sorrend számít: a `mound.py` a `scene.py` által rajzolt `forest.jpg`-re teszi rá a kupacot az előnézethez.
- A szkriptek a tervezőtől jöttek, tömör stílusban; a repóban csak az útvonalakat igazítottuk.
