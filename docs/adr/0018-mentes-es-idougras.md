# ADR-0018: Mentés és időugrás – formátum, tárolás, egy fül, el nem fogyó játékidő

- **Állapot:** Elfogadva (M0-11 mérés; a „nincs szerver” felülírva: [ADR-0123](0123-online-szomszedok.md), [ADR-0164](0164-felhomentes-sajat-tarhelyen.md))
- **Dátum:** 2026-12-13

## Kontextus

Az M0-11 mérés a mentés vázát építette meg, és ezt kellett bizonyítania:

- újratöltés után ugyanaz az állapot;
- a gép órájának visszaállítása nem ad jóváírást;
- két fülből csak egy szimulál.

A teljes mentés (kert, kolónia, levéltetvek, időjárás) az M2-04-ben jön, a távollét kiszámítása az M2-05-ben. Most kellett eldönteni azt, ami utólag nehezen változtatható:

1. Mi a modell dolga a mentésből, és mi a tárolóé?
2. Hogyan ismerjük fel a sérült, idegen vagy újabb mentést, és mit teszünk vele?
3. Hogyan tárol a böngésző, hány másolatot, mikor ír?
4. Mi történik, ha a játék két fülön is nyitva van?
5. Hogyan számoljuk a távollétet úgy, hogy az óra állításával ne lehessen időt nyerni?

### Mért adatok

- **Gép:** MacBook Pro, Apple M5 Pro. Az éles buildet fej nélküli Chromium futtatta (Playwright), 7 futás mediánja.
- **Teljes méretű próbaadat** (`saveBench`, a debug panel „Mérés” gombja): a valódi fészekszelet (90 KB), a 201×201-es magasságmező, a nedvesség- és penészmezők, 300 hangya, 200 tárgy, 500 jelölés, 200 naplóbejegyzés.

| Tétel | Éles build | Fejlesztői szerver, beépített böngésző |
| --- | --- | --- |
| Adat nyersen / exportfájl (gzip) | 487 KB / 302 KB | ugyanannyi |
| Másolás a modellből (szinkron, a tick határán) | 0,6 ms | 2,5 ms |
| Ellenőrzőösszeg (szinkron) | 1,8 ms | 17,4 ms |
| IndexedDB-írás (aszinkron) | 0,7 ms | 2,8 ms |
| IndexedDB-olvasás ellenőrzéssel | 3,2 ms | 12,7 ms |
| Exportfájl írása / olvasása | 6,4 ms / 2,1 ms | 9,1 ms / 9,8 ms |

- **A mostani játék mentése** (fészek még nincs benne): 0,1 KB, 0,1 ms másolás, 0,6 ms írás.
- A fejlesztői szerver számai többszörösek. Node-ban ugyanez az ellenőrzőösszeg 1,6 ms, tehát a különbség a fejlesztői környezeté, nem a kódé. A keretet az éles build számai adják: egy automatikus mentés kb. 2,5 ms szinkron munka a fő szálon, percenként egyszer.
- **Mentés az oldal elhagyásakor:** a Chromium eldobja azt az IndexedDB-írást, amely a `pagehide`-ban vagy az utolsó `visibilitychange`-ben indul. A `beforeunload`-ban indított írás megmarad. Ezt egy külön próba igazolta, és a `save.spec.ts` újratöltéses tesztje őrzi.

## Döntés

- **A mentés a modell tartalma, a boríték a tárolóé.**
  - A domain a `SaveGame` sima adatszerkezetet ismeri: a beállítások (seed), az idő, a véletlenfolyamok állapota, a rendszerek ütemezése és a világ. A fészek voxeljei nyers `Uint8Array`-ben vannak.
  - Három tiszta függvény van: a `serialize(state, scheduler)` másol, a `hydrate(save, scheduler)` felépít, a `parseSaveGame(raw, materials)` ellenőrzi a típusokat és az invariánsokat. Az invariánsok: egész számok, fázis, a véletlenállapot nem csupa nulla, a fészek méretei, ismert anyagazonosítók.
  - A boríték (`format`, `schemaVersion`, `appVersion`, `savedAt`, `checksum`) a `SaveCodec`-é az infrastruktúrában.
  - Az anyagazonosítók a mentésformátum részei: a sorrendjük nem változhat, új anyag csak a végére kerülhet.
