# ADR-0104: Pásztázás a 20 m-es erdő fölött, minitérkép

- **Állapot:** Elfogadva; a minitérkép a konzol bal mélyedésébe került, és nem csukható össze ([ADR-0105](0105-felso-sav-es-kolonia-konzol.md))
- **Dátum:** 2026-12-21
- **Lépés:** M7-02d

## Kontextus

Az [ADR-0090](0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md) pásztázható 20 × 20 m-es erdőt írt elő. Eddig a kamera célpontja a 2 m-es erdőn belül maradt, a nagy erdőt csak kizoomolva lehetett látni. Billentyűzettel nem lehetett mozogni, és nem volt áttekintő térkép.

A tulajdonos döntései (2026-12-21):

- a minitérképen látszanak az osztagok, az őrhelyek, a kint járó hangyák, a talált élelem, a látott rovarok és a pók;
- a minitérkép bal alul van, összecsukható, és az eszköz megjegyzi, nyitva van-e (először nyitva).

## Döntés

- **Kamera:** az erdei kamera célpontja az egész 20 m-es erdő fölött mozoghat, és a nagy erdő hullámzó talaját követi (`GardenGround.heightAt`).
- **Billentyűk (`CameraKeys`):** a WASD és a nyilak úgy csúsztatják a kamerát, mint a bal húzás. A W a képernyőn felfelé visz. A sebesség a képernyőhöz mért: másodpercenként a vászon magasságának 0,8-szerese, bármilyen messze van a kamera. Szövegmezőben, listában, csúszkán és módosítóbillentyűvel nem hat. Saját képkockákon fut, csak amíg billentyű van lenyomva. A `CameraInput` hozza létre, ezért a mérőjelenetben és az asset-nézegetőben is működik.
- **Minitérkép (`MinimapPresenter`, `Minimap`):**
  - 4 Hz-cel frissül, a többi presenterrel együtt;
  - a régiókat sötétnek, halványnak vagy világosnak rajzolja aszerint, hogy felfedezetlenek, régen vagy most látottak;
  - a 2 m-es erdő régiói a saját finomabb látásukból kapják a szintet, és sosem sötétek;
  - rajta van a bejárat, a kint járó élő hangyák (a pillanatképből), a látott élelem, a látott rovarok és a pók, az osztagok a színükkel, az őrhelyek és a kamera célpontja;
  - csak az erdő nézetében látszik.
- **Ugrás (`CameraController`, `CameraGlide`):** a minitérképre kattintva a kamera kb. fél másodperc alatt odasiklik. Ha a fészekben volt, előbb feljön, és a követett hangyát elengedi. Ha közben a játékos húz vagy billentyűt nyom, a siklás megáll.
- **Beállítás:** a minitérkép nyitottsága eszközbeállítás (`minimapOpen`). A mentés sémája nem változik.

## Következmények

- A nagy erdőben a talajra kattintva továbbra sem lehet jelölést, őrhelyet vagy osztagcélt adni. A parancsok a 2 m-es erdőre szólnak („a kerten kívül van”), ezt egy későbbi lépés bővíti.
- A minitérkép a 2 m-es erdőt kicsinek mutatja (az oldal tizede); nagyítás nincs rajta.
- A pók és a rovarok csak akkor kerülnek a térképre, ha egy hangya látja őket, mint a jelenetben.
