# ADR-0124: Hangya-mód előrehozva, belső nézettel és WASD-vel

- **Állapot:** Elfogadva (a tulajdonos döntése)
- **Dátum:** 2026-12-23

## Kontextus

Az [ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md) az MVP-be egy kattintásos, követőkamerás hangya-módot vett fel (M9-01), az [ADR-0083](0083-hullamok-elobb-latvany-es-jatekelmeny.md) az építkezés utánra tette. A WASD-s, falon járó változat az MVP után jött volna (M13). A tulajdonos most first person módot szeretne, a következő lépésnek.

Ami már megvan hozzá: a hangyák a talajon, a száron, a falon és a mennyezeten is járnak; a munkák a `WorldOps`-on át hatnak a világra; az alaplépés 20 ms. Ami hiányzik: a hangyák 100 ms-onként, celláról cellára lépnek, a nézet ennyivel a modell mögött jár, és a kert kamerája 22 mm-nél nem megy közelebb.

## Döntés

A hangya-mód (M9) az M5-03 elé kerül, hat lépésben (az M9-01 mérése óta hétben). A sorszámok maradnak.

1. **Kamera:** belső nézet a hangya szeméből, csápokkal a kép alján; görgővel a hangya mögé húzható.
2. **Irányítás:** WASD és egér, Shift futás, E művelet, Q szaglás, Esc kilépés. Kattintásos menet nincs.
3. **Belépés:** bármelyik kijelölt dolgozó vagy katona átvehető a kártyájáról. Kilépéskor a saját munkáját folytatja.
4. **Terület:** előbb a felszín és a növényszárak, utána a fészek. A szelet nyitott elejét hangya-módban földfal zárja le; ez csak látvány, a modell nem változik.
5. **Tevékenységek:** élelem hordása, levéltetű fejése, szagnyom húzása, harc és vadászat.
6. **Tét:** a hangya meghalhat, ahogy bármelyik társa; ekkor a kamera visszatér a kertbe. Gyerekmódban megsérül, és hazamegy.
7. **Idő:** 1×, a kolónia közben dolgozik. Riadónál jelzés jön.
8. **Sebesség:** séta a hangya saját tempójában (10–16 mm/s), futás kb. 2,5×; teherrel nincs futás.
9. **Felület:** csak az E művelete, a teher, a fészek iránya és a riadó látszik.
10. **Szaglás:** a Q nyomva tartására a kép elhalványul, és színes felhők mutatják a közeli élelmet, a nyomokat, a fészket és a veszélyt.

Claude javaslatai, amelyek a lépések elején még módosíthatók:

- A játékos hangyája ugyanannyit hord, mint a többi; a korábbi terv „több jutalma” elmarad. A többletet az adja, hogy a szagnyoma a társait is odavezeti.
- Ablakváltáskor a hangya megáll, és kattintásra folytatható; a lap bezárása vagy elrejtése kilép a módból.
- A „Kevesebb mozgás” kapcsoló a fejmozgást és a kamera berepülését is kikapcsolja.

### Megvalósítás

- **Parancsok:** `TakeAnt`, `ReleaseAnt`, `SteerAnt` (irány, haladás, futás; kerekítve, csak változáskor) és `AntAct`. A modell a tick határán alkalmazza őket, így determinisztikus marad.
- **Mozgás:** új, 20 ms-os `PlayerMotion` rendszer mozgatja a játékos hangyáját a szabad irányba. A járhatóságot a meglévő rácsok döntik el, a felülethez a talajon és a száron a `conform` igazít. A fészekben a `conform` nem működik, oda folytonos felületkövetés kell.
- **Agy:** a hangya `PlayerBrain`-t kap; a munkaosztó, a riadó és az időjárás nem adhat neki feladatot. A hideg lassítja, az öregedés, a pók és a harc hat rá.
- **Nézet:** a nézés iránya azonnal, a nézetben fordul; a helyet a modell 20 ms-onként adja, a tömeg pillanatképétől külön. Új `AntCameraRig` a meglévő `CameraRig` felületen.
- **Mentés:** az irányítás nem kerül a mentésbe, a hangya kóborlóként töltődik vissza a terhével. Sémaemelés így várhatóan nem kell; ha mégis, migrációval és régi mentéses teszttel.

### Az M9-01 mérése

A debug panel „Hangyaszem” csoportja a valódi játékba teszi a kamerát, öt helyszínre. 1080p, 300 hangya, derült dél, a képkocka ideje (p50 / p95, ms):

| Hely | Alacsony | Közepes | Magas |
| --- | --- | --- | --- |
| Járat | 0,4 / 0,9 | 2,4 / 2,7 | 6,3 / 6,7 |
| Tisztás | 1,5 / 1,6 | 3,5 / 3,8 | 6,4 / 6,9 |
| Fű | 1,0 / 1,1 | 2,9 / 3,2 | 6,7 / 7,1 |
| Szár | 1,1 / 1,2 | 2,6 / 2,8 | 6,0 / 6,3 |

