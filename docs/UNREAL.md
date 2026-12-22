# Hangyavilág – terv az Unreal-változathoz

2026-12-22 · **elhalasztva**: előbb a PWA realisztikus mintajelenete dönt ([ADR-0112](adr/0112-realisztikus-latvany-a-pwa-ban-mintajelenettel.md)); ez a terv akkor lép életbe, ha az nem elég jó. A hozzá tartozó döntés: [ADR-0111](adr/0111-unreal-nezet-a-meglevo-mag-folott.md)

A cél: ugyanaz a játék, fotorealisztikus látvánnyal, akadás nélkül. A játékmenetet továbbra is a [PLAN.md](PLAN.md) írja le; ez a fájl csak azt, ami az Unreallel változik.

## Mi marad, mi változik

| Rész | Sorsa |
| --- | --- |
| Szabályok, hangya-MI, idő, évszakok, távollét, mentés | Marad, ugyanaz a kód fut |
| Egyensúly, fajadatok, küldetések, magyar szövegek | Marad |
| Prezenterek (a felület adatai) | Marad |
| Talajháló (`meshing`) | Az algoritmus marad; ha kell, C++-ba kerül, a mostani tesztekkel összevetve |
| 3D nézet (Three.js) | Új, Unrealben |
| Felület (React) | A kirajzolás új (UMG); a természetbúvár-napló stílus marad |
| Hang | A mag továbbra is megmondja, mikor mi szóljon; a megszólaltatás új |
| Low-poly modellek | Csak helykitöltők a végleges modellekig |

```mermaid
flowchart LR
  subgraph mag [Mag: TypeScript, V8, saját szál]
    D[domain + content] --> A[application: port, prezenterek]
  end
  subgraph ue [Unreal: C++]
    H[ISimHost] --> R[Hangyák, talaj, növények]
    H --> U[UMG-felület]
  end
  A -- "pózok, események, nézetmodellek" --> H
  H -- parancsok --> A
```

## Látvány

A mérce egy természetfilm makrofelvétele: alacsony fény, sekély élességmélység közelről, nedves föld, áttetsző levelek. A stratégiai nézet közben olvasható marad.

| Elem | Megoldás |
| --- | --- |
| Hangya | Új, nagy felbontású modell: fényes, enyhén áttetsző kitin, finom szőrök, összetett szem. Közelről csontváz és talajhoz igazított lábak; távolabb példányosított, animált változat |
| Királynő, fiókák | Saját modell; a lárva és a pete bőre áttetsző |
| Fészek | A voxelek sima hálója, szemcsés, rétegzett földanyaggal, gyökerekkel, kavicsokkal; meleg, irányított fény, hogy a kamrák látszódjanak |
| Erdő | Szkennelt avar, moha, kéreg, kövek, fű; az elrendezést a mag adja, nem kézi pályaépítés |
| Fény | A kert órája szerinti nap, Lumen szoftveres módban, virtuális árnyéktérkép |
| Időjárás, évszak | Eső, harmat, hó, avar a mag meglévő állapotaiból |

## Teljesítmény

A „nem laggol” mérhető feltétel, nem ígéret:

- **60 képkocka/s** az átlagos célgépen (lásd lent), a képkockák 99%-a 20 ms alatt; 100 ms-nál hosszabb akadás játék közben nincs.
- 300 hangya a kötelező, 500 a cél.
- A mag saját szálon fut; ha késik, a kép az utolsó két pillanatkép között simán megy tovább.
- Az árnyalók előre elkészülnek, az erdő darabokban, előre töltődik.
- Belső felbontás skálázással (TSR), négy minőségi fokozattal.
- Minden Unreal-lépés PR-jében ott a mérés ugyanarról a kameraútról.

### Célgépek

A tulajdonos döntése (2026-12-22): a játék átlagos vagy kicsit erősebb gépeken fusson jól, nem a fejlesztő gépére készül. Az első platform a Windows; a Mac utána jön.

| Szint | Példa | Cél |
| --- | --- | --- |
| Minimum | GTX 1650 osztály, 4 GB videomemória, 16 GB memória | 1080p, alacsony minőség, felskálázva, legalább 30 képkocka/s |
| **Átlagos: erre tervezünk** | RTX 3060 vagy laptopos RTX 4060, 6–8 GB videomemória, 16 GB memória | 1080p, közepes–magas minőség, felskálázva, **60 képkocka/s** |
| Kicsit erősebb | RTX 5070 osztály | 1440p, legmagasabb minőség, 60 képkocka/s |

