# ADR-0075: Fiókamentés és önműködő zárás

- **Állapot:** Elfogadva (MS-07b)
- **Dátum:** 2026-12-17

## Kontextus

Az MS-07 ([ADR-0073](0073-bejarat-lezarasa-es-beazo-eso.md)) óta a nyitott bejáraton befolyik az eső, és a sekély kamrában megfulladnak a fiókák. A bejáratot a játékos zárja le. Ebben a lépésben két dolog következik, amit az ADR-0073 ide halasztott:

- a fiókák mentése a legmélyebb kamrába;
- egy fejlesztés, amellyel a kolónia magától zár és nyit.

A tulajdonos döntései (2026-12-17):

- a mentés **az eső végéig plusz egy kerti óráig** tart, utána a fiókák visszakerülnek. A játékos előbb is leállíthatja;
- a „többi munka áll” **csak a fészekben dolgozókra** vonatkozik: a kint dolgozók és az őrök maradnak;
- az önműködő zárás **előre jelzett esőre** (a következő órában) **és a bejárat közelébe érő pókra** zár. Eső után egy órával nyit, a pók távozása után rögtön;
- az önműködő zárás **a fiókákat is menti**, de csak akkor, ha a befolyó víz elérte kamrában vannak fiókák;
- ha nincs biztonságos fiókakamra, a cél **a legmélyebb kamra, bármi a rendeltetése**, és egy sor megmondja, hová mennek;
- a királynő **marad** a helyén;
- a fejlesztés a **Többletből és munkából** készül, és **az első esős lezárás után** nyílik meg;
- a bejárati panelen egy **„Magától zár” kapcsoló** van, alapból bekapcsolva; a kézi gombok mindig működnek.

## Döntés

- **Parancsok:**
  - `RescueBrood { on }`: a mentés indítása vagy leállítása. Ha nincs mit váltani: `no-change`; ha nincs kamra: `not-found`.
  - `SetAutoSeal { on }`: a kapcsoló. Amíg a fejlesztés nincs kész: `locked`. Kikapcsoláskor a kolónia által lezárt bejárat a játékosé lesz (`handOver`), és onnan a szokott módon, a játékos nyitja, vagy eső után magától nyílik.
- **Mentés** (`BroodRescue`, a `TemporaryDirectives.rescue` mezője):
  - Megjegyzi a kezdetét, a célkamrát, a fiókák addigi helyét szakaszonként, és azt, hogy a kolónia indította-e.
  - A célt a `RescueDepth.target` adja: a legmélyebb fiókakamra a befolyó víz határa alatt, ennek híján a legmélyebb bármilyen kamra.
  - Amíg tart, a `BroodSiting` minden szakasz helyét a célkamrára állítja.
  - A `RescueSystem` akkor fejezi be, amikor nem esik, nincs előre jelzett eső, és az eső vége óta eltelt egy kerti óra (ugyanaz az `autoOpenAt`, ami a bejáratot nyitja). A befejezéskor a régi helyek visszaállnak, és a fiókákat visszahordják.
- **Hordás élőben:**
  - A fészekben lévő dolgozó, amikor új dolgot választ, előbb fiókát visz (`NpcBrain.#rescues`). Amíg tart a mentés, nincs hordozókorlát.
  - A kint dolgozók és az őrök nem jönnek be.
  - A nem fiókakamrák is kapnak fiókahelyeket (`LaborPlaces.rescue`), hogy a fiókák a raktárba vagy a pihenőkamrába is lerakhatók legyenek.
- **Hordás távollétben:** az `AwayNursing` a mentés alatt a beosztás nélküli szabad dolgozókkal hord (`rescuers`), nem csak a dajkák egy részével.
- **Önműködő zárás** (`AutoSealSystem`, a `SealSystem` előtt; a figyelés az `EntranceWatch`):
  - **Veszély:** esik vagy a következő órára esőt jeleznek (`WeatherChain.forecast`), vagy pók van a bejárattól 70 mm-en belül.
  - Veszélykor lezárja a nyitott bejáratot, és ilyenkor hírt ad (`EntranceClosingByItself`, okkal).
  - Esőnél, ha van fióka sekély kamrában, a mentést is elindítja.
  - Ha a játékos a veszély alatt kinyitja a bejáratot (`heldOff`), ugyanabban a veszélyben nem zárja vissza.
  - A kolónia által lezárt bejárat (`byColony`) magától nyílik:
    - eső után egy kerti órával;
    - pók esetén, amint elment;
    - ha még nem esett, azonnal.
