# ADR-0074: Hangyaév – az évszakok és a hang előre, a nászrepülés nyárhoz kötve, évente csillagokkal

- **Állapot:** Elfogadva (részben felülírja: [ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md), [ADR-0034](0034-fejlesztesek-megfigyelesek-es-kerti-ev.md))
- **Dátum:** 2026-12-17

## Kontextus

A tulajdonos 2026-12-17-én külső játéktervezési elemzést készíttetett („Hangyavilág – Fejlesztési ötlettár és játéktervezési elemzés”; nincs a repóban). A fő megállapítása: a rendszerek megvannak, de a dramaturgia hiányzik. Nincs évszakos ív, és nincs érzékszervi jutalom (hang, apró visszajelzések). Valós naptár mellett a tél hónapokig tartó üresjárat. Az elemzés kutatással alátámasztott biológiai mechanikákat is javasol: levéltetű-minőség, „fejés vagy evés”, katica, társas immunitás, Lasius umbratus, Tetramorium-határháború.

Az elemzés jó része már eldöntött volt: a nászrepülés mint győzelem (ADR-0060), az alapértelmezett kerti év, a távolléti összefoglaló, az alapítás mint bevezető, az utódlás (M9). A tulajdonos tisztázó kérdések mentén döntött a többiről.

## Döntés

**1. Nagyobb átrendezés: az évszakok és a hang az MS közepére kerülnek.** Az MS-07b után, az MS-02 elé jön egy blokk:

1. az M3 maradéka (M3-03 távolléti ásás, M3-04 indulás érintetlen talajból), mert az M4-05 alapítása és a téli ásás ezekre épül;
2. a teljes M4 (M4-01 – M4-06);
3. egy új lépés, az **M4-07 Hangyaév**;
4. az **M5-01 Hang** és egy új lépés, az **M5-01b Visszajelzések**.

Utána folytatódik az MS a nagyobb kerttel (MS-02). A lépések azonosítója nem változik, csak a sorrendjük.

**2. Hangyaév (M4-07).** Évszakonként 1–2 évszakcél a küldetések mellett, például „300 dolgozó nyárra”. Az évszak végén zárókártya jön a krónikából. Télen év-album készül a krónikából, a statisztikából és a bélyegekből, és mellette egy „tavaszi terv” (kamrajelölés, fejlesztések előkészítése). Ez a téli tartalom. Ha nem jött össze nászrepülés, az év „nehéz év” lesz csillag nélkül. Az album így is elkészül, büntetés nincs, és jövőre újra lehet próbálni. Formicárium-mód nem készül.

**3. A nászrepülés nyárhoz és feltételekhez kötött, évente ismétlődik, és 1–3 csillagot ad** (MS-24, MS-25). A szárnyasok tavasszal nevelkednek, a kirepülés nyáron (június–szeptember, kerti évben a nyári hetekben) lehet, időjárás-ablakkal. A négy feltétel megmarad. A csillag a kirepült és túlélő szárnyasok számából és a választott nap időjárásából jön: rossz napon sok elvész (madár, eső). Minden nyárnak saját nászrepülése és csillagai vannak, és az év-album évről évre gyűlik.

**4. Hang és visszajelzések előre.** Az M5-01 hangja (CC0 zene, környezeti és eseményhangok) a fenti blokkba kerül. Az új M5-01b mikroanimációkat ad: mézharmatcsepp fejéskor, villanás kikeléskor, porfelhő a kész kamránál, felragyogó feromonút. Minden fontos hangnak vizuális párja van.

**5. Évszakos színek az M4-01-ben.** Évszakonkénti színszűrő (LUT) és aranyóra az évszakos látvánnyal. A mélységélesség, a tilt-shift és a többi utóeffekt az M10-ben marad.

**6. Biológiai mechanikák:**

- **Levéltetű-minőség és „fejés vagy evés” (MS-18).** Telepenként más tetűfaj, más mézharmat-hozammal; a Lasius niger a melezitózban gazdag mézharmatot kedveli (Fischer és mtsai., 2001). A telepeken kapcsoló dönti el, hogy fejik vagy fehérjéért megeszik a tetveket. Bő cukor mellett a hangyák többet esznek belőlük (Offenberg, 2001).
- **Társas immunitás az M4-04 penészében.** Egyszerű karanténkapcsoló: a fertőzött anyagot és hangyákat hordozók a fészek peremén maradnak, és ennek ára a lassabb munka (Stroeymeyt és mtsai., 2018). Teljes kórokozó-rendszer nem készül.
- **Katica (M6).** Az MVP utáni első ragadozó a katica lesz a tetűtelepeken, a hangyaleső elé kerül (felülírja az ADR-0034 sorrendjét). A Lasius niger elriasztja a katicákat (Bucher és mtsai., 2026).
- **Lasius umbratus (M6).** Ritka nyár végi esemény normál és valósághű módban. Gyerekmódban szelíd változat: a dolgozók felismerik és kikísérik az idegen királynőt.
- **Tetramorium-határháború (M6).** Csak esemény, nem teljes rivális kolónia: tavasszal kövezetihangya-csapat jelenik meg a kert szélén, és a létszám dönt egy sáv területről. Gyerekmódban nincs. Az ADR-0060 „rivális kolónia nincs” döntése ennyiben enyhül; saját fészekkel és terjeszkedéssel rendelkező szomszéd továbbra sem készül.