- **Kiinduló értékek** (a tulajdonos kipróbálása után, 2026-12-23): a szem 1,2 mm magasan van, 70° látószöggel. A képen a hangya csápja és rágója külön, ehhez a nézethez készült modell: a kép alsó széle alól nő, a közepét szabadon hagyja. Az első görgőkattanás 6 mm-rel a hangya mögé teszi a kamerát, szűkebb látószöggel és lefelé nézve; onnan 40 mm-ig húzható. Az M9-02 ezeket veszi át.
- **Mélységélesség** belső nézetben csak a saját csápokon, a közvetlen közeli talajon és enyhén a messzeségben van; a többi nézet beállítása itt szinte mindent elmosna.
- **A növények nem nyílnak szét** a kamera előtt, különben a fű kitérne a hangya elől.
- **Jó:** a járat, a kamra, a tisztás, éjjel és esőben is.
- **Nem elég jó:** a fűszálak töve fekete és egyenesre vágott, a nagy levelek árnyéka szemcsés, a talaj 1–2 cm-en belül elmosódik, a szelet elejét záró fal most egyszínű barna, a felderítetlen részek fátyla pedig hangyamagasságból kifakítja a képet. A fal az M9-03 dolga, a többié az új M9-01b.

## A tevékenységek megvalósítása (M9-04 – M9-06)

- **Élelem:** a játékos gyorsabban dolgozik, mint a többi hangya (falat 2,5 s, begy 6 s), hogy ne kelljen várnia; a hozott mennyiség ugyanannyi. A lelőhelyet a kolónia akkor tudja meg, amikor a terhet lerakta a raktárban.
- **Szagnyom:** az R gomb kezdi, a bejárat zárja le. Legfeljebb 1,8 m hosszú, és csak a középső 2 m-en működik, ahol a feromonutak is. Foglalt helyeknél nem ír felül semmit.
- **Harc:** az E a hangyát a rovart fogók közé teszi, onnan a `HuntSystem` ugyanúgy dönt róla, mint az osztagokról. A 10 cm-en belül várakozó osztag azonnal vele támad. Egyedül egy futóbogár ellen nagy eséllyel elpusztul: ez a tét.

## Szilárd tárgyak (M9-07)

- **Csak a játékos hangyájának szilárdak.** A kolónia hangyái továbbra is a navigációs rácson járnak, így a szimuláció és a mentés nem változik.
- **A kirajzolt formára mászik:** a tárgyak háromszögeit ugyanaz a kód adja, amelyik a képet; a kert köveié és leveleié a modellekből vett magasságtábla (`src/content/solidShapes.ts`), amelyet a modell változásakor újra kell mintázni. Az első beszálláskor készül el, kb. 50 ms alatt.
- **Csak a középső 2 m-en van így.** A távoli erdőben a nagy tárgyakat kikerüli, az aprókon átmegy.

## Tapogatás és harapás (M9-08)

- **Csak a képben él.** A felvehető morzsák, kavicsok, szirmok és a talaj apró állatai a játékos hangyája körül, kb. 16 cm-en belül vannak; a szimuláció, a mentés és a kolónia nem tud róluk. Ezért nem jár értük élelem vagy pont.
- **A harapás munka is lehet:** élelemnél és rovarnál ugyanazt indítja, mint az E, de a fogást nem engedi el.

## Következmények

- A nagy események (M5-03) hat lépéssel később jönnek. Bármelyik lépés után meg lehet állni, mindegyik magában is játszható.
- Legnagyobb kockázat a látvány: a talaj, a fű és a hangyák eddig legalább 22 mm-ről látszottak. Ezért az első lépés mérés, a képekről a tulajdonos dönt.
- A második kockázat a fészek: a voxeles felületen a szabad mozgás és a nyugodt kamera új munka.
- A később készülő építmények (M8) és erdőrészek bejárhatóságát a saját lépésükben kell ellenőrizni.
- Az M13 szűkül: dajkálás, takarítás és fiókák költöztetése hangyaként, kattintásos irányítás a kisebbeknek. A játékos-ásás az M14-ben marad.

## Elvetett lehetőségek

- **Kattintásos, követőkamerás változat:** olcsóbb, de inkább nézelődés, mint irányítás.
- **Csak belső vagy csak hátsó nézet:** a kettő ugyanaz a kamera más távolsággal, kevés többletmunkával.
- **Sebezhetetlen hangya vagy lassított gazdaság:** elvenné a tétet, illetve előnyt adna a hangya-módnak.
- **Átlátszó üveglap a szelet elején:** olcsóbb, de nem föld alatti érzés.
