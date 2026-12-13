# ADR-0020: A kolónia modellje, a hangyák nevei és a mozgás helye a mentésben

- **Állapot:** Elfogadva (M1-02)
- **Dátum:** 2026-12-13

## Kontextus

Az M1-02 hozza a kolóniát: a királynőt és 12 dolgozót, akik a fészekben és a bejárat körül kóborolnak, és mindegyiküknek neve van. A mérőjelenet kóborló hangyái ([ADR-0015](0015-voxel-halo-es-navigacio.md)) eddig névtelen helyek voltak egy tömbben. Most öt kérdésben kellett dönteni:

1. Mi a hangya a modellben, és mi a királynő?
2. Honnan jönnek a nevek, és milyen szavak lehetnek?
3. A hangyák helye része-e már a modell állapotának (mentés, állapot-hash)?
4. Hogyan kerül a kolónia a mentésbe, és mi lesz a régi mentésekkel?
5. Hogyan látszik a királynő, amíg nincs saját modellje?

## Döntés

- **A hangya az identitása.**
  - Az `Ant` azt tartja, aki a hangya: azonosító, kaszt (`worker` | `queen`), kikelés ideje (biológiai idő, az induló hangyáknál negatív) és név. Azt, hogy hol van és mit csinál, az őt mozgató rendszer tartja. Ez most a `WanderSystem`, az M1-06-tól a munka.
  - A `Population` adja az azonosítókat. Ezek nőnek, és soha nem kerülnek újra kiosztásra, így egy elpusztult hangya azonosítója nem mutathat másik hangyára.
  - A `Queen` az `Ant` alosztálya. Saját adata a kamrája (a fiókakamra zónája), ott él és ott petézik majd (M2-01). Egy kolóniának legfeljebb egy királynője van.
  - A `Colony` most a népességből áll; a fiókák és a készletek később csatlakoznak (M1-04, M2-01).
- **Induló kolónia.**
  - A királynő 380–460, a dolgozók 4–60 naposak (`content/balance/colony.ts`).
  - A királynő kapja az első azonosítót.
  - A korok a `colony`, a nevek a `names` véletlenfolyamból jönnek: ugyanaz a seed ugyanazt a kolóniát adja.
- **Nevek.**
  - A nevek adatok, nem felületi szövegek: a mentésbe kerülnek, és a játékos átírhatja őket (M1-03). Ezért a szólista a `content/names` alatt van, nem az i18n-ben. A név legfeljebb 32 karakter, és nem kezdődhet vagy végződhet szóközzel.
  - A tulajdonos döntése szerint a nevek **kedves szavak, nem emberi nevek**.
  - A listát az anyakönyvezhető utónevek hivatalos jegyzékével (HUN-REN NYTK, 2025. július 31.) vetettük össze. Sok kedves szó anyakönyvezhető név (Málna, Mogyoró, Szilva, Dió, Bodza, Harmat, Gyöngy, Szellő, Csillag…; a melléknevek közül a Bátor, az Álmos és a Sebes), ezek kimaradtak. Új szónál ugyanígy kell ellenőrizni.
  - A lista: 96 szó dolgozóknak, 32 melléknév és 25 királynőnév.
  - A `NameGenerator` olyan szót ad, amelyet élő hangya nem visel. Ha mind foglalt, „melléknév + szó” párt ad („Fürge Morzsa”, több mint 3000 lehetőség), és csak ezek elfogyása után ismétel.
- **A hangyák helye még nem modellállapot.**
  - A mozgás (`Locomotion`, `WanderSystem`) az M1-06-ig helyettesítő viselkedés. Nem mentjük, és nincs az állapot-hashben, ahogy a mérőjelenetben sem volt.
  - A saját, seedből származó véletlenfolyamából húz (`SeededRng(seed).fork('motion')`), nem a mentett folyamokból. Így a mentés és a betöltés pontos marad: a betöltött játék hash-e ugyanaz, mint a mentetté, és ugyanúgy folytatódik.
  - Betöltéskor a hangyák újra a helyükre kerülnek: a királynő a kamrájába, a dolgozók a céljaik egyikére.
  - Két szerep van:
    - **dolgozó:** a kamrák padlójának három-három pontja és 14 pont a bejárat körüli 25–150 mm-es gyűrűben; 40% eséllyel megy ki;
    - **királynő:** csak a saját kamrája padlója, 2,5–4 mm/s, 5–18 másodperces pihenőkkel.