- **Ellenőrzőösszeg és betöltési sorrend.**
  - Az ellenőrzőösszeg a `StateHasher`-rel készül a sima adatból. A kulcsokat rendezi, a typed array-eket bájtonként hasheli, és jelöli az értékek fajtáját, így a `[1]` és az `"1"` eltér.
  - Betöltéskor a sorrend: boríték → ellenőrzőösszeg → migrációk → `parseSaveGame` → `hydrate`.
  - A hibakódok: `not-a-save`, `newer`, `corrupt`, `invalid`, `unreadable`. A felület csak kódot kap, a szöveg az i18n-ben van.
- **Migrációk.**
  - A migráció `unknown` → `unknown` függvény (`from`, `to`). A `checkMigrationChain` teszt ellenőrzi, hogy a lánc hézag, kettőzés és átugrás nélkül ér el a mostani sémaverzióig.
  - Minden sémaverzióhoz tartozik egy arany mentés a `tests/golden-saves` mappában. Ez a verzió buildjével egyszer készül, és soha nem generáljuk újra. Most a `v1.hvsave` és a várt tényei vannak meg.
- **Tárolás.**
  - IndexedDB (`idb`), `hangyavilag` adatbázis. A rekordok strukturált klónként mennek, a typed array-ek nyers bájtként.
  - Három mentésből álló gyűrű: az új mentés a legrégebbi helyére kerül, a sorszámmal együtt egy tranzakcióban, így egy félbeszakadt írás nem rontja el a korábbi másolatokat.
  - Betöltéskor a legújabbal kezdünk, és sérülés esetén a régebbiekre lépünk vissza.
  - Ha a legújabb mentés **újabb** az alkalmazásnál, vagy egyik másolat sem tölthető be, a játék nem indul el. Egy üzenet jelenik meg (`StartNotice`), és nem írunk semmit, így semmi nem vész el. A helyreállító képernyő az M2-04-ben jön.
  - *Megjegyzés (2026-12-15, M2-04):* ha a gyűrű egyik másolata sem tölthető be, az üzenet helyett a helyreállító oldal jön. A napi másolatok, a csere előtti állapot és az export-import: [ADR-0036](0036-mentesek-napi-masolat-es-helyreallitas.md).
  - Az exportfájl gzip: fejléc, JSON és 8 bájtra igazított nyers typed array-ek (`CompressionStream`).
- **Mikor ír.**
  - A `SaveService` 60 másodpercenként ír, ha változott a tick. Ezen felül ír, amikor a fül rejtett lesz (`visibilitychange`), és amikor az oldalt elhagyják (`beforeunload`, a többi böngészőnek `pagehide`).
  - Az írások nem fedik egymást: írás közben érkező kérés egyetlen követő írás lesz. Ha a tick nem változott, nincs írás.
  - A gyűrű állapotát betöltéskor olvassuk be, így elhagyáskor minden kérés még ugyanabban a feladatban kimegy.
- **Egy fül.**
  - A Web Locks API-ból egy `hangyavilag-colony` zárat kérünk. Ha foglalt, a fül egy üzenetet mutat („a játék egy másik fülön fut”), és sorban áll. Amikor az első fül bezárul, átveszi a játékot, és a friss mentésből indul.
  - A zárat nem vesszük el erővel, mert két, egymás mentését felülíró fül rosszabb, mint egy várakozó.
  - Ahol nincs Web Locks API, a fül azonnal indul.
