# ADR-0060: Stratégiai irány – a kert mint ellenfél, közvetlenebb parancsok, gyorsítható idő

- **Állapot:** Elfogadva (részben felülírja: [ADR-0012](0012-a-jatekos-szerepe-es-a-fejlodes.md), [ADR-0034](0034-fejlesztesek-megfigyelesek-es-kerti-ev.md), [ADR-0040](0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md); a rivális kolóniáról szóló rész felülírva: [ADR-0123](0123-online-szomszedok.md))
- **Dátum:** 2026-12-16

## Kontextus

Az M2 végére és az M3 közepére a játék rendszerei működnek, de a tulajdonos kipróbálás után azt mondta: kevés az interakció, a játékos elindítja a játékot, és nincs mit csinálnia, csak nézi. Három korábbi döntés együtt okozza ezt:

- a játékos csak súlypontokat állít (arányok, jelölések, fejlesztések), a végrehajtásba nem szól bele ([ADR-0012](0012-a-jatekos-szerepe-es-a-fejlodes.md));
- a tempó valós idejű: egy döntés eredménye órák vagy napok múlva látszik ([ADR-0002](0002-ido-modell.md));
- minden, ami tétet adna (ragadozó, vadászat, kertrészek, nászrepülés), az MVP utánra került ([ADR-0034](0034-fejlesztesek-megfigyelesek-es-kerti-ev.md), [ADR-0040](0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)).

A PLAN.md kockázati táblája ezt előre jelezte („az irányítás nem ad elég döntést”); a döntési jegyzetek és a megfigyelések nem voltak elég ellene. A tulajdonos 2026-12-16-án 32 feleletválasztós kérdésben döntött az új irányról.

## Döntés

**A Hangyavilág stratégiai kolóniaépítő lesz, amelyben a kert az ellenfél.** A játékos továbbra is a kolónia akarata, de közvetlen parancsokat ad, az idő ülés közben gyorsítható, és a játéknak van győzelme és veresége. Egy ülés akár egy óra folyamatos játékot is ad.

### Szerep és idő

| Kérdés | Döntés |
| --- | --- |
| Műfaj | Stratégiai jelleg, célokkal és tétekkel; az ellenfél a ragadozók és a természet, rivális kolónia nincs |
| A játékos szerepe | A kolónia akarata marad, de közvetlenebb parancsokkal; kívülről („kertész keze”) továbbra sem avatkozik be |
| Idő ülés közben | Szünet, 1×, 5×, 20×; szünetben is adható parancs; nagy eseménynél a játék magától 1×-re lassít |
| Idő zárva | Valós időben telik, mint eddig |
| Távollét | Kisebb veszély: ragadozó jöhet, de legfeljebb néhány dolgozó veszhet el, a királynő nem |
| Évszakok | A kerti év az alapértelmezés; a valós naptár választható marad |
| Gyerekmód | Békés marad: nincs halál, a veszélyek senkit nem ölnek meg |

### Parancsok

- **Gyülekező:** a játékos egy helyre vagy célpontra kattint, és megadja a csapat méretét (kicsi, közepes, nagy); a hangyákat a kolónia választja ki. Kijelölőkeret és egyedi parancs nincs.
- **Feromonút:** a felszínre rajzolt út, amit a hangyák követnek. Elhalványul, ha nem járnak rajta, és az eső elmossa.
- **Riadók** (egy gomb, lehűlési idővel): mindenki haza; mindenki ide; a bejárat lezárása; a fiókák mentése.
- **Felderítés:** a terep látszik, de az élelem, a zsákmány és a ragadozó csak akkor, ha felderítő megtalálta.
- **Kedvencek:** egy kedvenc hangya egy gyülekező élére állítható. Tapasztalatot gyűjt, a csapata jobban teljesít, és el is veszhet.

### Veszély, vadászat, erő

- **Első ragadozó a pók**, két fajtában: portyázó (a kertben jár, magányos hangyákat kap el) és hálószövő (egy útvonalat zár el). A hangyaleső, a madár és a többi később jön.
- **Vadászat:** kis élő zsákmány jár a kertben, a játékos csapatot küld rá.
- **Veszteség:** normál módban az összecsapások hangyákba kerülnek; valósághű módban többe.
- **Erő:** az őrség új munkakör, kijelölhető őrhelyekkel. Külön katonakaszt nincs, mert a fekete kertihangyának sincs: a bőven etetett lárvákból nagyobb, erősebb dolgozók kelnek.
- **Lárvaetetés:** a játékos állítja, mennyi fehérje megy a lárvákra: sok kis dolgozó gyorsan, vagy kevesebb nagy. A szárnyasok nevelése később ugyanígy indul.

### Tér és építés

- **Pálya:** nagyobb kertfolt (kb. 1 × 1 m) és megnyitható kertrészek. Egy kertrészhez három dolog kell együtt: a felderítők megtalálják az átjárót, a hangyák utat építenek oda, és a kolónia elindít egy fejlesztési projektet.
- **Felszíni építmények:** fedett út, előretolt raktár, második bejárat, védősánc a bejáratnál, tetűistállók több növényen.
- **Építőanyag:** a fészekből kiásott föld (a kupackészlet, [ADR-0054](0054-foldkupac.md)). Új gyűjthető anyag nincs.