- **A fejlesztés** („Magától záródó bejárat”, `autoSeal`):
  - a fészek ága, 2 cukor, 0 fehérje, 3 dolgozónap;
  - a kapuja nem bélyeg, hanem a `rainSealed` jelző: a bejárat esőben vagy előre jelzett eső idején egyszer le volt zárva. Ehhez kellett az `UpgradeGate` típus és a `gateOpen`.
- **Mentés:** 40-es séma:
  - a `directives.seal` új mezői: `byColony`, `autoOff`, `heldOff`, `rainSealed`;
  - a `directives.rescue`;
  - a `progress.autoSeal`.

  A `V39_TO_V40` hamis jelzőket, `null` mentést és 0 előrehaladást ad. A bejárat akkor is az állapot-hashbe kerül, ha nyitva van, de valamelyik jelzője be van állítva; a mentés akkor, ha tart.
- **Felület** (`RescueSection` a bejárati panelen):
  - „Fiókák mentése” / „Fiókák vissza” gomb (M), a súgóban a célkamrával („a legmélyebb fiókakamrába”, illetve figyelmeztetés, ha a cél is sekély);
  - állapotkártya: hány fióka van még fent, és mikor kerülnek vissza;
  - a fejlesztés után a „Magától zár” kapcsoló;
  - hírek: a kolónia lezárta a bejáratot (eső vagy pók miatt), a fiókák lent vannak, a fiókák visszakerültek.

**Saját döntéseim**, amikről a tulajdonost nem kérdeztük:

- a pók 70 mm-es közelsége;
- a fejlesztés ára;
- hogy a fészekben dolgozók a mostani útjukat még befejezik, és csak a következő döntésüknél kezdenek hordani;
- hogy távollétben minden jelen lévő pókot a bejárat közelében lévőnek veszünk (a távolléti lépésnél a pók helye nincs kiszámolva);
- hogy a célkamrának nincs helykorlátja: minden fiókát oda hordanak, akkor is, ha zsúfolt lesz;
- hogy a kézi nyitás egy veszélyre szól: a következő veszélynél a kolónia újra zár.

## Forrás

- Levélvágó hangyáknál kedvezőtlen hőmérsékleten vagy páratartalomnál a dolgozók a fiókát és a gombakertet is áthordják, és a fiókát hordják elsőként ([PLoS ONE-tanulmány](https://pmc.ncbi.nlm.nih.gov/articles/PMC4022738)).
- A *Lasius niger* melegben nagyobb és mélyebb fészket ás ([Journal of Animal Ecology, 2024](https://horizon.documentation.ird.fr/exl-doc/pleins_textes/2024-02/010088927.pdf)). A mély kamra tehát valódi menedék.
- A bejárat földdel való védelméről esőben lásd az [ADR-0073](0073-bejarat-lezarasa-es-beazo-eso.md) forrásait.

**Egyszerűsítések:**

- A fiókák hordására a *Lasius niger*-ről nem találtam célzott mérést; a mentés egy másik fajnál mért viselkedés mintájára készült.
- Arról, hogy a *Lasius niger* előre, az eső közeledtével zárja le a bejáratát, nincs mérésünk. Az önműködő zárás a játékos fejlesztése, nem utánzott viselkedés.
- A célkamrának nincs helykorlátja.
- A pók közelségét távollétben nem számoljuk ki; ha van pók, közelinek vesszük.

## Mérés

Lásd a PR-t: `pnpm balance` és `pnpm calibrate`. A mentés csak parancsra vagy a kész fejlesztéssel indul, ezért az alapjáték számai nem változnak.

## Következmények

- Ha esik, és a fiókakamra sekély, a játékosnak két lépése van: lezárja a bejáratot, vagy lehordatja a fiókákat. Mindkettőnek ára van: az egyik a felszíni munkát állítja le, a másik a fészekben folyó munkát.
- A fejlesztés után a kolónia ezt magától megteszi, a kapcsolóval kikapcsolható.
- Az M4 telelése a mentés mintáját használhatja: a fiókák és a királynő átköltöztetése a telelőkamrába.