- **A játékidő nem fogy el visszafelé.**
  - A `TimeKeeper` saját fali időt vezet: `max(előző + monoton dt, a gép órája)`. Ez sosem csökken.
  - Ha a gép órája 1 s-nál többet ugrik vissza, a képkocka anomália: számoljuk, jóváírás nincs, és a játékidő a monoton órával halad tovább.
  - Rés (távollét) csak annyi lehet, amennyivel a gép órája a játék által már megélt idő **elé** került. A feltétel: hosszú képkocka (> 1,5 s), vagy több mint 5 s-mal több megéletlen idő, mint amennyit a monoton óra megmagyaráz.
  - *Megjegyzés (2026-12-14, a #21-ben):* a rés-képkocka is megkapja a saját élő részét, mint egy lassú képkocka: legfeljebb 250 ms-ot, és ebből legfeljebb 3 lépést. Csak a maradék a rés. Enélkül egy lassan rajzoló gépen (a CI szoftveres WebGL-je, kb. 1,5 s-os képkockákkal) minden képkocka rés volt: a szimuláció megállt, és a játékos parancsai sem érvényesültek. Ettől voltak bizonytalanok a füsttesztek. Valódi távollétnél ez a 250 ms nem számít.
  - Ha valaki visszaállítja az órát, egy ideig játszik, majd visszaállítja a helyes időt, az nem ad semmit: azt az időt a játék már megélte. A debug panel mutatja, mennyivel jár a játékidő a gép órája előtt.
  - A hidegindítás ugyanígy működik: a `resumeFrom(mentett fali idő)` után az első képkocka rést, anomáliát vagy rendes képkockát ad.
  - A `GameClock` a modellben is elutasítja a visszafelé haladó fali időt, így a véletlen világ résidői sosem húzódnak kétszer.
- **Indítás.**
  - A `?debug&seed=…` vagy a `&phase=…` új játékot indít. A meglévő mentést ilyenkor is beolvassuk, de nem töltjük be. Ha sérült, a debug-indítás ezzel megkerülhető. Az új játék mentései a gyűrűben fokozatosan kiszorítják a régit.
  - Az alkalmazás verzióját a Vite `define` adja a `package.json`-ból (`__APP_VERSION__`).

## Következmények

- Az M2-04 a meglévő vázra épít. Feladatai:
  - a `SaveGame`-et kibővíti a kolóniával és a kerttel; minden új rész a `serialize` / `parseSaveGame` / `hydrate` hármasba kerül, saját teszttel;
  - napi másolat, helyreállító képernyő, export és import a felületen, `navigator.storage.persist()`.
- A sémaváltozás menete: emeld a `SAVE_SCHEMA_VERSION`-t, írj migrációt a `migrations/index.ts`-be, és a régi build arany mentése mellé tegyél újat az új verzióval.
- Az M2-05 a `TimeKeeper` réseit kapja meg. Addig a `DiscardGapPolicy` eldobja őket, de a panel számolja.
- A teljes mentés kb. 2,5 ms szinkron munka percenként. Ha a kolónia nagyobb lesz, a másolás és az ellenőrzőösszeg workerbe költözhet, a formátum változása nélkül.
- **Ismert korlát:** ha elhagyáskor éppen egy automatikus mentés fut, a követő írás már nem fér bele, és az utolsó legfeljebb 60 másodperc elveszhet. Csak Chromiumban teszteltük. A Safari és a Firefox viselkedése az M5-04 füsttesztjébe kerül.

## Elvetett lehetőségek

- **JSON a typed array-ek base64-ével:** egyharmaddal nagyobb, és minden mentésnél kódolni kell. A strukturált klón ingyen viszi a nyers bájtokat.
- **`localStorage`:** szinkron, kb. 5 MB-os keret, csak szöveg.
- **Másolatok forgatása átnevezéssel, több tranzakcióban:** egy félbeszakadt forgatás egyszerre több másolatot is érinthet. A gyűrű egyetlen írással jár.
- **A zár elvétele (`steal`):** a régi fül nem tudná biztosan, hogy már nem írhat, és felülírhatná az új mentéseit.
- **A gép órájának feltétlen elfogadása:** az óra előre-hátra állításával korlátlan idő lenne nyerhető.
- **Szerveridő:** nincs szerver, és a játéknak hálózat nélkül is mennie kell.
- **Mentés csak `pagehide`-ban:** a Chromium ezt az írást eldobja (lásd a mért adatoknál).