- **Mentés: 2-es séma.**
  - A `world.colony` a következő azonosítót és a hangyákat tartja: azonosító, kaszt, név, kikelés, és a királynőnél a kamra.
  - A `parseSaveGame` ellenőrzi:
    - egyedi azonosítók a következő azonosító alatt;
    - ismert kaszt;
    - használható név;
    - véges kikelési idő;
    - kamra csak a királynőnél;
    - legfeljebb egy királynő.
  - Az 1→2 migráció `colony: null`-t ír. A játék ilyenkor az induló kolóniát adja, ahogy a fészek nélküli mentésnek az induló fészket ([ADR-0019](0019-kert-hatter-es-nezetvaltas.md)).
  - Elkészült a `v2.hvsave` arany mentés. Benne egy átnevezett hangya is van, így a teszt a név megmaradását is ellenőrzi.
  - A `hydrate(save)` már nem állítja vissza az ütemezőt. A rendszerek egy része a betöltött kolóniára épül, ezért a hívó előbb felépíti őket, és utána hívja a `scheduler.restoreTimings(save.systems)`-t.
- **Nézet.**
  - A pillanatkép kasztbájtja a kaszt helye a `CASTES` listában.
  - A `RegionCrowd` régiónként egy rajzolási hívásban rajzolja a hangyákat az `ant_worker` assetből. Amíg az asset nem töltődött be, a betöltő helyettesítője áll a helyén.
  - A királynő a dolgozó modellje 1,6-szoros méretben (kb. 10 mm), amíg nincs saját modellje (M2-01).
- **Debug.**
  - A port új `Colony` lekérdezése sima adatot ad (azonosító, kaszt, név, kikelés).
  - A `/?debug` panel „Kolónia” részében a királynő neve, a dolgozók száma (ebből hány van kint) és a nevük látszik. Az adatlapig (M1-03) csak itt lehet látni a neveket.

## Következmények

- **Újratöltéskor a hangyák új helyről indulnak.** A nevek, a korok és a királynő kamrája megmaradnak, a helyük nem. Ez az M1-06-ig így marad. Akkor a munka állapota és a hangyák helye modellállapot lesz: 3-as séma, migrációval és arany mentéssel.
  - *Megjegyzés (M1-06):* ez az 5-ös sémával lett meg, lásd az [ADR-0024](0024-gyujtes-es-behordas.md)-et. A `WanderSystem` már csak a mérőjelenetet mozgatja.
- Az M1-03 a pillanatkép azonosítóiból és a `Colony` lekérdezésből építi az adatlapot, a `RenameAnt` parancs az `Ant.rename`-et hívja.
- A születéssel (M2-01) a népesség nő. Ehhez a mozgásnak bővíthető rekeszek kellenek (`Walkers`), most a népesség állandó.
- Sokszor kell majd ellenőrizni, hogy egy új szó nem anyakönyvezhető-e. A jegyzék évente frissül, egy régi szó később névvé válhat. Ilyenkor a listából kivesszük, a már kiosztott nevek maradnak.

## Elvetett lehetőségek

- **A mozgás mentése már most:** a `Locomotion` és a kóborlás állapota kb. 60 bájt hangyánként. Az M1-06 viszont lecseréli a kóborlást, így a formátum egy része egy lépés múlva eldobható lenne. A `Locomotion` tárolását is át kellene alakítani, hogy a `SimState` része legyen.
- **A kóborlás a mentett véletlenfolyamból:** a mentés és a betöltés után a hash eltérne a meg nem szakított futásétól. A folyam állapota mentett lenne, a mozgásé nem.
- **Emberi utónevek:** a tulajdonos kifejezetten kedves szavakat kért.
- **A nevek az i18n-ben, kódként:** az átírt név szabad szöveg, a mentésbe kerül, és nyelvváltáskor sem változhat meg.
- **Királynő kasztjelzővel, osztály nélkül:** a kamrája (és később a petézése) királynőhöz tartozó adat; az alosztály ezt típusosan tartja.
- **Külön királynőmodell már most:** a petéző, nagy potrohú királynő az M2-01 fiókáival együtt készül, a `lay` kliphez.
