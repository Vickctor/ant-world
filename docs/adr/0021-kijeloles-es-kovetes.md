# ADR-0021: Kijelölés a látott hangyán, azonnali követés, adatlap a modell tevékenységéből

- **Állapot:** Elfogadva (M1-03)
- **Dátum:** 2026-12-13

## Kontextus

Az M1-03-ban a játékos rákattinthat egy hangyára: megnyílik az adatlapja, a kamera követi, és átnevezheti. Négy kérdésben kellett dönteni:

1. Mi történik a kattintáskor: csak az adatlap nyílik, vagy a kamera is azonnal követ?
2. Hogyan találja meg a nézet, melyik hangyára kattintott a játékos, ha a hangyák aprók és mozognak?
3. Honnan tudja az adatlap, hogy a hangya épp mit csinál, ha a munkák csak az M1-06-ban jönnek?
4. Hol él a kijelölés: a modellben, a felületben vagy köztük?

## Döntés

- **Azonnali követés** (a tulajdonos választása):
  - A kattintás kijelöli a hangyát, megnyitja az adatlapját, és a kamera követni kezdi.
  - Kijelöléskor a kamera rá is közelít: a kertben 160 mm-re, a szeletben háromszoros nagyításra. Ugyanez történik, ha a követett hangya átmegy a bejáraton: a nézet vele vált, és a megérkezés után újra ráközelít.
  - Követés közben a nagyítás csak nagyít: a kamerát nem húzza a bejáratra, és nem vált vele nézetet. A forgatás is megengedett.
  - A nézet elhúzása elengedi a hangyát (az adatlap nyitva marad). A „Kövesd” gomb újra követi.
  - Esc, a bezárójel vagy egy üres helyre kattintás elengedi a kijelölést; a kamera ott marad, ahol volt.
- **Kijelölés a látott helyen:**
  - A nézet az előző képkockában rajzolt, interpolált példányokat vetíti a képernyőre, és a mutatóhoz legközelebbit választja.
  - Találat a középponttól legalább 14 px-en belül; közelről a rajzolt testen belül (fél testhossz × a hangya mérete, így a királynő nagyobb célpont).
  - Pár száz hangyánál ez kattintásonként és egérmozdulatonként is olcsó, ezért nincs térbeli index.
  - Ugyanez adja a kurzort: a hangyák fölött kéz.
  - A kijelölt hangya alatt aranyszínű, lassan lüktető gyűrű van, a testével együtt fordítva. Így falon és mennyezeten is jól áll, és mindig felül rajzolódik, hogy a fűben is látsszon.
- **A tevékenység a modellből jön:**
  - A port új `Ant` lekérdezése a hangya adatait és a tevékenységét adja: mit csinál (`walking` | `resting`) és hol (régió, kamra célja).
  - Addig a mozgató rendszer válaszol (`AntActivities` interfész, most a `WanderActivities` a kóborlásból), az M1-06-tól a munka.
  - Az adatlap egy naplósor: „dolgozó, 15 napos, épp pihen a fiókakamrában.” A kor biológiai napokban, egy év fölött években.
- **A kijelölés a felület állapota, nem a modellé:**
  - A `SelectionController` (application) tartja: melyik hangya, és követi-e. Nem kerül a mentésbe és az állapot-hashbe.
  - A 3D nézet (`SelectionView`) és az adatlap prezentere (`AntCardPresenter`) ebből olvas. Kijelöléskor a prezenter azonnal frissül, nem a következő 4 Hz-es körben.
  - Az átnevezés `RenameAnt` parancs. A modell ellenőrzi a nevet (látható szöveg, legfeljebb 32 karakter, nem ugyanaz), és a mentésbe kerül. Az adatlap az új nevet azonnal mutatja, amíg a modell át nem veszi.

## Következmények

- Az M1-06 munkái új tevékenységfajtákat hoznak (gyűjt, cipel, etet…). Az `AntActivity` bővül, az adatlap mondatai az i18n-ben gyarapodnak.
- A születéssel és az elhullással (M2-01, M2-03) a kijelölt hangya eltűnhet: a nézet ilyenkor elengedi.
- Nagy létszámnál (M1-11) a vetítés költségét mérni kell. Ha szűk lesz, a látható példányok tömörítése után térbeli index jöhet.
- A követés a játékos-módhoz (M6) is alap: a `PlayerBrain` hangyáját ugyanez a kamera követheti.

## Elvetett lehetőségek

- **Kijelölés és „Kövesd” gomb, követés nélkül:** a tulajdonos az azonnali követést választotta.
- **Sugárkövetés a hangyák hálójára (raycast):** a példányos, csontozott háló vetítése drága, és a pici hangyát nehéz eltalálni. A minimális sugár fontosabb a pontos körvonalnál.
- **Térbeli hash a vetítéshez:** pár száz hangyánál fölösleges; a mérés dönt majd az M1-11-ben.
- **A tevékenység a pillanatképből (régió és klip):** a nézet találgatná, hogy a hangya melyik kamrában van, és a munkák jöttével úgyis a modellnek kell megmondania.
- **A kijelölés a modellben:** nézetállapot, nincs szabálya; a mentésben és a hashben zaj lenne.
