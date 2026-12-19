# ADR-0099: Rovarok és vadászat a nagy erdőben, az M7-02c2c kettévágva

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-19

## Kontextus

Az [ADR-0098](0098-elelem-es-felfedezes-a-bejart-erdoben.md) után a nagy erdőben élelem esik a bejárt régiók körül. Rovar viszont még nem jön oda: a rovarok mozgása, menekülése és a vadászat a 2 m-es erdő 5 mm-es rácsához kötődik. A c2c-be ezen felül a finom rács régiónkénti betöltése és a kijárati ugrás eltüntetése is tartozott. Ez egy PR-nek sok, ezért a lépés kettévált (2026-12-19).

## Döntés

**M7-02c2c1 – Rovarok a nagy erdőben (ez a lépés):**

- **Látogatás a sávban:** az időrés saját rovarja mellé egy saját seedelt húzás egy második rovart hozhat a bejárt régiók körüli 1 m-es sávba.
  - A második rovar a rés rovarjával együtt érkezik, a rés 14-es azonosítóján (`FAR_PREY_PLACE`); a debug panel rovarjai ezért az 1–13-as azonosítókat kapják.
  - Esélye teljes erősségnél 0,8, ez 24 bejárt régiónál áll be; előtte arányosan kisebb. A sávot az élelemmel közös `ExploredBand` adja (a korábbi `FarFoodBand` általánosítva).
- **Talaj (`PreyGround`):** a rovar mozgása egy talajon fut: a 2 m-es erdő rácsán, vagy a nagy erdő 10 cm-es rácsán, amelynek a közepén a 2 m-es erdő „lyuk”.
  - A rovar sosem hagyja el a saját talaját. A nagy erdőben a lyuk szélétől is elfordul, mint az erdő szélétől.
  - Távollét után a nagy erdőben a belépési pontja közelében, legfeljebb 1 m-re kerül vissza.
  - A régiója már eddig is mentődött, ezért a séma nem változik.
- **Vadászat:** a csapat a nagy erdőben is körbeveszi és megtámadja a rovart (`PreyHerd.groundOf`). A tetem ott marad, és a hordók hazaviszik.
- **Pontos cél a durva rácson:** a `NavGraph.open` (a `CoarseForestNav`-on igaz) jelzi, hogy a célcellájához ért, de a megállási pontjától még messze lévő hangya a cellán belül egyenesen továbbmegy a pontig. Enélkül a hangyák a 10 cm-es cellák közepén álltak meg, és sosem értek elég közel a mozgó rovarhoz.
- **Látás:**
  - a rovar a nagy erdőben járó hangyákkal is „találkozik” (`ColonyAntsNear`), így ott is megriad és láthatóvá válik;
  - a felderítő által a nagy erdőben megtalált élelem is láthatóvá válik (ez a c2b hiánya volt).

**M7-02c2c2 – Finom rács (következő lépés):**

- a finom, 5 mm-es rács betöltése a hangyák körül, és elengedése 5 kerti perccel az utolsó hangya után;
- a kis ugrás eltüntetése a kijáratnál.

## Következmények

- A 2 m-es erdő rovarjai pontosan úgy mozognak, mint eddig: ugyanazok a húzások, ugyanabban a sorrendben.
- A nagy erdő rovarja csak abban a résben jöhet, amelyben a rés saját rovarja is megérkezett. Ha a bejárt rész egy hosszú lépés alatt nő, a sáv a lépés végi állapotot látja.
- A durva rácson a hangya és a rovar is cellaközéptől cellaközépig lép, csak a végén megy pontos helyre. Kövek és rönkök közt ezért néha kicsit átvágnak; ezt a c2c2 finom rácsa simítja el.
- A pók továbbra is csak a 2 m-es erdőben vadászik.
