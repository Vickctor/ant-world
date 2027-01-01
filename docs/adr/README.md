# Döntésnapló (ADR)

Minden nagyobb, nehezen visszafordítható döntés egy rövid, számozott fájlba kerül. Egy elfogadott ADR-t nem írunk át: ha a döntés megváltozik, új ADR készül, és a régi állapota „Felülírva: ADR-XXXX” lesz.

| ADR | Cím | Állapot |
| --- | --- | --- |
| [0001](0001-mvc-es-tiszta-domain.md) | MVC rétegek és tiszta, determinisztikus modell | Elfogadva |
| [0002](0002-ido-modell.md) | Időmodell: biológiai gyorsítás és távollét | Elfogadva (kiegészíti: 0013, 0018) |
| [0003](0003-elo-es-tavolleti-munka.md) | Élő és távolléti munka egyetlen varrattal | Elfogadva |
| [0004](0004-voxel-talaj-az-mvp-tol.md) | Voxeltalaj az MVP-től, NPC-ásással | Elfogadva (a színteret pontosítja: 0011) |
| [0005](0005-szkriptelt-blender-pipeline.md) | Szkriptelt Blender-pipeline | Elfogadva (megvalósítás: 0016) |
| [0006](0006-eszkozlanc.md) | Eszközlánc | Elfogadva (a zustand-részt pontosítja: 0010) |
| [0007](0007-renderer-es-3d-reteg.md) | Renderer és a 3D réteg gazdája | Elfogadva (M0-05 mérés; kiegészíti: 0014) |
| [0008](0008-repo-es-munkamod.md) | Repó, licenc és munkamód | Elfogadva |
| [0009](0009-veletlen-es-allapot-hash.md) | Seedelt véletlen és állapot-hash | Elfogadva |
| [0010](0010-prezenterek-bekotese.md) | A prezenterek bekötése zustand nélkül | Elfogadva |
| [0011](0011-szabadteri-szinter.md) | Szabadtéri színtér: kertfolt és fészekszelet | Elfogadva (a méreteket rögzíti: 0015) |
| [0012](0012-a-jatekos-szerepe-es-a-fejlodes.md) | A játékos a kolónia akarata; fejlődés a tartalékból | Elfogadva (kiegészíti: 0034, 0040; részben felülírja: 0060) |
| [0013](0013-evszakok-es-teles.md) | Évszakok a valós naptár szerint, telelés, dátumfüggő kezdés | Elfogadva (kiegészíti: 0034) |
| [0014](0014-kerti-jelenet-es-fu.md) | Kerti jelenet: példányosított fű, mért keret | Elfogadva (M0-07 mérés) |
| [0015](0015-voxel-halo-es-navigacio.md) | Fészekszelet, hálózás és navigáció: mért keret | Elfogadva (M0-08 mérés) |
| [0016](0016-asset-pipeline-megvalositasa.md) | Az asset-pipeline megvalósítása: futtató, frissesség, futásidejű formátum | Elfogadva (M0-09) |
| [0017](0017-hangyaszinek-es-csonttabla-adatai.md) | Hangyaszínek színtáblából, csonttábla-adatok a manifestben, részenkénti átvétel | Elfogadva (M0-10) |
| [0018](0018-mentes-es-idougras.md) | Mentés és időugrás: formátum, tárolás, egy fül, el nem fogyó játékidő | Elfogadva (M0-11 mérés) |
| [0019](0019-kert-hatter-es-nezetvaltas.md) | A kert tervrajzból, sütött kerti háttér, nézetváltás kameraúttal | Elfogadva (M1-01) |
| [0020](0020-kolonia-es-nevek.md) | A kolónia modellje, a hangyák nevei és a mozgás helye a mentésben | Elfogadva (M1-02) |
| [0021](0021-kijeloles-es-kovetes.md) | Kijelölés a látott hangyán, azonnali követés, adatlap a modell tevékenységéből | Elfogadva (M1-03) |
| [0022](0022-keszletek-es-merok.md) | Készletek, anyagcsere és a cukor- és fehérjejelző | Elfogadva (M1-04) |
| [0023](0023-veletlen-elelem-es-a-kert-ideje.md) | Véletlen élelem tízperces résekben, a kert saját idejében | Elfogadva (M1-05) |
| [0024](0024-gyujtes-es-behordas.md) | Gyűjtés felderítőkkel, férőhelyes munkákkal, a munka a mentésben | Elfogadva (M1-06); a kinti korlátot felülírta: ADR-0046 |
| [0025](0025-leveltetu-telep-es-a-noveny.md) | Levéltetű-telep a pitypang virágszárán, felmászható növény, fejés a begybe | Elfogadva (M1-07) |
| [0026](0026-munkamegosztas-es-jelolesek.md) | Munkamegosztás kvótákkal, gyűjtő- és kerülendő helyek a kertben | Elfogadva (M1-08), kiegészítve 2026-12-15; módosította: ADR-0046, ADR-0062 |
| [0027](0027-idojaras-nedvesseg-es-viz.md) | Időjárás Markov-lánccal, nedvességmezők, víz és páratartalom | Elfogadva (M1-09) |
| [0028](0028-hulladek-es-takaritas.md) | Hulladék a fészekben, takarítás harmadik csúszkával, szemétdomb a kertben | Elfogadva (M1-10) |
| [0029](0029-tomeg-es-reszletesseg.md) | Cellafoglaltság kitéréssel és sorra kerüléssel, részletességi szint a rajzolt méret szerint | Elfogadva (M1-11) |
| [0030](0030-napszak-harmat-es-beallitasok.md) | Napszak a nap valódi járásából, harmat és déli pihenő, beállítások két helyen | Elfogadva (M1-12) |
| [0031](0031-fiokak-es-petezes.md) | Fiókák kohorszokban, petézés sok tényezőből, hőfüggő fejlődés | Elfogadva (M2-01) |
| [0032](0032-dajkalas-es-munkamegosztas.md) | Dajkálás a korgörbék szerint, fiókák két kamrában, áthordás a nedvesség szerint | Elfogadva (M2-02); a dajkák számát módosította: ADR-0046 |
| [0033](0033-tavollet-szaballyal-meretkorlat-es-a-hurok-maradeka.md) | Távollét szabállyal, ahol lehet; méretkorlát; a hurok maradéka a mentésben | Elfogadva (M2-02b) |
| [0034](0034-fejlesztesek-megfigyelesek-es-kerti-ev.md) | Valósághű fejlesztések, megfigyelések, döntési jegyzetek, életrajz és kerti év | Elfogadva (részben felülírja: 0060, 0074) |
| [0035](0035-nehezseg-elhullas-tetemek-es-uj-jatek.md) | Nehézség adatként, elhullás szabályokkal, tetemek, búcsú, életrajz és új játék | Elfogadva (M2-03) |
| [0036](0036-mentesek-napi-masolat-es-helyreallitas.md) | Mentések: napi másolat, csere előtti állapot, helyreállító oldal, export és import, tartós tárhely | Elfogadva (M2-04) |
| [0037](0037-tavollet-visszajatszas-es-atereszto-munka.md) | Távollét: rövid résnél élő visszajátszás, hosszúnál áteresztő munka fajtánként becsült útidővel | Elfogadva (M2-05) |
| [0038](0038-tavollet-osszefoglalo-es-lezaro-oldal.md) | Az „Amíg távol voltál” összefoglaló a mentésben, a kihalt kolóniának lezáró oldal | Elfogadva (M2-06) |
| [0039](0039-donesi-jegyzetek-es-ideiglenes-eltolas.md) | Döntési jegyzetek: három alkalom, ideiglenes eltolás a modellben, a jegyzet a felületé | Elfogadva (M2-06b); az emelést és a mozgósítást módosította: ADR-0046 |
| [0040](0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md) | Krónika, királynő-oldal és öregedés, kedvencek, statisztika, mérőmagyarázat, kamra-adatlap; vadászat és ködös kertrészek az MVP után | Elfogadva (részben felülírja: 0060) |
| [0041](0041-belyegzok-terepnaplo-es-a-feszek-helye.md) | Bélyegzők a modellben, terepnapló a HUD-on, a létszámot a fészek helye korlátozza | Elfogadva (M2-07) |
| [0042](0042-megfigyelesek-a-terepnaploban.md) | Megfigyelések a terepnaplóban: kattintás bármelyik hangyára, napi utánpótlás és csere, forrásolt érdekességek | Elfogadva (M2-07b) |
| [0043](0043-kronika-sorai-es-a-napi-adatsor.md) | A krónika sorai, napi korlátja (5 sor, fontossági sorrend) és a teljes napi adatsor | Elfogadva (M2-07c) |
| [0044](0044-kiralyno-oldal-lathato-oregedes-es-kedvencek.md) | Királynő-oldal, látható öregedés gyerek- és normál módban, öt kedvenc és végleges emlékük | Elfogadva (M2-07d) |
| [0045](0045-statisztika-es-meromagyarazat.md) | Statisztika öt grafikonnal, trendmondattal és becsléssel; a mérők négy szintje a modellben, buborékos magyarázattal | Elfogadva (M2-07e) |
| [0046](0046-a-kolonia-teljes-munkamegosztasa.md) | A kolónia teljes munkamegosztása hat csúszkával, vészhelyzetben a tartalék segít | Elfogadva (M2-07f); módosította: ADR-0062 |
| [0047](0047-alulrol-felnyilo-lapok.md) | A munkamegosztás és a terepnapló alulról felnyíló lap, becsukva csak a fülük látszik | Felülírva: ADR-0105 |
| [0048](0048-a-pihenok-kisebb-etvagya.md) | A pihenő tartalék a rendes adag 40%-át eszi | Elfogadva (M2-07g) |
| [0049](0049-tobblet-es-fejlesztesek.md) | A Többlet és az első három fejlesztés: egyszerre egy, a dolgozók idejéből és a többletből | Elfogadva (M2-08) |
| [0050](0050-kiegyensulyozas-egy-nyari-het.md) | Egy nyári hét kiegyensúlyozása: kezdő fiókák, ritkább alma, a fehérje mint korlát, módonkénti görbék | Elfogadva (M2-09) |
| [0051](0051-uj-leveltetu-telep.md) | Új levéltetű-telep: második pitypang, a negyedik fejlesztés hat tetűt hord át, 24-es séma | Elfogadva (M2-08b), az áthordás: ADR-0052 |
| [0052](0052-latszo-levelteto-hordas.md) | Látható levéltetű-hordás: a fejők egyenként viszik át a tetveket, távollétben útidőből, mentett állapot nélkül | Elfogadva (M2-08c) |
| [0053](0053-asas-a-kijelolt-helyen.md) | Ásás a kijelölt helyen: húzott helyek sorban, hetedik arány (5%), valódi 1 mm-es golyók, kijelölés nélkül pihennek | Elfogadva (M3-01) |
| [0054](0054-foldkupac.md) | Földkupac: a hordott föld emeli a felszínt (mentve, séma 26), a lejtő a nyugalmi szög alatt, kráter a bejárat körül, a friss golyók egyenként látszanak | Elfogadva (M3-01b) |
| [0055](0055-feszekepitesz-es-kamrajeloles.md) | Fészeképítész és kamrajelölés: cél + kattintás, indokolt elutasítás (stabilitás a talaj fesztávából), a kiásott kamra zóna lesz (séma 27) | Elfogadva (M3-02) |
| [0056](0056-kamrak-ferohelye-es-adatlapja.md) | A kamrák férőhelye és adatlapja: zsúfolt fiókakamra lassítja a petézést, a készletkamra valódi korlát, a közelebbi kamra telik előbb | Elfogadva (M3-02c) |
| [0057](0057-tetuistallo-es-napkamra.md) | Tetűistálló és napkamra: az eső lemossa a tetvek egy részét, a burok véd; a bábok a lapos kő alatt gyorsabban fejlődnek | Elfogadva (M3-02b) |
| [0058](0058-kozzetetel-github-pagesen.md) | Közzététel GitHub Pagesen: a `main` zöld CI-ja után magától, visszaállás helyett javított verzióval | Elfogadva |
| [0059](0059-javaslat-uj-kamrara.md) | Hírsor javasol új kamrát, ha a fiókák vagy az élelem helye elfogy; a helyet a játékos választja | Elfogadva (M3-02d) |
| [0060](0060-strategiai-irany-a-kert-mint-ellenfel.md) | Stratégiai irány: a kert az ellenfél, közvetlenebb parancsok, gyorsítható idő, vadászat és pókok, felszíni építés, feltételes nászrepülés mint győzelem | Elfogadva (részben felülírja: 0063, 0074; pontosítja: 0064) |
| [0061](0061-sebesseg-szunet-es-a-kert-oraja.md) | Szünet, 1×, 5×, 20×: a kert saját órája előrefut vagy áll, a játék magától lassít | Elfogadva (MS-01) |
| [0062](0062-munkamegosztas-egesz-hangyakkal.md) | Munkamegosztás egész hangyákkal: a szabad hangyákból osztasz be, a többi munka nem változik, az újak az arányt követik (séma 29) | Elfogadva (MS-01b) |
| [0063](0063-gyulekezo-a-szabad-hangyakbol.md) | Gyülekező a szabad hangyákból, pontos létszámmal, legfeljebb egy kerti óráig; a vadászat előre kerül (séma 30) | Elfogadva (MS-05); az egyórás gyülekezőt felülírja: 0064 |
| [0064](0064-osztagok-a-szabad-hangyakbol.md) | Osztagok: legfeljebb három kijelölhető és irányítható csapat a szabad hangyákból, amíg fel nem oszlatod, vagy el nem végzik a dolgukat (séma 31) | Elfogadva (MS-05b) |
| [0065](0065-elo-zsakmany-a-kertben.md) | Élő zsákmány a kertben: négy rovar időrésekhez kötve, a katicalárva eszi a levéltetveket (séma 32) | Elfogadva (MS-08) |
| [0066](0066-vadaszat-osztagokkal.md) | Vadászat osztagokkal: a létszám dönt, egyszavas becslés, fehérje a jutalom, gyerekmódban senki nem hal meg (séma 33) | Elfogadva (MS-09) |
| [0067](0067-portyazo-pok-es-riado.md) | Portyázó pók naponta egyszer, magányos hangyákra; nagy osztag elűzi; „Mindenki haza” riadó (séma 34) | Elfogadva (MS-11) |
| [0068](0068-rovid-kuldetesek.md) | Rövid küldetések a terepnaplóban: vadászat, osztag, védelem; jutalom elhordandó élelem vagy fejlesztési pont (séma 35) | Elfogadva (MS-22a) |
| [0069](0069-felderites-es-rejtett-elelem.md) | Felderítés és rejtett élelem: a gyűjtők csak a fészek közelében keresnek, a rovar és az élelem látszásig rejtve, visszatérő fátyol (séma 36) | Elfogadva (MS-04) |
| [0070](0070-feromonut.md) | Feromonút: rajzolt út a bejárattól, amit szabad hangyák raknak le; a teherrel járók erősítik, gyorsít és vonz, az eső elmossa (séma 37) | Elfogadva (MS-06) |
| [0071](0071-orseg-es-orhelyek.md) | Őrség és őrhelyek: közös létszám egyenlően elosztva, 8 őr elűzi a pókot, a kevesebb hazaüzen; osztagba hívhatók (séma 38) | Elfogadva (MS-10) |
| [0072](0072-ellenfelek-jelolese-es-eselye.md) | Az ellenfelek nehézsége rágókkal és becenévvel, kattintásra; az osztag esélye rámutatva; támadás a rovar kártyájáról, a harc szakaszai az osztag kártyáján | Elfogadva (MS-09b) |
| [0073](0073-bejarat-lezarasa-es-beazo-eso.md) | A bejárat lezárása (hazahívás, tömés, nyitás, magától eső után egy órával); a nyitott bejáraton befolyó esővíz eláztatja a sekély kamrát, és a fiókák megfulladnak; a pók a nyitott, őrizetlen bejáratnál is vadászik | Elfogadva (MS-07) |
| [0074](0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md) | Hangyaév: az M3 maradéka, az M4 és a hang az MS-07b után; évszakcélok és év-album; a nászrepülés nyárhoz kötve, évente 1–3 csillaggal; kert-mesélő; levéltetű-minőség; katica, Lasius umbratus és határháború az M6-ban | Elfogadva (az elemzés irányai) |
| [0075](0075-fiokamentes-es-onmukodo-zaras.md) | Fiókamentés a legmélyebb biztonságos kamrába (M) az eső végéig plusz egy óráig, csak a fészekben dolgozók hordanak; „Magától záródó bejárat” fejlesztés: előre jelzett esőre és közeli pókra zár, sekély fiókáknál ment is, kapcsolóval | Elfogadva |
| [0076](0076-tavolleti-asas.md) | Távolléti ásás: ugyanaz a front golyónként, a föld a kupac gyűrűjére, az ásók a fronton a visszatéréskor, „Kihordott földgolyó” tett, az összefoglaló a kész kamrát és a földet mondja; a kalibráció külön méri | Elfogadva (M3-03) |
| [0077](0077-indulas-erintetlen-talajbol.md) | Indulás érintetlen talajból: akna és alapítókamra (fiókák és készlet fele-fele), az első fiókakamrát a kolónia magától ássa az esővíz elérése alatt, 10 dolgozó, több ásó a kezdő arányban, `config.nest` (séma 42), kész fészek `&nest=ready` | Elfogadva (M3-04) |
| [0078](0078-naptar-evszakok-es-kerti-ev.md) | Naptár, évszakok és kerti év: `SeasonClock` (10 napos évszak, nyár eleji kezdés, a nap a kerti évszak szerint), léghőmérséklet, évszakos időjárás havazással és évszakos élelem, `config.calendar` és `world.season` (séma 43), debug `&date=` és `&year=real` | Elfogadva (M4-01) |
| [0079](0079-evszakos-latvany-es-hotakaro.md) | Évszakos látvány és hótakaró: modellbeli hóvastagság (havazáskor nő, fagypont felett olvad, kint lassít; séma 44), dér hideg hajnalokon, árnyalat szerinti zöldfordítás, enyhe színszűrő és aranyóra a fényben, hulló hó, hósáv a szeletben | Elfogadva (M4-01b) |
| [0080](0080-talajho-es-teleles.md) | Talajhő és telelés: zárt képletű, mélység szerint csillapodó talajhő, kamrahő, fejlődés és petézés a kamra hőjével, Q10-es fogyasztás és öregedés, fiókapusztulás valósághű módban, 5 °C alatt senki nem megy ki (séma 45); az M4-02b-be: legmelegebb kamra, levéltetűtojások | Elfogadva (M4-02) |
| [0081](0081-teleles-a-legmelegebb-kamraban-es-tetutojasok.md) | Telelés a legmelegebb kamrában és levéltetűtojások: évszakos talajhő, telelőkamra (a telelőnek jelölt vagy a legmelegebb), zsúfoltság rontja a telelést, a dolog nélküli dolgozók oda gyűlnek, hírsor, krónika és kamralap; a tetvek óránként a levegő szerint tojásokká lesznek és tavasszal kikelnek, új növénylap (séma 46) | Elfogadva (M4-02b) |
| [0082](0082-akciok-lap-es-esemenyoszlop.md) | Akciók lap és eseményoszlop: a jobb alsó gombok egy negyedik alsó lapra kerülnek három témacsoportban (veszély, őrség és utak, osztagok), az élő kártyák a jobb felső sarokba egysoros, kinyitható csíkként, a kiválasztott lap alá; kijelöléskor a lap becsukódik, veszélynél pötty a fülön | Felülírva: ADR-0105 |
| [0083](0083-hullamok-elobb-latvany-es-jatekelmeny.md) | Hullámok: előbb a látvány és a játékélmény (M5 élő kert, M6 nászrepülés, M7 nagyobb világ, M8 építkezés, M9 hangya-mód), utána a mélység (M10) és a lezárás (M11); új mérföldkövek és lépésszámok, az MVP utániak M12–M16 | Elfogadva (a sorrendet módosítja: 0124, 0126) |
| [0084](0084-hang-kodbol.md) | Hang kódból: Web Audio szintézis fájlok nélkül; ritka, nyugodt dallamok; a kert hangja az időjárás, a napszak, a nézet és a kamera szerint; veszély- és sikerhang ritkítva; zene és effektek külön csúszkán, némítás a HUD-on; az első kattintásra szól | Elfogadva |
| [0085](0085-finom-visszajelzesek.md) | Finom visszajelzések: csepp fejéskor, villanás kikeléskor, porfelhő a kész kamránál, felragyogó út, csillanás a talált élelemnél, bélyegnyomás a naplóban; új hang nélkül; „Kevesebb mozgás” kapcsoló | Elfogadva |
| [0086](0086-hadikod.md) | Hadiköd a kertben, egyelőre vastag felhő nélkül: ahol 5 kerti perce nem jár hangya, erősebb halvány köd ül; alatta a statikus dolgok látszanak, az élelem, a rovarok, a pók és a levéltetvek nem; a vastag felhő a lassúsága miatt kimaradt | Elfogadva |
| [0087](0087-folyamatos-halk-zene-alapzaj-nelkul.md) | Folyamatos halk zene, alapzaj nélkül: nincs szél és rovarzümmögés, a kert rövid hangjai és az eső (csak esőben) maradnak; a dallamok rövid szünetekkel követik egymást, tartott akkord csak ritkán | Elfogadva |
| [0088](0088-nagy-erdo.md) | A nagy erdő: 2 × 2 m-es vegyes erdő, a régi kert tisztás a közepén, a felületen „erdő”; csempénként, csak a felfedezett részek töltődnek be; az M7-01 – M7-05 az M5-03 előtt | Elfogadva |
| [0089](0089-a-nagy-erdo-a-modellben.md) | A nagy erdő a modellben (M7-02a): rögzített seedű elrendezés, lusta távolságmező, v47 migráció, külön erdei élelemhúzás, véletlen helyen felbukkanó rovarok, a pók a hangyák felé sodródik | Elfogadva |
| [0090](0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md) | Harmat legkésőbb harmadnaponta, fejlesztési fa 25–30 elemmel és szintekkel (pont, feltétel, ritka anyag), 20 × 20 m-es pásztázható erdő három részletességi szinttel és minitérképpel | Elfogadva |
| [0091](0091-kattinthato-erdo-es-lassan-fogyo-tetemek.md) | Az élelemnek és az erdő minden dolgának kártyája van (csak a természetről, „Bővebben” forrással); a tetem rajzolt mérete marad, de tízszer annyi fehérje és forduló, a napi fehérje kb. másfélszeres | Elfogadva |
| [0092](0092-surubb-zapor-harmat-es-tocsak.md) | Nyáron öt napból háromszor zápor, harmat száraz és forró reggeleken is (kisebb), apró tócsák eső után, a következő hajnal harmata az előrejelzésben | Elfogadva |
| [0093](0093-erdei-termesek-a-termo-noveny-alatt.md) | Kilenc erdei termés (bogyók, vadalma és vadkörte, makk, mogyoró) a termő növény alatt, fajonkénti évszakkal, rothadással; napos termő növények a tisztáson; az almaszelet és a keksz eltűnik | Elfogadva |
| [0094](0094-fejlesztesi-fa.md) | Fejlesztési fa: 27 fejlesztés öt ágban, 1–3 szinttel; a pont az ár (1 / 2 / 4), többlet és munka 1× / 2× / 4×; a 3. szint az M5-05-ig zárva; 48-as séma | Elfogadva |
| [0095](0095-20-meteres-erdo-merese.md) | A 20 × 20 m-es erdő mérése: a méret marad, 50 cm-es régiók, 10 cm-es durva rács, 5 mm-es rács csak a most látott régiókban, tömör mentés | Elfogadva |
| [0096](0096-a-20-meteres-erdo-a-jatekban.md) | A 20 m-es erdő a játékban, három lépésben: előbb látható (c1), aztán kijutás régiókkal és tömör mentéssel (c2), végül szintek és átnevezés (c3) | Elfogadva |
| [0097](0097-kijutas-a-nagy-erdobe.md) | Kijutás a nagy erdőbe: 10 cm-es rács régióként, kijáratok a 2 m-es erdő szélén, felderítők a létszám szerinti hatótávval, bejárt régiók hexában (49-es séma); a c2 kettévágva | Elfogadva |
| [0098](0098-elelem-es-felfedezes-a-bejart-erdoben.md) | Élelem a bejárt erdő körül 1 m-es sávban, felderítők és hordók a durva rácson, felfedezés és távoli élelem távollétben; a c2b kettévágva | Elfogadva |
| [0099](0099-rovarok-a-nagy-erdoben.md) | Rovarok és vadászat a nagy erdőben: második rovar a sávban, közös rovartalaj-absztrakció, pontos cél a durva rácson (`NavGraph.open`); a c2c kettévágva | Elfogadva |
| [0100](0100-egyseges-elelem-mertekegyseg.md) | Egységes élelem-mértékegység: mg és a fenti készletsáv %-a egymás mellett mindenhol, a küldetés falatjai menet közben, séma 50 | Elfogadva |
| [0101](0101-finom-racs-a-nagy-erdoben.md) | Finom rács a nagy erdőben: 24 kölcsönzött 5 mm-es régió a hangyák céljainál, ugrás nélküli átjárók és kijárat, séma 51 | Elfogadva |
| [0102](0102-tetueves-es-epitmenyek-lap.md) | Kapcsolható tetűevés fehérjéért, cukor- és fehérjejelölés a kártyákon, Építmények lap, séma 52 | Elfogadva |
| [0103](0103-reszletessegi-szintek-a-nagy-erdoben.md) | Három részletességi szint a nagy erdőben (felfedezetlen, régen és most látott), és „erdő” a „kert” helyén | Elfogadva |
| [0104](0104-pasztazas-es-minimap.md) | Pásztázás a 20 m-es erdő fölött (egér, WASD, nyilak), összecsukható minitérkép bal alul, kattintásra odasikló kamera | Elfogadva; a minitérkép helye: ADR-0105 |
| [0105](0105-felso-sav-es-kolonia-konzol.md) | Felső sáv és kolónia-konzol: fent a kolónia, a lapok, az időjárás és az idő; alul térkép, készletek, munka, kijelölés panel és 3×3-as parancsrács, a hangyabolyon az osztagok; Alegreya helyben, eltolt kameraközép | Elfogadva |
| [0106](0106-ritka-anyagok-es-kincskamra.md) | Ritka anyagok (gyanta, fenyőtű, ibolyamag) fajta helyeken, véletlen helyen; csak osztag hozza; kincskamra fejlesztéssel; a gyanta tisztábban tartja a fészket; két lépés (M5-05a, M5-05b) | Elfogadva |
| [0107](0107-ritka-zsakmany-es-harmadik-szint.md) | Három ritka zsákmányfaj néha egy rés rovara helyett; csillogó kitin a kincskamrába; a 3. fejlesztési szint ritka anyagba kerül (M5-05b) | Elfogadva |
| [0108](0108-erdei-modellek.md) | Az erdő nagy fáinak, rönkjeinek és avarjának modelljei a talajra sütve, távolság szerinti részletességgel; mozgó lombárnyék (M7-03a) | Elfogadva |
| [0109](0109-bokrok-es-kis-fak.md) | Kilenc bokor- és csemetefaj saját modellel, évszak szerinti terméssel; a 20 m-es erdőben is mind a kilenc faj (M7-03b) | Elfogadva |
| [0110](0110-katonak-es-petezesi-utem.md) | A játékos irányt ad: háromfokozatú petézési ütem és katonanevelés; a katona nagyra nevelt dolgozó, a számát a kolónia dönti el (M8-01a, M8-01b) | Elfogadva |
| [0111](0111-unreal-nezet-a-meglevo-mag-folott.md) | Fotorealisztikus Unreal-nézet és -felület a meglévő TypeScript-mag fölött, V8-ban, saját szálon; látványszelet mint kapu; a webes változat referencia marad | Elvetve |
| [0112](0112-realisztikus-latvany-a-pwa-ban-mintajelenettel.md) | Realisztikus látvány three.js-szel az egész játékban: szkennelt CC0 felületek, filmes képfeldolgozás; lépések a REALISM.md-ben | Elfogadva |
| [0113](0113-fenykepezett-feny-es-valodi-kepmeres.md) | Fényképezett környezeti fény a napszakhoz igazítva, Neutral tónus mindenhol, olvashatósági teszt a kirajzolt képen, mérés a valódi játékon | Elfogadva |
| [0114](0114-szkennelt-talaj-az-asset-uton.md) | Szkennelt talaj az asset-úton, a játék színeivel | Elfogadva |
| [0115](0115-hangya-alakja-kodbol.md) | A hangya alakja kódból, a Blenderben készült csontvázon | Elfogadva |
| [0116](0116-kozos-novenyanyag-levelatlasszal.md) | Közös növény- és tárgyanyag, levél- és kéregképpel | Elfogadva |
| [0117](0117-evszakos-erdo-es-kodbe-veszo-hatter.md) | Évszakos lomb, szél és ködbe vesző erdő | Elfogadva |
| [0118](0118-rovarhejak-es-viz.md) | Rovaronként saját kitin, átlátszó víz és eső | Elfogadva |
| [0119](0119-perfgovernor-es-a-minta-torlese.md) | Lassú gépen magától egyszerűsödő kép, és a minta törlése | Elfogadva |
| [0120](0120-akadasmentes-inditas-es-takarekos-rajzolas.md) | Akadásmentes indítás és takarékos rajzolás | Elfogadva |
| [0121](0121-kolonia-szabalyok-okok-nyomok-es-orokolt-jelleg.md) | Kolóniaszabályok („ha ez történik, akkor…”) és látható okok az MVP előtt; nyomok az erdőben és örökölt jelleg az MVP után | Elfogadva |
| [0122](0122-erdoreszek-es-elet.md) | Finom erdőrészek (járás, élelem, rovarok, növényzet) és dísz-állatok; mentés nélkül | Elfogadva |
| [0123](0123-jatekosabb-kolonia.md) | Játékosabb kolónia (MJ, az M11 előtt): kimerülő területek, hanyatlás magára hagyva, növekedési szintek, döntések belépéskor | Elfogadva |
| [0124](0124-hangya-mod-elorehozva.md) | Hangya-mód előrehozva az M5-03 elé: belső nézet, WASD, felszín és fészek, élelem, szagnyom, harc | Elfogadva |
| [0125](0125-elethubb-palya.md) | Élethűbb pálya az M9-02 előtt: csomós fű ösvényekkel, valódi domborzat, gyökerek, kövek, kis vizek | Elfogadva |
| [0126](0126-naszrepules-a-vegen.md) | A nászrepülés (M6) a végére, az M11 elé; az M7 után az M10 és az MJ jön, majd az M8 | Elfogadva |
| [0127](0127-kert-meselo-es-felhoszakadas.md) | Kert-mesélő: 2–3 naponta nagy esemény; felhőszakadás előjellel, döntési kártyával, távollétben enyhébben; az M5-03 kettébontva | Elfogadva |
| [0128](0128-hangyak-fejlesztesi-faja.md) | A hangyák saját fejlesztési fája: 35 új fejlesztés hat ágban, a régiek új nevei; nincs új mentési séma | Elfogadva |
| [0129](0129-lakoma-es-veszteseg-magyarazatok.md) | Évszakos lakoma, amire a pók is jön, döntési kártyával; a nagy veszteségek magyarázata a krónikasor alatt, forrással | Elfogadva |
| [0130](0130-haloszovo-pok.md) | Hálószövő pók: ragadós háló a tetvekhez vezető úton, kerülőjellel, feromonúttal vagy osztaggal | Javaslat |
| [0131](0131-kulonleges-erdoreszek.md) | Különleges erdőrészek: rönk, napos lejtő, mohás mélyedés, saját élelemmel és veszéllyel | Javaslat |
| [0132](0132-tetutojasok-a-feszekben.md) | Tetűtojások a fészekben: ősszel be, tavasszal ki, a behordottakból több él | Javaslat |
| [0133](0133-teli-tennivalok.md) | Téli tennivalók: jelölt telelőkamra, téli lezárás, adagolás, megőrzött készlet | Javaslat |
| [0134](0134-teli-esemenyek-penesz-karanten.md) | Téli események (olvadás, fagy, olvadékvíz), penész és karantén | Javaslat |
| [0135](0135-csapatvezetok.md) | Csapatvezetők: kedvenc hangya az osztag élén, tapasztalattal | Javaslat |
| [0136](0136-levelteto-telepek.md) | Levéltetű-telepek: harmadik növény, fajok, telepenkénti fejés vagy evés | Javaslat |
| [0137](0137-nagy-kuldetesek.md) | Nagy küldetések: célsor bélyegekből és fejlesztésekből | Javaslat |
| [0138](0138-a-kiralyno-elvesztese.md) | A királynő elvesztése és az utód | Javaslat |
| [0139](0139-kezdes-a-datum-szerint.md) | Kezdés a dátum szerint | Javaslat |
| [0140](0140-a-hangyaev.md) | A hangyaév: évszakcélok, évszakzáró kártya, évkönyv | Javaslat |
| [0141](0141-a-koloniaszabalyok.md) | A kolóniaszabályok: feltételek, tettek, sorrend, türelmi idő | Javaslat |
| [0142](0142-lathato-okok.md) | Látható okok: egy mondat a hangyakártyán és a munkamegosztásnál | Javaslat |
| [0143](0143-szukosseg-es-tet.md) | Szűkösség és tét: kimerülő gyűjtőterületek, hatodos veszteséghatár, ötnapos plafon | Javaslat |
| [0144](0144-novekedesi-szintek.md) | Növekedési szintek: igény és fejlesztési pont a továbblépéshez | Javaslat |
| [0145](0145-dontesek-belepeskor.md) | Döntések belépéskor: valódi helyzetek, áras válaszokkal | Javaslat |
| [0146](0146-fedett-ut-a-kupac-foldjebol.md) | Fedett út a kupac földjéből, közös földmunkával | Javaslat |
| [0147](0147-vedosanc-es-eloretolt-raktar.md) | Védősánc és előretolt raktár | Javaslat |
| [0148](0148-masodik-bejarat.md) | Második bejárat | Javaslat |
| [0149](0149-ezer-hangya.md) | Ezer hangya | Elfogadva |
| [0150](0150-gyenge-gepek.md) | Gyenge gépek: mért minőség, képpontkeret, töltőképernyő | Elfogadva |
| [0151](0151-olcsobb-alacsony-szint.md) | Olcsóbb alacsony szint: egyszerűbb anyagok, csempék, a konzol mögötti rész kihagyása | Elfogadva |
| [0152](0152-gyorsabb-indulas.md) | Gyorsabb indulás: lejtések a magasságrácsból, korábban induló letöltés | Elfogadva |
| [0153](0153-megtartott-fajlok.md) | Megtartott fájlok: service worker a gyorsabb és hálózat nélküli induláshoz | Elfogadva |
| [0154](0154-egyszeru-szint-es-kevesebb-kepkocka.md) | „Egyszerű” szint és kevesebb képkocka | Elfogadva |
| [0155](0155-kisebb-modellfajlok.md) | Kisebb modellfájlok | Elfogadva |
| [0156](0156-visszajelzes-es-fustteszt.md) | Visszajelzés gomb és füstteszt videokártyás gépen | Elfogadva |
| [0157](0157-tobb-rovar-a-feszek-korul.md) | Több rovar a fészek körül | Elfogadva |
| [0158](0158-rovarok-jelolese.md) | A rovarok messziről látható jelölése | Elfogadva |
| [0163](0163-eves-kozelrol.md) | A hangyák ahhoz érnek hozzá, amit esznek | Elfogadva |
| [0159](0159-vadaszok-a-kinti-munkabol.md) | Vadászathoz a kinti dolgozók is átjönnek | Elfogadva |
| [0160](0160-tablet.md) | Tablet, fektetve: kétujjas kamera, közös panel, súgó hosszú nyomásra | Elfogadva |
| [0161](0161-kamra-a-nedves-homokban.md) | Kamra a nedves homokban, tele kamrának látszó készlet | Elfogadva |
| [0162](0162-novenyi-elelem-jelolese.md) | A gyümölcs, a termés és a mag messziről látható jelölése | Elfogadva |
| [0165](0165-a-kiralyno-panelje.md) | A királynő panelje, és a királynő jár a kamrák között | Elfogadva |
| [0166](0166-kezdokepernyo-es-profil.md) | Kezdőképernyő és profil | Elfogadva |
| [0167](0167-eleven-erdo.md) | Eleven erdő (MV): kismadár, hangyaleső, katica, béka, gyík, dísz-állatok és tápláléklánc a nászrepülés előtt; a nászrepülés az M11-04 után | Elfogadva |
| [0168](0168-a-feszek-attekintoje.md) | A fészek áttekintője | Elfogadva |
| [0169](0169-belepes-es-felhomentes.md) | Belépés és titkosított felhőmentés | Elfogadva |
| [0170](0170-kismadar-a-tisztason.md) | A kismadár kódból készül; seedelt látogatások mentés nélkül, jel a kép szélén, kinyíló növények | Elfogadva |
| [0171](0171-az-ehes-madar.md) | Az éhes madár a hangyákra vadászik: előjel, csípés közbeni célzás, távolléti pár, 77-es séma | Elfogadva |
| [0172](0172-cukorboseg.md) | A fölös cukor több petét és gyorsabb fejlesztést ad; a tele cukorkamra jó hír | Elfogadva |
| [0173](0173-filmes-kinezet.md) | Filmes kinézet a `?look=film` kapcsolóval, közel azonos terhelésen | Elfogadva |
| [0174](0174-apro-elet-az-erdoben.md) | Apró élet és mozgó környezet csak a nézetben: tíz új állat, hulló és sodródó dolgok, felhőárnyék | Elfogadva |
| [0175](0175-hangyaleso-es-katica.md) | Hangyaleső és katica: a lesben állók közös alapja, vetített homoktölcsér, 78-as séma | Elfogadva |
| [0176](0176-nagy-allatok.md) | Nagy állatok: varangy, gyík, sün és mókus; kódból rajzolt csontvázas testek, közös jelölés, 79-es séma | Elfogadva |
| [0177](0177-taplaleklanc-es-meglesett-jelenetek.md) | Tápláléklánc és meglesett jelenetek: négy közös jelenet a nézetben, „Meglesve” naplólap, 80-as séma | Elfogadva |
| [0178](0178-vergodo-zsakmany.md) | Vergődő zsákmány, rángatott falat: `fight` és `struggle` klip, a könnyű élelem enged a rántásnak, csak nézet | Elfogadva |
| [0179](0179-egyertelmu-panelek.md) | Egy szám egy jelentéssel: készlet mg-ban, valóban elkezdhető fejlesztés, megálló küldetésidő, jelölt farkaspók | Elfogadva |
| [0180](0180-felderites-az-egesz-erdoben.md) | Osztag, őrhely és gyűjtőjelölés az egész 20 m-es erdőben; a bejárt terület részletes marad | Elfogadva |
| [0181](0181-a-kamrak-beallitasa.md) | Készletkamránként vegyes, csak cukor vagy csak fehérje; a fölösleget átviszik a többi kamrába | Elfogadva |
| [0182](0182-pihenokamra-es-atalakitas.md) | Pihenőkamra sok hangyának; egy kamra új célt kaphat, előbb kiürítik | Elfogadva |
| [0183](0183-kiralynokamra-es-hulladekkamra.md) | A királynő a saját kamrájában marad, a hulladék külön kamrába kerül | Elfogadva |
| [0184](0184-vezetett-bevezeto.md) | Vezetett bevezető naplójegyzetekkel | Javaslat |
| [0185](0185-telepites-es-frissites.md) | Telepíthető játék, és értesítés az új változatról | Javaslat |
| [0186](0186-olvashatosag-es-akadalymentesseg.md) | Olvashatóság és akadálymentesség: minták, betűméret, feliratok | Javaslat |
| [0187](0187-teljesitmenykapu.md) | Teljesítménykapu: a fokozatok maradnak, három böngésző | Javaslat |
| [0188](0188-naszrepules.md) | A nászrepülés: feltételek, nevelés, a nap és a csillagok | Javaslat |
| [0189](0189-kiegyensulyozas-egy-teljes-jatek.md) | Kiegyensúlyozás: egy teljes játék a nászrepülésig | Javaslat |

## Sablon

Új ADR-hez másold le a [0000-sablon.md](0000-sablon.md) fájlt a következő sorszámmal.