Az alap a 2026. novemberi Steam-felmérés, sajtóbeszámolók szerint: a négy leggyakoribb kártya az RTX 5070, az RTX 3060 és a két RTX 4060, a leggyakoribb memória a 16 GB, a leggyakoribb felbontás az 1080p. A szintek célszámai tervek, amíg az U2-04 meg nem méri őket. Integrált grafikára a webes változat marad.

Ami ebből a látványra következik:

- **Az átlagos szinten kell fotorealisztikusnak lennie**, a kapunál (U2-05) ezt a képet nézzük, nem a legmagasabbat.
- **Fény:** átlagos szinten a Lumen könnyített módja (Lumen Lite), minimumon Lumen nélkül, egyszerűbb szórt fénnyel; a teljes Lumen csak az erősebb gépeké. A hardveres sugárkövetés sehol nem feltétel.
- **Videomemória:** átlagos szinten legfeljebb 5 GB, minimumon 3 GB. Ezért kevés, sokszor újrahasznált anyag, legfeljebb 2K-s textúrák, 4K csak a közeli hangyán.
- **Részletesség oda, ahova a kamera néz:** a fűszálak és a hangyaszőr távolabb leegyszerűsödik.
- Minden látványelem az alacsony változatával együtt készül el, nem utólag butítjuk.

### Fejlesztőgép

A Windows-változatot Windows gépen kell lefordítani és mérni; Macről ez nem megoldható. Kell tehát egy átlagos szintű Windows PC, saját, kölcsönkért vagy bérelt. Macen a fejlesztés nagy része elvégezhető: az Epic követelményei szerint (keresési kivonat, az U1-01 ellenőrzi) M2-től van Nanite és virtuális árnyék, béta állapotban; az ajánlott gép M3, 32 GB memóriával. Az 5.8-hoz az Xcode 26.1.1 az ajánlott, a 26.4 nem használható.

## Lépések

Az eddigi munkamód marad: egy lépés, egy PR, átvétel. „Hol”: a felhőben (F) vagy a tulajdonos gépén (G).

### U0 – Leválasztható mag

- [ ] **U0-01 Terv és döntés** (F): ez a fájl és az ADR-0111 elfogadása.
- [ ] **U0-02 Fej nélküli csomag** (F): belépési pont a magnak nézet nélkül, egyfájlos build, a mérés parancsként, hash-teszt csupasz V8-ban.
  Kész, ha: a CI-ban a csomag és a mostani játék hash-sorozata egyezik.
- [ ] **U0-03 Hídprotokoll** (F): verziózott formátum a pózokra, parancsokra, lekérdezésekre, eseményekre, talajváltozásra; rögzített minta-adatfolyam.
  Kész, ha: egy C++ tesztprogram motor nélkül beolvassa a mintát, és minden mezője egyezik.

### U1 – Az Unreal életre kel

- [ ] **U1-01 Üres projekt és gépmérés** (G): a verziók rögzítése, Windows-build az átlagos szintű gépen, üres jelenet mérése.
- [ ] **U1-02 A mag az Unrealben** (G): `ISimHost`, saját szál, a hash egyezik a webes változattal.
- [ ] **U1-03 Szürke doboz** (G): terep, fészekszelet és 300 mozgó hangya helykitöltő modellekkel, két kameranézet.
  Kész, ha: egy webes mentés betöltődik, és ugyanazt a kolóniát mutatja.

### U2 – Látványszelet

A tisztás és a fészek végleges minőségben, új játékmenet nélkül.

- [ ] **U2-01 A hangya** (G): végleges dolgozó és járás. Ez a legnagyobb kockázat, ezért jön először.
- [ ] **U2-02 A fészek** (G): földanyag, kamrák fénye, királynő, fiókák.
- [ ] **U2-03 A tisztás** (G): szkennelt talaj, növényzet, napszak, eső.
- [ ] **U2-04 Tömeg** (G): 300–500 hangya részletességi szintekkel, mérés mindhárom célszinten.
- [ ] **U2-05 Kapu:** a tulajdonos megnézi mozgásban és mérve, az átlagos szint beállításaival. **Ha a látvány vagy a sebesség nem jó, itt állunk meg**, és a webes játék közben nem sérült.

