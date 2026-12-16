# ADR-0040: Krónika, királynő-oldal, statisztika, mérőmagyarázat, kamra-adatlap, vadászat és ködös kertrészek

- **Állapot:** Elfogadva (részben felülírja: [ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md))
- **Dátum:** 2026-12-15

## Kontextus

A tulajdonos egy tizenkét funkcióból álló fejlesztési ötletcsomagot hozott (királynő élettörténete, követett hangyák, eseménynapló, fészekfejlődés, fészekkárosodás, állapotjelzések, külvilág, vadászat, táplálékforrások, mérföldkövek, kutatási adatlap, statisztika), és azt kérte, hogy a mostani tervvel összevetve derüljön ki, mitől lesz a játék izgalmasabb. A kérdésére, hogy mi hiányzik most leginkább, mind a négy választ megjelölte: kötődés és történet, váratlan események és tét, több érdemi döntés, felfedeznivaló.

Az összevetés eredménye:

| Ötlet | A mostani tervben | Ami hiányzik |
| --- | --- | --- |
| Királynő élettörténete | Név, erőnlét, petézés több tényezőből ([ADR-0031](0031-fiokak-es-petezes.md)) | Saját oldal, idővonal, petézési trend |
| Követett hangyák | Adatlap, életrajz, emlékkártya ([ADR-0035](0035-nehezseg-elhullas-tetemek-es-uj-jatek.md)) | Tartós lista; az emlék 60 hangyára korlátos |
| Eseménynapló | Csak a legutóbbi távollét összefoglalója ([ADR-0038](0038-tavollet-osszefoglalo-es-lezaro-oldal.md)) | Tartós, visszanézhető krónika |
| Fészekfejlődés | Voxeles ásás, kamrajelölés (M3) | Kamra-adatlap, zsúfoltság |
| Fészekkárosodás | Penész (M4-04), beomlás (M8) | Nincs új igény az MVP-re |
| Állapotjelzések | Öt 0–100-as mérő, döntési jegyzetek | Szöveges ok és teendő, „mióta tart” |
| Külvilág | Egy, végig látható kertfolt | Felfedezés |
| Vadászat | Csak elhullott rovar gyűjtése | Élő zsákmány, kockázat |
| Táplálékforrások | Megvan (cukor, fehérje, víz, romlás) | – |
| Mérföldkövek | Bélyegzők (M2-07) | Időhöz kötött bélyegzők, kapcsolat a krónikával |
| Kutatási adatlap | Megfigyelések (M2-07b), lexikon (M9) | A tény és a feltevés megkülönböztetése |
| Statisztika | Nincs | Napi adatsor, grafikonok, előrejelzés |

Két ponton az ötletcsomag ellentmond egy elfogadott döntésnek: a játékos ott a környezetet alakítja (etet, nedvesít), és a mérők helyett szavas állapotokat javasol. A tulajdonos mindkettőről döntött.

## Döntés

### 1. A játékos szerepe nem változik

Marad az [ADR-0012](0012-a-jatekos-szerepe-es-a-fejlodes.md): a játékos a kolónia akarata, kívülről nem etet és nem öntöz. Az ötletcsomagból az kerül be, ami ehhez illik.

### 2. Krónika: a kolónia visszanézhető története

- **Mi kerül bele:** a kiemelt és a fontos események. Például bélyegzők, „elsők”, létszámhatárok, ínség kezdete és vége, ismerős hangya halála vagy búcsúja, nagy eső és szárazság, új kamra, lakoma, elkészült fejlesztés, a királynő állapotváltozása. Naponta legfeljebb néhány sor; apró megfigyelések nem kerülnek bele.
- **Megjelenés:** ikonos idővonal, naponként, a terepnaplóban. Minden esemény egy kézzel rajzolt ikon, így olvasni nem tudó gyerek is látja, mi történt. Kattintásra szöveg nyílik két szövegszinten, és onnan megnyitható az érintett hangya adatlapja vagy emlékkártyája.
- **Szűrés:** kategória szerint (szaporodás, kolónia, kert és időjárás, élelem, veszteség, évszak).
- **Szöveg sablonból:** a modell eseménykódot és paramétereket ad, a mondat az `i18n`-ben van. A krónika csak olyat ír le, amit a szimuláció rögzített, és nem tulajdonít érzelmet a hangyáknak.
- **Élőben és távollétben ugyanaz:** a krónika a modell eseményeiből épül, a távolléti lépések eseményeiből is. Ugyanaz az esemény egyszer kerül bele.
- **Időbélyegzők:** az első hónap és az első évforduló bélyegzőt kap. Napi belépéshez vagy valós határidőhöz kötött bélyegző nincs.

### 3. A királynő saját oldala, öregedése és (később) az utódlás