### Cél és haladás

- **Győzelem:** a nászrepülés, feltételekhez kötve, nem a naptárhoz: létszám és érett királynő; tartós készletbőség; a szükséges fejlesztések és kamra; megfelelő időjárás. Utána a kolónia tovább játszható.
- **Vereség:** a királynő elvesztése. Normál módban a kolónia új királynőt nevelhet, ha van elég fiókája és készlete; valósághű módban a vereség végleges.
- **Fejlesztések:** 15–20, ágakban, ahol az egyik irány drágítja a másikat.
- **Küldetések:** egyszerre 2–3 nyitott cél, jutalommal; ezek vezetnek a nászrepülésig.
- **Események:** ritkák, de nagy tétűek. Köztük az építés, a felderítés és terjeszkedés, a vadászat szervezése és a gazdaság hangolása adja a tennivalót.
- **Hangya-mód:** egyszerű, kattintásos változata (cipelés, fejés; ásás nélkül) előrekerül az MVP-be.

### Sorrend

Új mérföldkő indul azonnal, **MS – Stratégia** néven, az M3 maradéka (M3-03, M3-04) és az M4 elé. Az első lépése a sebesség és a szünet a HUD-on, utána a parancsok, és csak azután a nagyobb kert. A lépések a [MILESTONES.md](../MILESTONES.md) fájlban vannak; a részleteket (számok, küszöbök, források) minden lépés a saját elején, a tulajdonos döntéseivel rögzíti.

## Következmények

- **Felülírt részek.** Az ADR-0012-ből a közvetett irányítás elve szűkül: a végrehajtás a hangyáké marad, de a játékos helyre és célpontra is küld. Az ADR-0034-ből megváltozik a ragadozók sorrendje (a pók kerül előre a hangyaleső elé), és a nászrepülés az MVP része lesz. Az ADR-0040-ből a vadászat és a kertrészek az MVP-be kerülnek, és a kertrész megnyitásához a fejlesztési projekt mellé felderítés és útépítés is kell. Az ADR-0013 és az ADR-0034 kerti éve közül az alapértelmezés megfordul.
- **Tudatos egyszerűsítés.** A fekete kertihangya kolóniája a királynő nélkül kihal, új királynőt nem nevel. A normál mód pótlása ezért „egyszerűsítés” jelölést kap a valós tényállással; a valósághű mód a valóságot követi.
- **Az idő modellje.** A gyorsítással a kert órája ülés közben elszakad a fali órától. A véletlen világ (élelem, időjárás) eddig a fali idő réseihez kötött húzás volt; az MS-01-nek kell eldöntenie, hogyan marad ez determinisztikus és azonos élőben és távollétben. Erről az MS-01 külön ADR-t ír.
- **Teljesítmény.** A 20× sebesség hússzor annyi szimulációs lépést kér képkockánként, az 1 × 1 m-es kert négyszer akkora felszínt és navigációs rácsot. Mindkettőt mérés előzi meg (MS-01, MS-02); ha a keret nem tartható, a fokozat vagy a méret csökken.
- **Távolléti párok.** Minden új szabálynak kell távolléti megfelelője. A harc és a ragadozó távollétben más (kisebb) veszélyt jelent: ez az első hely, ahol élő és távolléti szabály szándékosan eltér, ezért külön tesztet és magyarázatot kap az összefoglalóban.
- **Méret.** Az MVP kb. 28 lépéssel nő. A hangulat is változik: a nyugodt megfigyelés megmarad a gyerekmódban és az események közti időben, de a normál mód tétre megy.
- **Assetek.** Új modellek kellenek: két pók, két-három zsákmányállat, szárnyas hangyák, építmények, a kertrészek kellékei.
- **Források.** A zsákmány fajtáit, a pókok viselkedését, a fedett utat és a nászrepülés feltételeit a megfelelő lépés forrásból ellenőrzi, mielőtt szabály lesz belőlük.

## Elvetett lehetőségek

- **Marad a nyugodt szimulátor, több apró tennivalóval.** A tulajdonos kipróbálta a döntési jegyzeteket és a megfigyeléseket; ezek nem adtak elég tennivalót.
- **Rivális kolónia mint fő ellenfél.** Gépi ellenfelet, második fészket és harcrendszert kérne; a tulajdonos a ragadozókat és a természetet választotta.
- **Kijelölőkeret és egységenkénti irányítás.** 300 önálló hangyánál a csapatszintű parancs illik a kolónia működéséhez, és a gyülekező egy kattintás.
- **Kertész keze (étel lerakása, öntözés).** A kívülről beavatkozás elve marad.
- **Csak nyitva haladó idő.** A távollét és az „amíg távol voltál” oldal kész és jól működik; a gyorsítás ülés közben megoldja a lassú tempót.
- **Külön katonakaszt.** Ennél a fajnál nem valósághű; a nagy dolgozó ugyanazt a szerepet adja.
- **Naptárhoz kötött nászrepülés.** Egy valós évet kellene várni rá.
- **Az M3 befejezése előbb.** A felszíni építéshez szükséges földkészlet és az építmények (M3-01b, M3-02b) már megvannak; a hátralévő M3-lépések nem feltételei az új iránynak.