### U3 – Játszható újra

- [ ] **U3-01** HUD, idő, hangyakijelölés (G)
- [ ] **U3-02** Parancsok: munkamegosztás, jelölések, ásás, osztagok, feromonút, őrség (G)
- [ ] **U3-03** Napló, krónika, statisztika, fejlesztési fa, küldetések (G)
- [ ] **U3-04** Mentés, távollét, új játék, beállítások (G)
- [ ] **U3-05** Zsákmány, pók, vadászat végleges modellekkel (G)
- [ ] **U3-06** A 20 m-es erdő darabokban töltve, évszakok, hó (G)
- [ ] **U3-07** Hang és zene (G)

Kész, ha: minden elérhető, ami ma a weben. A lépések induláskor tovább bomlanak.

### U4 – Tovább és kiadás

A [MILESTONES.md](MILESTONES.md) hátralévő játékmeneti lépései (katonák, nászrepülés, nagy események, hangya-mód), majd csomagolás és kiadás. A modellrészük már az U1–U3 közben is készülhet a felhőben.

## Ötletek a COLONY-elemzésből

| Ötlet | Nálunk | Javaslat |
| --- | --- | --- |
| Szimuláció és grafika szétválasztva; idle működés, távolléti összefoglaló; automatikus munkamegosztás | Kész | Marad |
| Fészeképítés, évszakok, időjárás, felderítés, ragadozók | Nagyrészt kész | Marad |
| **Játékosi szabályok** („ha a cukor két napnál kevesebbre elég, több gyűjtő”) | Nincs | **Átveszem elsőként:** a távollétet is jobbá teszi, és kizárólag a magot érinti |
| **Előrejelzés** készletre és fiókákra, mindig látható helyen | Részben, a statisztikában | Átveszem az U3-01 HUD-jába |
| **Fajonként eltérő stratégia** (maggyűjtő, gombatermesztő) | Egy faj, a `SpeciesProfile` előkészítve | A kiadás után az első bővítés: maggyűjtő faj |
| Generációk, kolóniavonal | A nászrepülés ennek a kezdete | A nászrepülés után: az új királynő örököl egy vonást |
| Ökológiai adatbázis | Terepnapló, megfigyelések | A meglévő naplót bővítjük |
| Rivális kolóniák | Elvetve ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md)) | Marad elvetve |
| AI-val generált 3D modellek | Nincs | Kövekhez, termésekhez kipróbálható; a hangyához nem |

## Kockázatok

| Kockázat | Védekezés |
| --- | --- |
| A hangya nem lesz elég élethű | Az U2-01 az első látványlépés; ha a szkriptelt modell kevés, vásárolt vagy megrendelt modell |
| Átlagos gépen lassú vagy nem elég szép | Lumen Lite és memóriakeret az elejétől, mérés minden lépésnél, kapu az U2-05-ben |
| Nincs átlagos szintű Windows gép a méréshez | Kölcsönkért vagy bérelt gép az U1-01-től; mérés nélkül nem mondjuk késznek a teljesítményt |
| A PuerTS nem fut a rögzített motorral vagy Apple-chipen | `ISimHost`; tartalék a saját V8-beágyazás. Az Apple-chipes támogatást még nem igazoltuk |
| Licenc: szkennelt assetek publikus repóban | Privát asset-tároló; publikus csak a saját kód. A Fab és az Unreal feltételeit kiadás előtt a hivatalos szövegben ellenőrizzük |
| Nagy bináris fájlok a Gitben | Külön tároló Git LFS-sel |
| A két nézet szétcsúszik | Közös mag, hash-teszt, a webes látvány befagyasztva |

## Amit a tulajdonos dönt el

1. Milyen gépen készüljön az Unreal-változat, és van-e elérhető átlagos Windows PC? Az Unreal és a build együtt kb. 150–200 GB-ot kérhet (becslés).
2. Lehet-e pénzt költeni egy hangyamodellre, ha a saját nem elég élethű?
3. Marad-e nyilvánosan játszható a webes változat?