- **Saját oldal:** név, kor, az alapítás óta eltelt idő, az állapota szavakkal (például „jó kondícióban van”, „keveset petézik”), a petézés trendje, a legutóbbi fontos esemény és az élettörténete idővonalon (a krónika rá vonatkozó sorai).
- **Öregedés:** a királynő évek alatt öregszik, és a petézése lassan csökken. A görbe a fajprofil adata, forrással. Gyerek- és normál módban a királynő ettől sem pusztul el, csak kevesebbet petézik; valósághű módban a kolóniának így természetes vége van. A petézés továbbra is több tényező szorzata ([ADR-0031](0031-fiokak-es-petezes.md)), a kor ezek egyike.
- **Utódlás, az MVP után:** a nászrepülés (M9) után a játékos egy leánykirálynővel új kolóniát indíthat, és a régi kolónia krónikája családfába kerül. Az MVP terjedelme ettől nem nő.

### 4. Kedvencek: öt hely

- A játékos csillaggal jelölhet meg hangyákat; a lista öt helyes, és egy kattintással odavisz.
- A krónika a kedvencekről részletesebben ír (első út, nagy falat, vadászat), és az emlékkártyájuk a 60-as emlékkorláton felül, véglegesen megmarad.
- A jelölés nem ad előnyt, és nem változtat a hangya viselkedésén. Az „ismerős” fogalma ([ADR-0035](0035-nehezseg-elhullas-tetemek-es-uj-jatek.md)) megmarad a halálhírhez.

### 5. Statisztika: néhány rajzolt grafikon és előrejelzés

- **Adat:** a modell kerti naponként összesített sort ment (dolgozók, fiókák szakaszonként, a három készlet, kikeltek, elhullottak, behordott élelem, időjárás). A gyűjtés a krónikával együtt indul, hogy a korai történet ne vesszen el.
- **Grafikonok:** négy-öt naplóstílusú, kézzel rajzolt hatású grafikon: létszám, fiókák, készletek, kikelés és elhullás, időjárás. Három időtáv: 7 nap, 30 nap, a teljes történet. Egy pontra mutatva a pontos érték látszik.
- **Trendmondat:** minden grafikon alatt egy mondat arról, ami az adatból következik („a létszám az elmúlt 30 napban nőtt”). Okot csak ott mond, ahol a modell szabálya maga az ok.
- **Előrejelzés:** a trendből a napló előre is szól („ezzel az ütemmel a fehérje két napra elég”, „őszre kb. 120 dolgozó lehet”). Az előrejelzés becslésként van megfogalmazva, és a mostani ütemből számol.

### 6. A mérők maradnak, magyarázatot kapnak

- Az öt 0–100-as mérő marad a felületen.
- **Négy szint** színnel és ikonnal: rendben, figyelendő, gondot okoz, sürgős. A küszöbök a fajprofil és az egyensúly adatai.
- **Kattintásra magyarázat:** mit lát a napló, mióta tart, mivel járhat, mi lehet az oka, és mit tehet a játékos. Amit a modell csak valószínűsít, az „lehetséges ok” jelölést kap.
- **Kevés riasztás:** egy tartós baj egyszer szól, újra csak akkor, ha a szintje változik; javuláskor a jelzés eltűnik.

### 7. Kamra-adatlap és zsúfoltság (M3)

- A szeletben egy kamrára kattintva adatlap nyílik: mire használja a kolónia, férőhely, foglaltság, nedvesség, meleg, állapot.
- **A zsúfoltság számít:** a zsúfolt fiókakamra lassítja a petézést (új tényező a szorzatban), így az ásás aránya és a kamrajelölés valódi döntés. A hatás fokozatos, és a magyarázat (6. pont) megnevezi.
- Új fészekbaj az MVP-be nem kerül: a penész az M4-04-ben, a beomlás az M8-ban marad.

### 8. Ködös kertrészek, fejlesztésként megnyitva (MVP után)

- A kezdő kertfolt végig látszik, ahogy most.
- A szélén túl további kertrészek vannak, és amíg a kolónia nem ismeri őket, köd takarja őket.
- **Megnyitás:** egy kertrész a fejlesztésbolt egy projektje („hangyaút a komposzthoz”). Tartalékot és munkát kér, a hangyák látható utat taposnak oda, és a köd az útjuk mentén oszlik. Nem rögtön nyitható: bélyegző és kolóniaméret a feltétele.
- **Minden kertrésznek saját jellege van:** más talaj, más élelem, más veszély, más látvány (például komposzt széle sok rovarral, virágcserép alja nedves hűvössel, napos kőlap). A pontos listát a lépés dönti el.
- Ez a meglévő kertbővítés (M9) pontosítása.

### 9. Vadászat: kis élő zsákmány, csoportosan, kockázattal (MVP után)

