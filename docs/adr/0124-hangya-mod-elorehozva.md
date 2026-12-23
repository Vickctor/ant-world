# ADR-0124: Hangya-mód előrehozva, belső nézettel és WASD-vel

- **Állapot:** Elfogadva (a tulajdonos döntése)
- **Dátum:** 2026-12-23

## Kontextus

Az [ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md) az MVP-be egy kattintásos, követőkamerás hangya-módot vett fel (M9-01), az [ADR-0083](0083-hullamok-elobb-latvany-es-jatekelmeny.md) az építkezés utánra tette. A WASD-s, falon járó változat az MVP után jött volna (M13). A tulajdonos most first person módot szeretne, a következő lépésnek.

Ami már megvan hozzá: a hangyák a talajon, a száron, a falon és a mennyezeten is járnak; a munkák a `WorldOps`-on át hatnak a világra; az alaplépés 20 ms. Ami hiányzik: a hangyák 100 ms-onként, celláról cellára lépnek, a nézet ennyivel a modell mögött jár, és a kert kamerája 22 mm-nél nem megy közelebb.

## Döntés

A hangya-mód (M9) az M5-03 elé kerül, hat lépésben. A sorszámok maradnak.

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