**7. Kert-mesélő az MS-23 eseménykeretében.** A rossz események (pók, felhőszakadás, penész, később katica) esélye az évszakhoz, a nehézséghez és a kolónia állapotához igazodik: gyenge kolóniára nem jön kettő egyszerre, és közöttük szünet van. Gyerekmódban soha nem jön két rossz esemény egymás után. Ugyanez a keret ad **utólagos magyarázatot** minden nagy veszteség után: két mondat a krónikasorban az okról és a biológiáról, forrással („miért pusztult el a tetűtelep?”).

**8. Vereség és örökség.** Ha valósághű módban elvész a királynő, és a kolónia már repült, a lezáró oldal felkínálja, hogy egy leánykirálynővel új kolónia induljon. Ez az M9 utódlásával együtt készül el; addig a lezáró oldal marad. Az örökség tudást és kinézetet ad át, erőt nem: naplólapokat, bélyegeket, kinézeteket, kertrészeket, később fajokat.

**9. Ismeretterjesztés (M9 lexikon).** Mítoszok és tények lapok, eseményekhez kötve („Van egy szálló hangyák napja?”, „A királynő parancsol?”). A királynő élettartama vitatott rekordként szerepel: sok év, akár két évtized; a 28¾ éves rekord egyetlen fogságban tartott királynőn alapul, és a dátumai ellentmondásosak. Egy „Detektívmunka” lap elmagyarázza, hogyan ellenőrzik a tudósok a rekordokat. A „hét a kertben” bélyeg már a csaknem 19 évet írja; a fajprofil kommentjét a lexikon lépésében igazítjuk.

**10. Akadálymentesség az M5-03-ban, elfogadási feltételként.** A feromonutak mintázattal is különböznek, nem csak színnel. A részecskék és az utóeffektek kikapcsolhatók (mozgáscsökkentés). A szöveg mérete állítható, és a fontos hangoknak vizuális párjuk van.

**11. Fajok az MVP után:** Messor, Camponotus, Formica rufa (napozó hőmag, Pandora formicae gomba) és Myrmica (a nagy hangyaboglárka hernyója).

## Következmények

- Az MVP két lépéssel nő (101 lépés). A nászrepülés (MS-24, MS-25) az évszakok után készül, így a nyári ablakot és az évszakcélokat már valódi naptárra építheti.
- Az M4-06 bevezetője az MS második fele előtt készül el, ezért csak a meglévő rendszereket mutatja be. A később érkező MS-lépések saját naplójegyzettel mutatják be magukat.
- Az évszakok után minden MS-lépésnek figyelnie kell a télre is: télen nincs vadászat, pók vagy építés a felszínen. Ezt a lépések elején rögzítjük.
- Az elfogadási feltételek közé kerül az akadálymentesség (M5-03), a mesélő gyerekmódbeli szabálya (MS-23) és a csillagok kiszámítása lépésméret-független szabályként (MS-25).

## Elvetett lehetőségek

- **Az MVP marad, csak néhány beszúrással:** a tulajdonos a nagyobb átrendezést választotta, mert most december van, és a kerti év íve nélkül a nászrepülésnek nincs évszakos értelme.
- **A nászrepülés-sor előrehozása (MS-24 – MS-26):** elvetve; az évszakok előbb kellenek hozzá.
- **Mesélő stílusú távolléti szöveg, természetfilmes narrátor:** most nem; a mondatok és számok maradnak.
- **Valódi kerti megfigyelési feladatok gyerekeknek** (önbevallásos bélyeggel): nem kerül be.
- **Helyi mérőszámok** (visszatérés, ülésidő, a gyorsítás használata, exporttal): nem kell; a `pnpm balance` szimulációja elég visszajelzés.
- **Formicárium-mód télen:** elvetve; az év-album és a tavaszi terv adja a téli tartalmat.
- **Teljes rivális kolónia:** elvetve, csak a határháború mint esemény (M6).
- **Az örökség kezdő előnnyel vagy az MVP-ben:** elvetve; tudás és kinézet, az M9-ben.
- **A teljes makrofotós csomag az MVP-ben:** csak az évszakos színek és az aranyóra jönnek előre.
- **Az elemzés a repóban** (`docs/research/`): elvetve; ez az ADR foglalja össze a döntéseket és az elvetett ötleteket.