- **Forrás nélkül nincs vadászat.** A fekete kertihangya főleg mézharmatból és elhullott rovarból él; hogy milyen élő zsákmányt ejt el, és hogyan, azt a lépés előtt forrásból kell ellenőrizni ([ADR-0034](0034-fejlesztesek-megfigyelesek-es-kerti-ev.md) elve).
- **Menete:** időnként kis élő rovar jár a kertben. Egy hangya megtalálja, társakat toboroz, együtt elejtik, és hazacipelik. A kimenetel háromféle: sikerül, részben sikerül (a zsákmány egy része vész el), vagy elmenekül.
- **Kockázat módonként:**
  - gyerekmód: a zsákmány legfeljebb elmenekül, senki nem sérül;
  - normál: a dolgozó megsérülhet, bent lábadozik, ritkán elpusztul;
  - valósághű: gyakoribb a veszteség.
- A vadászat eseménye a krónikába és a részt vevő hangyák életrajzába kerül.
- A hangyaleső mellé kerül az M6-ba, mert a sérülés és a veszteség ugyanarra a modellre épül.

### 10. Két javaslat, ami a saját lépésénél dől el

A tulajdonos ezekre nem válaszolt, ezért javaslatként szerepelnek:

- **Döntés a vadászatnál és a felfedezésnél:** zsákmánynál döntési jegyzet („Támadják meg?”), és a munkamegosztásban a felderítés aránya.
- **Események a ragadozók előtt:** ritka, veszélytelen kerti látogatók megfigyeléssel és krónikasorral, és ritka lakomák előjellel.

### 11. Ütemterv

A tulajdonos döntése: ami a meglévő adatokra épül, az most jön, a többi az MVP után.

- **Új lépések az M2-ben**, az M2-07b után, sorszámváltás nélkül:
  - **M2-07c Krónika és napi adatsor;**
  - **M2-07d Királynő-oldal és kedvencek;**
  - **M2-07e Statisztika és mérőmagyarázat.**
- **Új lépés az M3-ban:** **M3-02c Kamra-adatlap és zsúfoltság.**
- **MVP után:** a vadászat az M6-ba, a ködös kertrészek és az utódlás az M9-be kerül.

Az ütemterv 55 lépés.

## Következmények

- **Van mit visszanézni:** a krónika, a királynő oldala és a grafikonok a kolónia múltját mutatják, és a távollét után is segítenek megérteni, mi történt.
- **A mérők érthetőbbek:** a játékos látja az okot és a teendőt, nem csak egy számot.
- **Új modellrészek:** a krónika eseménysorai, a napi adatsor, a kedvencek, a királynő öregedése, a zsúfoltság tényezője. Mind a mentés része; a sémaváltásokat a saját lépésük hozza, migrációval.
- **A mentés nő:** a krónika és az adatsor évekig gyűlik. A lépés méri a méretet, és ha kell, a régi adatsort ritkítja (a napi sorokból heti), a krónika kiemelt eseményei viszont megmaradnak.
- **Távolléti pár:** a krónika és az adatsor a közös eseményekből és a kerti nap határán készül, élőben és távollétben ugyanúgy; a királynő öregedése és a zsúfoltság szabály. A vadászat térbeli munka, távolléti párját a saját lépése adja meg.
- **Tartalomírás:** a krónika mondatai, a mérők magyarázatai és az előrejelzések két szövegszinten készülnek; a királynő élettartamához és a vadászathoz forrás kell.
- **Hosszabb út:** négy új lépés az MVP-ig.

## Elvetett lehetőségek

- **Külső gondozás (etetés, nedvesítés), akár választható módként:** felülírná az ADR-0012-t, és a távollét újra büntetne.
- **Minden az MVP után:** a krónika és a statisztika csak onnantól gyűjtene adatot, a korai történet elveszne.
- **Minél több az MVP-be:** az ásás és a tél később jönne.
- **Minden apró megfigyelés a krónikában, vagy képernyőképes emlékek:** nagyobb mentés és zsúfoltabb oldal; távollétben nincs kép.
- **Szöveges naplóoldalak ikonok nélkül:** a legkisebbek nem tudnák olvasni.
- **Részletes kutatói statisztika:** gyereknek sok; a tulajdonos néhány egyszerű grafikont kért.
- **Számok helyett csak szavak a mérőkön:** a mérő marad, a magyarázat mellé kerül.
- **Több fészekbaj az MVP-ben** (kiszáradás, elázott kamra, eltömődő bejárat): hosszabb M4 lenne.
- **Köd a kezdő kertfolton:** elrejtené a már megrajzolt kertet, és a legkisebbeket zavarná.
- **Kertrész megnyílása magától vagy csak a felderítők munkájával:** a tulajdonos fejlesztésként akarja indítani.
- **Vadászat kockázat nélkül, vagy csak egy későbbi vadászó fajnál:** a tulajdonos a kertihangyánál is kéri, kockázattal.
- **Korlát nélküli kedvenclista:** öt hely elég, és korlátos marad a részletes naplózás.
