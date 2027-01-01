# Hangyavilág – játékterv

2026-12-17 · Viktor · 5. változat (Hangyaév, ADR-0074), a szabadtéri irány, az ADR-0034, az ADR-0040 és a stratégiai irány (ADR-0060) döntéseire építve

## Összefoglaló

A Hangyavilág asztali böngészőre és fektetett tabletre ([ADR-0160](adr/0160-tablet.md)) szánt, telepíthető PWA játék. Egy aranyos, low-poly 3D hangyakolónia él benne egy kertfoltban, a gyep szélén. A játékos nem gondozza kívülről: ő a kolónia akarata. Ő dönti el, mire fordítsák az erejüket a hangyák, hova küldjenek csapatot, mit építsenek, mire vadásszanak, hogyan védekezzenek a póktól, és mikor induljon a nászrepülés. A kert az ellenfél: a játéknak tétje, győzelme és veresége van ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md)).

- **A világ magától él:** a felszínen véletlenszerűen jelenik meg az élelem, esik az eső, jön a szárazság, és az évszakok a valós naptárt követik.
- **A fészek is látszik:** a föld alatti fészek egy függőleges metszetben nézhető meg.
- **Hangya-mód:** egy hangyát magad is irányíthatsz, a szeméből nézve vagy hátulról.

A játék magyar nyelvű, és erős ismeretterjesztő réteget kap. Hobbi- és tanulóprojekt: a kódot és a Blender-szkripteket Claude írja, a modelleket te finomíthatod.

Kapcsolódó dokumentumok:

- [ARCHITECTURE.md](ARCHITECTURE.md): kódszerkezet, rétegek, interfészek, szimuláció, teljesítménykeret
- [ASSETS.md](ASSETS.md): Blender-pipeline, modellek, animációk, renderelés
- [MILESTONES.md](MILESTONES.md): az ütemterv az MVP-ig, és hogy hol tartunk
- [ONLINE.md](ONLINE.md): az online szomszédok terve, az MVP utánra
- [adr/](adr/): döntésnapló; a szabadtéri irány: [ADR-0011](adr/0011-szabadteri-szinter.md), [ADR-0012](adr/0012-a-jatekos-szerepe-es-a-fejlodes.md), [ADR-0013](adr/0013-evszakok-es-teles.md); fejlesztések, megfigyelések, döntési jegyzetek és kerti év: [ADR-0034](adr/0034-fejlesztesek-megfigyelesek-es-kerti-ev.md); krónika, királynő-oldal, statisztika, vadászat és kertrészek: [ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md); a stratégiai irány: [ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md); a Hangyaév, a nyári nászrepülés és egy külső játéktervezési elemzés irányai: [ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)

### Döntések

| Kérdés | Döntés |
| --- | --- |
| Műfaj | Stratégiai kolóniaépítő: a kert az ellenfél (ragadozók és a természet), célokkal, győzelemmel és vereséggel ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md)); rivális kolónia az MVP-ben nincs, utána ismerősök kolóniái lehetnek szomszédok ([ADR-0123](adr/0123-online-szomszedok.md)) |
| Közönség | Gyerekek, casual játékosok, hangyák iránt érdeklődők; 3–6 évestől felfelé, nem gyerekes, de érthető szövegekkel |
| MVP | Élő kert és fészek, kolónia-életciklus, irányítás, gyorsítható idő, felderítés, csapatparancsok, vadászat, pókok, felszíni építés, kertrészek, fejlesztési ágak, küldetések, nászrepülés, hangya-mód, időjárás, évszakok és telelés, Hangyaév (évszakcélok, év-album), mentés, hangok és apró visszajelzések. A többi ragadozó, a hangya-mód további feladatai és a játékos-ásás az MVP után |
| Színtér | Az M7-02-tól 2 × 2 m-es vegyes erdő, a közepén a régi kertfolt tisztásként ([ADR-0088](adr/0088-nagy-erdo.md)), benne megnyitható erdőrészek; felszíni fő nézet és váltható függőleges fészekszelet |
| A játékos szerepe | A kolónia akarata, közvetlen parancsokkal: munkamegosztás, osztagok, feromonút, riadók, őrhelyek, kamra- és építményjelölés, lárvaetetés, fejlesztések. Kívülről nem avatkozik be |
| Világ | Az élelem, a zsákmány, az időjárás, a ragadozók és a nagy események maguktól, véletlenszerűen jönnek; az élelem és a veszély csak felderítve látszik; állandó forrás a levéltetű-telepek |
| Fejlődés | 15–20 valósághű fejlesztés négy ágban (gazdaság, védelem, vadászat, fészek): mindegyik egy valódi hangyaviselkedés vagy építmény, amit a hangyák a Többletből, idővel valósítanak meg; egy ágban haladva a többi drágul. Küldetések vezetnek végig |
| Cél és tét | Győzelem a nászrepülés, nyáron, feltételekhez kötve (létszám és érett királynő, tartós készletbőség, fejlesztések és nevelőkamra, megfelelő időjárás); minden nyáron újra, 1–3 csillaggal. Az év íve: évszakcélok, évszakzáró kártya, télen év-album; repülés nélkül „nehéz év”, büntetés nélkül ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)). Vereség a királynő elvesztése |
| Időkezelés | Ülés közben szünet, 1×, 5×, 20×; zárva valós időben telik, távollét-összefoglalóval; távollétben a veszély kisebb |
| Évszakok | Új játéknál választható: „kerti év”, ahol egy évszak kb. 1–2 valós hét (alapértelmezés), vagy a valós naptár; évszakonként saját célok és színek; télen telelés, tennivalókkal, év-albummal és tavaszi tervvel |
| Kezdés | Valós naptárnál a dátum szerint: nyár végén leszálló királynő és gyorsított alapítás; ősszel és télen kis telelő kolónia; tavasszal ugyanez ébredéskor. Kerti évben nyáron |
| Tempó | Normál módban petétől dolgozóig 2–3 valós nap (a meleg évszakban) |
| Talaj | Voxelrács a fészekszeletben; a járatokat és kamrákat az NPC hangyák ássák, a kiásott föld kupacként a felszínre kerül |
| Hangyák | Egyedi, kattintható egyedek névvel, korral, kaszttal, feladattal; legfeljebb 1000 élő hangya ([ADR-0149](adr/0149-ezer-hangya.md)) |
| Napszak | A fények a kert óráját követik, ami 1×-en a gépével együtt halad, gyorsításkor előreszalad ([ADR-0061](adr/0061-sebesseg-szunet-es-a-kert-oraja.md)); beállítás dönti el, hogy a hangyák viselkedése is kövesse-e |
| Nehézség | Gyerekmód (békés: nincs halál, a veszély senkit nem öl meg), normál (valódi veszteségek; az elveszett királynő pótolható), valósághű (a királynő elvesztése végleges) |
| Jutalom | Naplóbélyegzők mérföldkövekért (ezek nyitják a nagyobb fejlesztéseket), és megfigyelések a terepnaplóban, érdekességgel |
| Történet | Krónika ikonos idővonallal, a királynő saját oldala, öt kedvenc hangya, néhány rajzolt grafikon előrejelzéssel |
| Nevek | A királynőt és a kolóniát a játékos nevezi el; a dolgozók átírható magyar nevet kapnak |
| Grafika | Valós idejű 3D, realisztikus, makrófotó-szerű látvány ([ADR-0112](adr/0112-realisztikus-latvany-a-pwa-ban-mintajelenettel.md)); az átállásig a mostani low-poly él, a terv: [REALISM.md](REALISM.md) |
| Modellek | Claude Blender-Python szkriptekkel generálja; te finomíthatsz kézzel |
| Kamera | Felszínen: mozgatás, nagyítás, korlátozott forgatás; a szeletben: szemből, mozgatás, nagyítás, kb. ±30° billentés |
| Felület | Természetbúvár-napló stílus: papír, tinta, bélyegzők, kézzel rajzolt ikonok |
| Zene | Ritka, nyugodt dallamok és halk hangeffektek, a játék maga kelti őket, hangfájl nélkül ([ADR-0084](adr/0084-hang-kodbol.md)) |
| Platform | Asztali böngésző (Chrome/Edge elsődleges), billentyűzet + egér; játékvezérlő később |
| Célgép | Átlagos vagy kicsit erősebb játékos PC, 60 fps közepes minőségen; integrált grafikás laptopon alacsony minőségen. A keret számai a [REALISM.md](REALISM.md)-ben vannak |
| Mentés | Helyben (IndexedDB), napi másolat az utolsó öt napról, csere előtti állapot, export/import fájlba ([ADR-0036](adr/0036-mentesek-napi-masolat-es-helyreallitas.md)); felhő később |
| Futtatás | Az MVP helyben fut; később a viklab.hu alatt. Az online szomszédokhoz az MVP után kis szerver jön, nélküle is teljes a játék ([ADR-0123](adr/0123-online-szomszedok.md)) |
| Kód | Publikus GitHub repó, minden jog fenntartva; lépésenként PR |
| Nyelv | Magyar felület és dokumentáció; angol kód, komment és commit |

## A fő játékkör

Belépsz, és egy „Amíg távol voltál…” naplóoldal összefoglalja a történteket: esett-e az eső, mit találtak a gyűjtők, hány új dolgozó kelt ki. Ránézel az öt állapotjelzőre (ha valamelyik szintet váltott, rákattintva elolvasod, miért), és eldöntöd, mire van most szüksége a kolóniának:

- több gyűjtő, mert a felszínen egy almaszelet fekszik;
- több dajka, mert sok a lárva;
- ásók, mert szűk a fiókakamra.

A felszínen megjelölöd, honnan gyűjtsenek és mit kerüljenek. A fészekszeletben kijelölöd az új kamrákat. Ha összegyűlt a tartalék, fejlesztést indítasz, és a hangyák megvalósítják. Ha alkalom adódik (almaszelet esett, eső közeledik), a napló megkérdezi, mit tegyen a kolónia. A terepnapló három megfigyelési feladatot ad: megkeresel egy hangyát, amelyik épp bábot cipel vagy levéltetvet fej, és megtudsz róla valami érdekeset. Közben nézed, ahogy a hangyák ellepik az ételt, darabonként hordják be, gondozzák a levéltetveket, ássák a járatokat, és behúzódnak az eső elől. Rákattinthatsz bármelyik hangyára, hogy megtudd, ki ő és mit csinál.

Az [ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md) óta ehhez jön a stratégiai réteg. Felgyorsítod az időt, amíg nincs tennivaló, és megállítod, ha dönteni kell. Felderítőket küldesz, hogy lásd, mi van a kertben; csapatot gyűjtesz egy élő hernyóra vagy egy almaszeletre; feromonutat rajzolsz, fedett utat és raktárat építtetsz a kiásott földből; őrhelyet jelölsz a levéltetvekhez. Ritkán, de nagy téttel jön a baj: pók portyázik a kertben, felhőszakadás önti el a bejáratot, és ilyenkor riadót fújsz. A küldetések lépésenként a nászrepülésig vezetnek.

Az év négy fejezet ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)): tavasszal ébred a kolónia, és szárnyasokat nevel; nyáron jön a bőség és a nászrepülés; ősszel felkészülsz a télre; télen a fészek klímájára, a tartalék adagolására és a téli meglepetésekre figyelsz, és lapozod az év albumát. Minden évszaknak saját céljai vannak.

## A kert

- **Kertfolt:** most kb. 50 × 50 cm; az M7-02-tól ez a tisztás egy 2 × 2 m-es vegyes erdő közepén ([ADR-0088](adr/0088-nagy-erdo.md)): nagy fatörzsek gyökérzettel, kis fák és csemeték, bokrok, rönkök, moha, páfrány, gombák, virágok, avar a fák tövében és fű mindenhol; a felületen „erdő”. A tisztás a fészekbejárat körül: fűcsomók, kövek, lehullott levelek, csupasz földfoltok, egy-két kerti növény. A bejárat körül kráterszerű földkupac nő, ahogy a kolónia ás.
- **Felszíni nézet:** a kamera a kertfolt fölött mozgatható, nagyítható és korlátozottan forgatható. Közelről minden hangya külön látszik. A kertfolt szélét háttérnövényzet és elmosott kerti háttér zárja le, így nem lehet „elveszni”.
- **Fészekszelet:** egy vékony, függőleges talajszelet a bejárat alatt, szemből nézve, mint egy üveg nélküli hangyafarm. Itt látszanak a kamrák, a fiókák, a királynő, a készletek és az ásás. Gombbal vagy a bejáratra nagyítva lehet átváltani; az átmenet kameramozgás.
- **Szemétdomb:** a fekete kertihangya a hulladékot a fészken kívülre hordja; a szemétdomb a felszínen, a bejárat közelében van.

## A kolónia irányítása

A hangyák önállóak: maguk választanak munkát a kor szerinti munkamegosztás és a kolónia igényei szerint. Te a súlypontokat állítod.

| Eszköz | Mire jó | Mikortól |
| --- | --- | --- |
| Munkamegosztás | Egész hangyákat osztasz be a szabadok közül: gyűjtés, levéltetű-gondozás, takarítás, ásás, felderítés, dajkálás, őrség; a szabadok pihennek, és sürgős helyzetben segítenek (MS-01b, [ADR-0062](adr/0062-munkamegosztas-egesz-hangyakkal.md)). | MVP |
| Felszíni jelölés | „Innen gyűjtsetek” (kiemelt cél) és „ezt kerüljétek” (oda nem kerül munka, és kikerülik) | MVP |
| Kamrajelölés | A szeletben: fiókakamra, készletkamra, telelőkamra helye, az Építmények lapról ([ADR-0102](adr/0102-tetueves-es-epitmenyek-lap.md)) | MVP (az ásással, M3) |
| Bejárat lezárása | A dolgozók földdel eltömik a bejáratot (télen, nagy esőben) | MVP |
| Adagolás | Mennyit fogyasszon a kolónia a tartalékból (főleg télen) | MVP |
| Döntési jegyzet | A napló egy alkalomnál (eső közeleg, sok lárva és kevés fehérje, sok hulladék) két-három lehetőséget kínál; a választás ideiglenesen eltolja a munkamegosztást, kiküldi a pihenőket vagy bent tartja a hangyákat; válasz nélkül lejár | MVP (M2-06b) |
| Kolóniaszabályok | „Ha ez történik, akkor…”: például kevés fehérjénél 5 hangyával több gyűjt, póknál mindenki haza; távollétben is érvényes. A hangyakártya és a munkamegosztás megmondja, mit miért tesz a kolónia ([ADR-0121](adr/0121-kolonia-szabalyok-okok-nyomok-es-orokolt-jelleg.md)) | MVP (M10-11, M10-12) |
| Játékosabb kolónia | A gyűjtőterületek kimerülnek, a magára hagyott kolónia pár nap után fogyni kezd, a növekedés szintekhez kötött, belépéskor 2–3 döntés vár ([ADR-0123](adr/0123-jatekosabb-kolonia.md)) | MVP (MJ) |
| Fejlesztések | A Többletből indított, valósághű fejlesztések, amiket a hangyák idővel megvalósítanak ([ADR-0049](adr/0049-tobblet-es-fejlesztesek.md)). Az M5-04 óta fa: 27 fejlesztés öt ágban (dolgozók, fiókák, levéltetvek, fészek, felszín), 1–3 szinttel; az ár fejlesztési pont (1 / 2 / 4) és szintenként kétszeres többlet és munka ([ADR-0094](adr/0094-fejlesztesi-fa.md)) | MVP Az M5-04b óta a hangyáknak saját fájuk is van: 35 fejlesztés hat ágban ([ADR-0128](adr/0128-hangyak-fejlesztesi-faja.md)) |

A stratégiai parancsok ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md), MS mérföldkő):

| Eszköz | Mire jó |
| --- | --- |
| Sebesség | Szünet, 1×, 5×, 20×; szünetben is adhatsz parancsot, nagy eseménynél a játék 1×-re lassít |
| Felderítés | Az élelem csak akkor látszik, ha egy kereső hangya meglátta: a fészek 10 cm-es körében a munka nélküli gyűjtők is keresnek, azon túl csak a felderítők. Az élő rovart bármelyik kint járó hangya észreveszi. Hadiköd (M5-02b, [ADR-0086](adr/0086-hadikod.md)): ahol 5 kerti perce nem jár hangya, halvány köd ül, alatta a terep, a fű, a kövek és a növények látszanak, az élelem és a rovarok nem (a pók igen); vastag felhő egyelőre nincs (MS-04, [ADR-0069](adr/0069-felderites-es-rejtett-elelem.md)) |
| Osztagok | Egy helyre kattintasz az osztag eszközével, vagy egy élelem kártyáján a „Csapatot küldök érte” gombra ([ADR-0091](adr/0091-kattinthato-erdo-es-lassan-fogyo-tetemek.md)), és megadod, hány szabad hangya menjen; hogy melyik, azt a kolónia választja ki. Rovarra küldve a kinti dolgozók legfeljebb fele is átjöhet, és utána visszamegy (M8-15, [ADR-0159](adr/0159-vadaszok-a-kinti-munkabol.md)). Legfeljebb három osztagod lehet: kijelölöd (tag, zászló vagy kártya), és a következő kattintás a célja. Addig él, amíg fel nem oszlatod, vagy el nem fogy, amiért küldted (MS-05, MS-05b, [ADR-0064](adr/0064-osztagok-a-szabad-hangyakbol.md)). Egy kedvenc hangya az osztag élére állítható |
| Élő zsákmány | Egyszerre 2–3 rovar mászkál a kertben (MS-08, [ADR-0065](adr/0065-elo-zsakmany-a-kertben.md)), és még kb. öt a fészek körül (M8-13, [ADR-0157](adr/0157-tobb-rovar-a-feszek-korul.md)); a katicalárva a levéltetveket eszi. Az ismert rovarok fölött messziről is látható jel áll (M8-14, [ADR-0158](adr/0158-rovarok-jelolese.md)), és a megtalált gyümölcs, termés és mag fölött is (M8-18, [ADR-0162](adr/0162-novenyi-elelem-jelolese.md)). Osztaggal vadászhatsz rájuk (MS-09, [ADR-0066](adr/0066-vadaszat-osztagokkal.md)): a létszám dönt, az esélyt egy szó mutatja, a jutalom fehérje. Kijelölt osztaggal a rovarra mutatva az esély és a tanácsolt létszám látszik, kattintásra pedig 1–4 rágó jelzi, milyen kemény ellenfél (MS-09b, [ADR-0072](adr/0072-ellenfelek-jelolese-es-eselye.md)) |
| Portyázó pók | Naponta egyszer farkaspók jár a kertben, és a magányos hangyákat kapja el (MS-11, [ADR-0067](adr/0067-portyazo-pok-es-riado.md)). Hazahívod a hangyákat, vagy legalább 8 hangyával elűzöd (osztag vagy őrhely) |
| Rövid küldetések | A terepnaplóban mindig három cél vár: egy vadászat, egy osztagfeladat és egy védelem (MS-22a, [ADR-0068](adr/0068-rovid-kuldetesek.md)). Nem járnak le, kerti óránként egyet lecserélhetsz. A jutalom a fészek mellett heverő élelem vagy fejlesztési pont |
| Feromonút | A bejárattól húzott vonal, amit szabad hangyák raknak le; egyszerre három lehet. Az úton járók legfeljebb 25%-kal gyorsabbak, erre kerülnek, és a végénél lévő munkára szívesebben mennek. Az élelmet hazavivők erősítik; nélkülük két óra alatt elhalványul, és az eső elmossa (MS-06, [ADR-0070](adr/0070-feromonut.md)) |
| Fedett út | Tető egy feromonút fölé a kupac földjéből, az ásók építik. Alatta esőben is járnak a gyűjtők és a fejők, a farkaspók nem éri el őket, és az eső nem mossa el (M8-02, [ADR-0146](adr/0146-fedett-ut-a-kupac-foldjebol.md)) |
| Védősánc és raktár | Mindkettő a kupac földjéből épül. A sánc a bejárat pereme: az esővíz kétharmadát kint tartja, és a farkaspók nem leshet mögötte. Előretolt raktárból kettő lehet: a közeli élelmet ide hordják, innen mások viszik haza. Megromolhat benne, és őrhely nélkül kirabolhatják (M8-03, [ADR-0147](adr/0147-vedosanc-es-eloretolt-raktar.md)) |
| Második bejárat | A szeleten kijelölt akna, az elsőtől legalább 7 cm-re. A hangyák azon járnak, amelyiken rövidebb az útjuk. Az eső ezen is befolyik, a lezárás mindkettőt betömi (M8-04, [ADR-0148](adr/0148-masodik-bejarat.md)) |
| Riadók | Mindenki haza (kész, MS-11: amíg le nem fújod, legfeljebb egy kerti óráig). A bejárat lezárása (kész, MS-07, [ADR-0073](adr/0073-bejarat-lezarasa-es-beazo-eso.md)): mindenki hazamegy, aztán földdel betömik; amíg zárva van, senki nem megy ki, a nyitott bejáraton viszont befolyik az eső, és a sekély kamrában megfulladnak a fiókák, a pók pedig a nyitott, őrizetlen bejáratnál is vadászik. Eső után egy órával magától kinyílik. Fiókamentés (kész, MS-07b, [ADR-0075](adr/0075-fiokamentes-es-onmukodo-zaras.md)): a fiókák a legmélyebb biztonságos kamrába kerülnek az eső végéig plusz egy óráig, közben a fészekben dolgozók csak hordanak. A „Önzáró kapu” fejlesztés előre jelzett esőre és közeli pókra magától zár, és ha kell, ment is |
| Őrség | Új munkakör a munkamegosztásban. Az őrök egyenlően oszlanak el legfeljebb három kijelölt őrhely között, őrhely nélkül a bejáratnál állnak, éjjel is. 8 őr elűzi a pókot, a kevesebb hazaüzen; új osztagba ők mennek elsőnek (MS-10, [ADR-0071](adr/0071-orseg-es-orhelyek.md)) |
| Petézés és nevelés | Irányt adsz, nem darabszámot ([ADR-0110](adr/0110-katonak-es-petezesi-utem.md)): a petézés üteme visszafogott, szokásos vagy bőséges; a lárvákból csak dolgozó, néhány vagy sok katona legyen. Hogy hány lesz, a fehérjétől és a dajkáktól függ, és napokba telik. Később ugyanígy indul a szárnyasok nevelése |
| Felszíni építés | Fedett út, előretolt raktár, második bejárat, védősánc, tetűistállók több növényen; az anyag a kiásott föld |

Egy-egy hangyát kijelölhetsz, elnevezhetsz és követhetsz. Egyenként nem parancsolsz nekik; a hangya-módban viszont egy hangyát magad vezethetsz.

## Élelem és források

- **Véletlen élelem:** a felszínen magától jelenik meg, évszaktól és időjárástól függő gyakorisággal.
  - **Természetes táplálék:** mézharmatcsepp, elhullott rovar (eső után több), magvak (ősszel).
  - **Erdei termések** (M5-02f, [ADR-0093](adr/0093-erdei-termesek-a-termo-noveny-alatt.md)): szamóca, málna, szeder, fekete áfonya, kökény, vadalma, vadkörte, makk és mogyoró. Mindegyik a termő növénye alatt fekszik, a saját évszakában. A puha gyümölcs egy idő után rothad, de a hangyák még isszák a levét. A tisztáson három szamócafolt, egy málnabokor és egy vadalmafa terem a napon. A nagy darabokat a hangyák ellepik és darabonként hordják el.
  - Az almaszelet és a kekszmorzsa a régi kertből való volt; az erdőben már nem jön.
- **Levéltetű-telep:** egy kerti növényen. Ha a hangyák gondozzák, folyamatosan ad mézharmatot (cukrot). Tavasszal kel ki, nyáron a legnagyobb, télen tojásként telel. A gondozás a valóságban is a fekete kertihangya jellemző szokása.
- **Szállítás:** a szilárd falatot a rágójukban viszik, a folyadékot a begyükben (a potrohuk láthatóan megtelik). A készlet csak akkor nő, amikor az élelem a fészekbe ér.
- **Romlás:** ami kint marad, idővel megromlik vagy elázik, és ami bent megromlik, az rontja a tisztaságot.
- **Ritmus** (M1-05, [ADR-0023](adr/0023-veletlen-elelem-es-a-kert-ideje.md)): tízpercenként 40% eséllyel jön egy darab, vagyis óránként 2–3, három méretben; a kertben egyszerre átlagosan kb. 20 darab fekszik. A mézharmat egy-három óra alatt eltűnik, a magvak csaknem egy napig maradnak; egy lehullott vadalma lakoma.
- **Tetemek és kártyák** (M5-02e, [ADR-0091](adr/0091-kattinthato-erdo-es-lassan-fogyo-tetemek.md)): egy elhullott vagy elejtett rovar kicsinek látszik, de tízszer annyi fehérje van benne, ezért sok fordulóban fogy el (egy légy kb. 20). Ritkábban jön, így a tisztásra kb. 29% eséllyel jön egy darab tízpercenként, és az erdő fehérjéje kb. másfélszeres. Az élelemre kattintva a kártyája megmutatja, mennyi maradt belőle az egészhez képest, és meddig friss. Az erdő minden dolga (fa, kő, gomba, páfrány…) kattintható, és elmondja, mi ez a természetben.

## A kolónia állapota

A kolóniának öt állapotjelzője van, 0–100 skálán. Ezek nem önálló számok: a világ tényleges állapotából számolódnak, így mindig azt mutatják, ami a kertben és a fészekben történik. Nem te töltöd fel őket; a döntéseid és az időjárás hat rájuk.

| Jelző | Miből számolódik | Mi javítja | Mi rontja |
| --- | --- | --- | --- |
| Cukor (energia) | A cukorkészlet a dolgozók igényéhez képest | Mézharmat, gyümölcs, édes ételmaradék; több gyűjtő | Idő, létszám, aktivitás |
| Fehérje | A fehérjekészlet a lárvák és a királynő igényéhez képest | Rovarok, magvak; több gyűjtő | Idő, lárvák száma, petézés |
| Víz | A dolgozók ellátottsága | Harmat, esőcseppek, tócsák, nedves talaj | Szárazság, hőség |
| Páratartalom | A fiókakamrák talajának nedvessége | Eső, a fiókák nedvesebb kamrába költöztetése, jó kamrahely | Szárazság; a túl sok víz (beszivárgó eső, olvadék) penészt hoz |
| Tisztaság | Hulladék, ételmaradék, tetemek mennyisége a fészekben | Takarító dolgozók, a szemétdomb közelsége | Romló élelem, elhullott hangyák, penész |

A jelzők a saját rendszerükkel érkeznek: a cukor és a fehérje az M1-04-ben ([ADR-0022](adr/0022-keszletek-es-merok.md)), a víz és a páratartalom az időjárással (M1-09, [ADR-0027](adr/0027-idojaras-nedvesseg-es-viz.md)), a tisztaság a hulladékkal (M1-10, [ADR-0028](adr/0028-hulladek-es-takaritas.md)): a falatok ehetetlen része és a megromlott fehérjefölösleg a fészekben marad, amíg a takarítók ki nem hordják a szemétdombra. A cukor- és a fehérjejelző azt mutatja, hány napra elég a készlet a mostani fogyasztás mellett; egy új kolónia tartaléka élelem nélkül kb. két valós napig tart.

**Magyarázat a mérőkhöz** (M2-07e, [ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)): minden mérőnek négy szintje van (rendben, figyelendő, gondot okoz, sürgős), színnel és ikonnal. Rákattintva a napló elmondja, mit lát, mióta tart, mivel járhat, mi lehet az oka és mit tehetsz. Amit a modell csak valószínűsít, az „lehetséges ok” jelölést kap. Egy tartós baj egyszer szól, újra csak akkor, ha a szintje változik. A magyarázat kis buborékban nyílik a mérő alatt; az új, rosszabb szintet pötty és egy hírsor jelzi a kolónia kártyáján ([ADR-0045](adr/0045-statisztika-es-meromagyarazat.md)).

## Időjárás

- **Állapotok:** derült, borult, eső, szárazság, hőség, télen fagy és havazás. Évszaktól függő eséllyel váltakoznak, véletlenszerűen (nem a valódi időjárás szerint).
- **Eső:**
  - a hangyák behúzódnak, a gyűjtés szünetel;
  - a talaj nedvesedik, a felszíni élelem elázik;
  - eső után több az elhullott rovar.
- **Szárazság és hőség:** a víz- és a páratartalom-jelző csökken, és a hangyák délben pihennek (a pihenő a napszakkal jön, M1-12).
- **Megvalósítva (M1-09, [ADR-0027](adr/0027-idojaras-nedvesseg-es-viz.md)):** nyári átlag a lánc szerint, a HUD-on hat óra előrejelzéssel. Hetente egy-egy száraz és egy forró időszak van. Esőben a hangyák hazamennek, cseppeket hordanak a begyükben, és a nedves fészekföldből isznak.
- **Sűrűbb zápor, harmat, tócsák (M5-02d, [ADR-0092](adr/0092-surubb-zapor-harmat-es-tocsak.md)):**
  - nyáron öt napból nagyjából háromszor esik egy zápor (eddig minden harmadik napon);
  - harmat száraz és forró reggeleken is van, csak kisebb; a HUD előrejelzése mutatja, mit hoz a következő hajnal;
  - eső után apró, kb. 3 cm-es tócsák maradnak a tisztáson, és fél napig ihatók.
- **Hatás a fészekre:** a beszivárgó eső és az olvadékvíz a szelet felső részét nedvesíti. A fiókákat a hangyák a megfelelő kamrába viszik, ha van ilyen.
- **Ragadozók** ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md)): az MVP-ben a pók, két fajtában (portyázó és hálószövő), majd az MV-ben ([ADR-0167](adr/0167-eleven-erdo.md)) a madár, a hangyaleső (tölcsércsapda a laza, száraz talajban), a katica, a béka és a gyík. Az MVP után a fátyolka; rivális kolónia nem készül.

## Idő

### Valós idő és távollét

- **Zárt játéknál is telik az idő.** Megnyitáskor a játék kiszámolja, mennyi idő telt el, és gyorsított, egyszerűsített szimulációval lefuttatja. Ugyanazok a szabályok, a véletlen események és a te döntéseid érvényesek, mint élőben.
- **Korlát:** a lefuttatott idő nehézségtől függően korlátos; a korláton túli időben a kolónia „pihent”.
- **Összefoglaló:** megnyitáskor egy naplóoldal összefoglalja, mi történt: időjárás, talált élelem, kikelt fiókák, új kamra, penészfolt, elhullás.
- **Alapítás:** az alapítás alatt az idő zárt játéknál nem telik. A bevezető (M11-01, [ADR-0184](adr/0184-vezetett-bevezeto.md)) a nyitott jegyzeténél várja meg a játékost; a kolónia közben él.

### Napszak

- **Fények:** a kert fénye a kert órája szerinti napszakot követi (reggeli, déli és esti napfény, éjjel holdfény), az évszak szerinti napmagassággal.
- **Viselkedés:** a beállításokban kapcsolható, hogy a hangyák viselkedése is kövesse-e a napszakot.
  - **Bekapcsolva:** éjjel kb. 20–30%-kal lassabbak, és többen pihennek a fészekben.
  - **Kikapcsolva:** a fények ugyanúgy változnak, de a hangyák éjjel is nappali tempóban dolgoznak.

### Évszakok és telelés

Új játéknál választható a **kerti év** ([ADR-0034](adr/0034-fejlesztesek-megfigyelesek-es-kerti-ev.md); az [ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md) óta ez az alapértelmezés) vagy a valós naptár (északi félteke). A kerti évben egy évszak kb. 1–2 valós hétig tart, és a játék nyáron indul. Ilyenkor csak az évszak gyorsul; a napszak továbbra is a gép óráját követi, és a fiókák tempója sem változik. A választás játékonként rögzített.

A kert színei évszakonként változnak:

- tavasszal virágok;
- nyáron zöld;
- ősszel sárguló lomb és lehullott levelek;
- télen dér és hó.

Minden évszaknak saját színszűrője van (tavasz friss zöld, nyár meleg arany, ősz rozsda, tél kékes-szürke), és reggel és este aranyóra ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)). A növényzet teljes átalakulása az MVP után jön.

**Hangyaév** ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md), M10-10):

- **Évszakcélok:** évszakonként 1–2 cél a küldetések mellett, például „300 dolgozó nyárra” vagy „töltsd fel a telelő készletet”.
- **Évszakzáró kártya:** az évszak végén a krónika fontos soraiból.
- **Év-album:** télen az év krónikája, grafikonjai, bélyegei és a nászrepülés csillagai, évről évre gyűlve. Ha az évben nem volt nászrepülés, „nehéz év” lesz csillag nélkül; az album így is elkészül, és büntetés nincs.
- **Tavaszi terv:** télen kijelölöd a tavaszi kamrákat, és előkészíted a tavasszal induló fejlesztéseket.

**A hőmérséklet irányít.** A talaj hőmérséklete a mélységgel egyre egyenletesebb: télen lent melegebb, nyáron lent hűvösebb. A hidegben:

- a hangyák lelassulnak, és egy küszöb alatt megdermednek;
- a fiókák fejlődése megáll;
- a királynő nem petézik;
- a fogyasztás csökken.

Egy enyhe téli napon néhány hangya kimozdulhat.

**Téli tennivalók:**

- **Fészekklíma:** telelőkamrát jelölsz ki mélyen, ahova a kolónia a királynőt és a fiókákat viszi. Lezáratod a bejáratot, és figyelsz a nedvességre: túl nedves fészekben penész nő, túl szárazban a hangyák szenvednek.
- **Tartalékgazdálkodás:** az ősszel felhalmozott készletnek ki kell tartania tavaszig. Az adagolással döntesz a fogyasztás és a kockázat között.
- **Téli ásás és átépítés:** a kolónia mélyebbre ás, és a jelöléseid szerint előkészíti a tavaszi bővítést.
- **Téli események:** olvadásos napok, fagyhullám, beszivárgó olvadékvíz, penészfolt.
- **Karantén:** penész idején a fertőzött anyagot hordók a fészek peremén maradnak; kevesebb a terjedés, de lassabb a munka (a társas immunitás egyszerűsítése).

### Tempó

| Szakasz | Valós idő |
| --- | --- |
| Alapítás (pete → első dolgozók), nyár végén | 15–20 perc, „gyorsítva” jelöléssel |
| Petétől dolgozóig, normál mód, meleg évszak | 2–3 nap |
| Gyerek- és valósághű mód | Kiinduló érték kb. 2 nap, illetve 4 nap; a kiegyensúlyozáskor hangoljuk |
| Telelés | A valós tél (kb. novembertől márciusig), a hőmérséklet szerint |

A valóságban a Lasius nigernél a petétől dolgozóig tartó fejlődés 6–8 hét. A lexikon és egy kis „gyorsítva” ikon mutatja a valódi értéket.

## Nehézségi módok

|  | Gyerekmód | Normál | Valósághű |
| --- | --- | --- | --- |
| Dolgozók elpusztulhatnak | Nem; ínségben csak lassulnak, a nagyon öregek elbúcsúznak, és kisétálnak a kertből | Igen: kb. egy valós nap ínség után naponta kb. a negyedük, a legidősebbek előbb; az utolsó három megmarad | Igen: fele türelem, másfélszeres ütem, senki nem marad meg biztosan |
| A királynő elpusztulhat | Nem | Igen (ragadozó, beázás, ínség); a kolónia új királynőt nevelhet, ha van elég fiókája és készlete. Ez egyszerűsítés: a fekete kertihangya kolóniája a valóságban a királynő nélkül kihal ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md)) | Igen; utána a kolónia lassan kihal, és a napló lezáró oldalt kap (M2-06) |
| A királynő öregedése | Látható: kb. egy hónap után kezd, egy év után a felét petézi, és ott megáll | Mint gyerekmódban | A forrásolt görbe: kb. 5 valós hónap után kezd, és öregségtől elpusztulhat ([ADR-0044](adr/0044-kiralyno-oldal-lathato-oregedes-es-kedvencek.md)) |
| Fogyasztás | A valós fele | A valós becslés | A valós becslés |
| Öregség | Búcsú, tetem nélkül | Elhullás, a tetemet kihordják | Elhullás, a tetemet kihordják |
| Távollét korlátja (M2-05) | 24 óra | 3 nap | Nincs |
| A tél veszélye (M4) | Enyhe, nincs veszteség | Kevés veszteség | Rossz telelés után súlyos is lehet |
| Vadászat és ragadozó (MS) | Senki nem sérül; a pók csak elűz és feltart | Valódi veszteségek: egy rosszul méretezett csapat hangyákba kerül | Több veszteség |
| Veszély távollétben (MS) | Nincs | Legfeljebb néhány dolgozó; a királynő nem | Legfeljebb néhány dolgozó; a királynő nem |

A nehézséget új játéknál választod, és a kolónia egész életére szól ([ADR-0035](adr/0035-nehezseg-elhullas-tetemek-es-uj-jatek.md)). Új kolóniát a beállításokból indíthatsz; a régi csere előtti állapotként megmarad, és a mentések oldaláról visszahozható.

## Kolónia

### Kezdés a dátum szerint

Új játéknál elnevezed a kolóniát és a királynőt, választasz nehézséget, és eldöntöd, hogy a valós naptár vagy a kerti év szerint teljenek az évszakok. Valós naptárnál a kezdő helyzet attól függ, mikor indítod a játékot (kerti évben nyáron indulsz):

| Mikor indítod | Mivel kezdesz |
| --- | --- |
| Nyár végén (a nászrepülés idején) | A megtermékenyített királynő leszáll a kertben, lehullatja a szárnyait, és beássa magát. A vezetett, gyorsított alapítás (15–20 perc) alatt lerakja az első petéket, és kikelnek az első, apró dolgozók; ők nyitják ki a fészket. |
| Ősszel és télen | Egy kis, telelő kolónia: a királynő, 5–8 kis első generációs dolgozó és néhány lárva egy kis fészekben. Rögtön a téli tennivalókkal folytatod. |
| Tavasszal és kora nyáron | Ugyanez a kis kolónia, éppen ébredéskor; a királynő újra petézni kezd. |

Az M3-04 óta ([ADR-0077](adr/0077-indulas-erintetlen-talajbol.md)), az M10-09 előtt, minden új játék érintetlen talajban indul. A fészekben csak az akna és a királynő kis alapítókamrája van, benne a fiókákkal és a készlettel. A kolónia (10 dolgozó) magától kiássa az első fiókakamráját, a többit a játékos jelöli ki.

A vezetett bevezető naplójegyzetei a kezdő évszakhoz igazodnak. A valóságban is így van: a nyár eleji nászrepülés után a királynő gyakran már ősszel kineveli az első apró dolgozókat, és velük együtt telel.

### Életciklus és munkamegosztás

- **Életciklus:** királynő → pete → lárva → báb → dolgozó. A királynő akkor petézik, ha meleg van és jól van ellátva. A lárvák fehérjét, a dolgozók cukrot igényelnek.
- **Munkamegosztás:** a dolgozók kor szerint osztják meg a munkát, ahogy a valóságban: a fiatalok bent dajkálnak, a középkorúak ásnak és takarítanak, az idősebbek gyűjtögetnek. Az M2-07f óta a játékos a teljes kolóniát osztja fel hat aránnyal (gyűjtés, fejés, takarítás, felderítés, dajkálás, pihenés/tartalék); a kor csak azt dönti el, ki melyik helyre kerül. Sürgős élelem- vagy tisztaságmérőnél a tartalék magától segít, a játékos aránya változatlan ([ADR-0046](adr/0046-a-kolonia-teljes-munkamegosztasa.md)). A pihenők a rendes adag 40%-át eszik, így nagyobb tartalékkal tovább tart a készlet ([ADR-0048](adr/0048-a-pihenok-kisebb-etvagya.md)).
- **Kasztok:** az MVP-ben dolgozó és királynő. A katona nagyra nevelt dolgozó, nem külön kaszt ([ADR-0110](adr/0110-katonak-es-petezesi-utem.md)). A nagyobb fajoknál később katona (major), még később szárnyas ivaros egyedek, nászrepüléses eseménnyel.

### Egyedek

- **Életrajz** (M2-03): az adatlap megmutatja a hangya életét: hányadik napon kelt ki, hány falatot hordott, hány fiókát etetett, ő találta-e az almát. Egy ismerős (átnevezett, kijelölt vagy követett) hangya haláláról (gyerekmódban a búcsújáról) csendes sor szól, az adatlapja pedig emlékkártyaként megmarad; a napló (M2-06) ezekből az emlékekből dolgozik.
- **Egyedi hangyák:** minden hangyának neve, kora, kasztja és aktuális feladata van. Kattintásra naplóstílusú adatlap nyílik („Morzsa, dolgozó, 4 napos, épp levéltetveket fej”), ahol átnevezhető, és a kamera követi a hangyát, a bejáraton át is ([ADR-0021](adr/0021-kijeloles-es-kovetes.md)).
- **Nevek:** a dolgozók nevét egy magyar szólista adja: kedves szavak (Morzsa, Mákszem, Pitypang), nem emberi nevek ([ADR-0020](adr/0020-kolonia-es-nevek.md)). Az induló királynő is ilyen nevet kap; az új játék párbeszédében (M2-03) a játékos nevezi el őt és a kolóniát.
- **Kedvencek** (M2-07d, [ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)): öt hangya csillaggal megjelölhető a hangyakártyán. A kolónia kártyáján lévő listáról egy kattintással megtalálod és követed őket, a krónika részletesebben ír róluk, és az emlékkártyájuk végleg megmarad. A jelölés nem ad előnyt ([ADR-0044](adr/0044-kiralyno-oldal-lathato-oregedes-es-kedvencek.md)).
- **Létszám:** legfeljebb 1000 egyszerre élő hangya; a kolónia a fészek bővítésével, a növekedési szintekkel és a fejlesztésekkel nő. Nagy kolóniában a pihenők a kamrákban állnak, csak a dolgozók járkálnak (M8-05, [ADR-0149](adr/0149-ezer-hangya.md)).

### A királynő

A királynőnek saját naplóoldala van (M2-07d, [ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)): név, kor, az alapítás óta eltelt idő, az állapota szavakkal, a petézés trendje és az élettörténete idővonalon. Öregszik, és egyre kevesebbet petézik. Gyerek- és normál módban a tulajdonos kérésére ez néhány hónap alatt látszik, de a kolónia nem fogy el miatta. Valósághű módban a fajprofil forrásolt görbéje érvényes, és a kolóniának így természetes vége van ([ADR-0044](adr/0044-kiralyno-oldal-lathato-oregedes-es-kedvencek.md)). Az MVP után, a nászrepüléssel jön az utódlás: egy leánykirálynővel új kolónia indítható, és a régi krónikája családfába kerül.

### A fészek növekedése

- **Talaj:** a fészekszelet talaja apró kockákból (voxelekből) áll, de simított, low-poly felületként látszik.
- **Ásás:** a kolónia növekedésével a dolgozók maguk ássák az új járatokat és kamrákat. A kijelölt kamrahelyeket előnyben részesítik. A kiásott földet golyókban hordják ki, és az a bejárat körül kráterszerű kupacot képez. Az ásás a játékos távollétében is halad, ugyanabban a tempóban, és a visszatéréskor az összefoglaló megmondja, mi készült el és mennyi földet hordtak ki (M3-03, [ADR-0076](adr/0076-tavolleti-asas.md)).
- **Láthatóság:** a fészek mindig a metszetsíkhoz ér, hogy látható legyen.
- **Kamra-adatlap** (M3-02c, [ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)): egy kamrára kattintva látszik, mire használja a kolónia, mennyi a férőhely és a foglaltság, milyen nedves és meleg. A zsúfolt fiókakamra lassítja a petézést, ezért az ásás és a kamrajelölés valódi döntés. Ha elfogy a hely, egy hírsor új kamrát javasol, a helyét a játékos választja (M3-02d, [ADR-0059](adr/0059-javaslat-uj-kamrara.md)).
- **Fészek lap** (M8-22, [ADR-0168](adr/0168-a-feszek-attekintoje.md)): kis metszettérkép, a hangyák, a fiókák és a készletek helye, és a kamrák típusonként; a fészeknézetben a kiválasztott kamra (a lap kapcsolójával minden kamra) fölött felirat mutatja a típust és a telítettséget.
- **Stabilitás:** a tervezés már számol a talaj stabilitásával, hogy a későbbi beomlás-szabály ne tegye tönkre a meglévő fészkeket.

### Fajok

| Faj | Nehézség | Különlegesség | Mikor |
| --- | --- | --- | --- |
| Lasius niger (fekete kertihangya) | Kezdő | Gyorsan nő, toleráns, levéltetveket gondoz | MVP |
| Messor (aratóhangya) | Közepes | Magokat gyűjt és tárol, kevesebb fehérje kell; napos, homokos rét | MVP után |
| Camponotus (lóhangya) | Haladó | Nagy, lassan nő, major kaszt, fában fészkel | MVP után |
| Formica rufa (vörös erdeihangya) | Haladó | Napozó dolgozók viszik be a hőt a boly magjába; több fészekből álló hálózat; a Pandora formicae gomba | MVP után |
| Myrmica (vöröshangya) | Közepes | Fullánk; a nagy hangyaboglárka hernyója a fészekben a fiókákat eszi | MVP után |

A fajok színben, arányokban és adatokban térnek el, és mindegyik kap egy saját mechanikát (magtár, hőmag, kakukkhernyó); mindegyik ugyanarra a csontvázra és ugyanazokra a szabályokra épül.

## Események

- **MVP:**
  - időjárás: eső, szárazság, hőség, fagy, havazás;
  - téli események: olvadásos nap, fagyhullám, beszivárgó olvadékvíz;
  - penész: túl nedves fészekben vagy romló készletnél látható penészfolt nő, terjed és rontja a tisztaságot. A dolgozók kihordják a fertőzött anyagot, ha jut rá ember. Te ezt munkamegosztással, a fiókák áthelyezésével és karanténnal segíted.
  - vadászat ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md), [ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)): kis élő rovar jár a kertben, a játékos csapatot küld rá. Az összecsapást a csapat mérete, a nagy dolgozók aránya és a zsákmány ereje dönti el: sikerülhet, részben sikerülhet, vagy a zsákmány elmenekül. A zsákmány fajtáit forrásból ellenőrizzük;
  - pókok: a portyázó pók bejárja a kertet, és magányos hangyákat kap el, nagy csapat elűzi; a hálószövő pók hálója elzár egy útvonalat, amit kerülni vagy lebontani kell;
  - nagy események: ritkák, de nagy tétűek (felhőszakadás, nagy lakoma, amire a pók is jön). Előjelük van, a játék 1×-re lassít, és a következmény a krónikába kerül, két mondatnyi magyarázattal az okról és a biológiáról. Köztük az építés, a felderítés, a vadászat és a gazdaság hangolása adja a tennivalót;
  - kert-mesélő ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)): a rossz események esélye az évszakhoz, a nehézséghez és a kolónia állapotához igazodik; gyenge kolóniára nem jön kettő egyszerre, gyerekmódban soha nem jön két rossz esemény egymás után;
  - eleven erdő (MV, [ADR-0167](adr/0167-eleven-erdo.md)): közelről szinte mindig mozog valami, és pár percenként jön egy kisebb jelenet. Kismadár, hangyaleső, katica, béka és gyík veszélyként; repülők, talajlakók, sün és mókus ártalmatlanul; az állatok egymásra is hatnak. A meglesett jelenetek lapot kapnak a terepnaplóban;
  - a nászrepülés mint győzelem, minden nyáron.
- **MVP után:**
  - további ragadozó: a fátyolka;
  - két ritka esemény ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)): a Lasius umbratus élősködő királynője nyár végén (gyerekmódban a dolgozók kikísérik), és tavasszal kövezetihangya-határháború (Tetramorium) a kert szélén, ahol a létszám dönt egy sáv területről (gyerekmódban nincs). Saját fészekkel rendelkező rivális kolónia továbbra sem készül;
  - atka, nagy vihar.

## Jutalmak és fejlődés

- **Bélyegzők** (M2-07, [ADR-0041](adr/0041-belyegzok-terepnaplo-es-a-feszek-helye.md)): a terepnaplóba bélyegzők kerülnek mérföldkövekért, négy sorban:
  - fiókák: az első pete, báb és dolgozó;
  - létszám: 25, 50, 100 és 200 dolgozó; a 300 az M3 nagyobb fészkével jön;
  - a kert: levéltetű-telep, mézharmat, az első falat rovarból, magból, kekszből és almából, egy átvészelt eső;
  - idő a kertben: egy nap, hét, hónap és év.

  Mindegyik postai bélyeg saját rajzzal, a dátummal és egy mondatnyi, forrással ellátott érdekességgel; a hiányzó üres hely, rajta a célja. Az új bélyegzőről csendes kártya szól, a HUD könyvén pötty jelzi. Később jöhet az első saját kamra és az első átvészelt tél.
- **A fészek helye:** a kolónia létszámát a fészek üregei korlátozzák: a hely a kifejlett hangyáké, a fiókáknak a fiókakamrákban van külön férőhelyük (M3-02c), és ahogy a fészek telik, a királynő egyre kevesebbet petézik. A kész kezdőfészekben 450 hely van; az ásás többet ad.
- **Többlet:** a készletnek az a része, ami meghaladja a kolónia előre látható szükségletét (az M2-08 óta a 20 napi fogyasztás fölötti rész; korábbi neve „tartalék”, de ez a szó az M2-07f óta a pihenő dolgozóké). Ősszel a teleléshez szükséges mennyiség nem költhető el. Ha cukorból napokra elég Többlet van, a kolónia többet eszik belőle, a királynő többet petézik, és a fejlesztések gyorsabban készülnek (M8-25, [ADR-0172](adr/0172-cukorboseg.md)).
- **Krónika** (M2-07c, [ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)): a kolónia visszanézhető története a terepnaplóban. Ikonos idővonal naponként, a kiemelt és a fontos eseményekkel (bélyegzők, „elsők”, ínség, ismerős hangya búcsúja, nagy eső, lakoma). Kattintásra szöveg nyílik, és megnyitható az érintett hangya adatlapja. Csak azt írja le, ami a szimulációban megtörtént. Kerti naponként legfeljebb öt sor a legfontosabbakból; a napok összesített adatai a teljes történetre megmaradnak ([ADR-0043](adr/0043-kronika-sorai-es-a-napi-adatsor.md)).
- **Statisztika** (M2-07e, [ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md)): négy-öt kézzel rajzolt hatású grafikon (létszám, fiókák, készletek, kikelés és elhullás, időjárás) 7 napra, 30 napra és a teljes történetre. Alattuk egy trendmondat és egy becslés („ezzel az ütemmel a fehérje két napra elég”): a létszám 30 nap múlva, a kikelés a következő napokban, a készletek kifogyása és az eső. Gyerekmódban ugyanazok a grafikonok, rövidebb mondatokkal ([ADR-0045](adr/0045-statisztika-es-meromagyarazat.md)).
- **Megfigyelések** (M2-07b, [ADR-0042](adr/0042-megfigyelesek-a-terepnaploban.md)): a terepnapló külön oldalán három nyitott feladat van, például „keress egy hangyát, amelyik bábot cipel”, a hely megnevezésével. Rákattintasz egy hangyára, amelyik épp azt csinálja, és a hangyakártyán megjelenik egy érdekesség a témáról, forrással. A teljesített helyére a következő kerti napon jön új, és naponta egy feladat lecserélhető. A teljesítettek gyűjteményként visszaolvashatók; az 1., 5. és 15. megfigyelés bélyeget ad.
- **Fejlesztések** ([ADR-0034](adr/0034-fejlesztesek-megfigyelesek-es-kerti-ev.md)): részletes bolt, sok fejlesztéssel, de valósághűen.
  - Mindegyik egy valódi hangyaviselkedés vagy építmény, leírással és forrással; „+10% gyorsaság” nincs.
  - A hangyák idővel valósítják meg: a tartalék az anyag és az energia, a munka a dolgozóké. A tetűistállót és a napkamrát órák alatt építik fel, földből (M3-02b, [ADR-0057](adr/0057-tetuistallo-es-napkamra.md)): az istálló az esőtől védi a tetveket, a napkamrában napsütésben gyorsabban fejlődnek a bábok; a bőven etetett lárvákból a következő nemzedékben kelnek nagyobb dolgozók.
  - Négy terület: fészek és építmények; levéltetű-gazdálkodás; dolgozók és fiókák; gyűjtés és útvonalak.
  - Az első hat (M2-08 – M3-02b): bőven etetett lárvák, a királynő kiemelt ellátása, új levéltetű-telep, erősebb toborzás, tetűistálló, napkamra egy kő alatt.
  - Az MVP-ben 15–20 lesz, négy ágban (gazdaság, védelem, vadászat, fészek); egy ágban haladva a többi drágul, így választani kell ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md), M10-06).
  - A nagyobbakat bélyegzők nyitják meg.
- **Küldetések** ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md), M10-07): egyszerre 2–3 nyitott cél a terepnaplóban („ejts el egy hernyót”, „építs fedett utat a tetvekhez”), Többlettel vagy megnyíló fejlesztéssel jutalmazva. A rövid, ismétlődő célok az MS-22a-ban elkészültek ([ADR-0068](adr/0068-rovid-kuldetesek.md)). A sor az alapítástól a nászrepülésig vezet.
- **Győzelem: a nászrepülés** ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md), M6-01 és M6-02). Egy érett kolónia szárnyas királynőket és hímeket nevel, ha teljesül négy feltétel: létszám és érett királynő; tartós készletbőség; a szükséges fejlesztések és a nevelőkamra; megfelelő időjárás (meleg, párás, szélcsendes nap eső után). A szárnyasok tavasszal nevelkednek, a kirepülés nyáron (június–szeptember, kerti évben a nyári hetekben) lehet, ahogy a valóságban is; a napját te választod az időjárás alapján, és a szárnyasokat a felszínen meg kell védeni. A győzelmi oldal 1–3 csillagot ad a kirepült és túlélő szárnyasok számából és a nap időjárásából: rossz napon a madarak és az eső sokat elvisznek. Minden nyáron újra lehet repülni, és a csillagok az év-albumba kerülnek; utána a kolónia tovább játszható ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)).
- **Kertrészek** ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md), [ADR-0040](adr/0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md); M7-07, M7-08): az erdőben különleges erdőrészek vannak (korhadó rönk, napos lejtő, mohás mélyedés, [ADR-0131](adr/0131-kulonleges-erdoreszek.md)), mindegyik saját talajjal, élelemmel és veszéllyel. Egy kertrész megnyitásához három dolog kell: a felderítők megtalálják az átjárót, a hangyák utat építenek oda, és a kolónia elindít egy fejlesztési projektet.
- **MVP után:**
  - további fejlesztések a négy ágban;
  - további védekezési fejlesztések (hangyasavas védekezés);
  - további kertrészek;
  - kinézet: dekorációk, színváltozatok, napló-témák;
  - új fajok;
  - nyomok az erdőben ([ADR-0121](adr/0121-kolonia-szabalyok-okok-nyomok-es-orokolt-jelleg.md)): elhagyott magból növény kel, a sokat használt út kitaposódik, a túlvadászott részen egy ideig kevesebb a rovar;
  - örökölt jelleg az utódlásnál: minden új kolónia kicsit más, előnnyel és árral, tehát nem erősebb ([ADR-0121](adr/0121-kolonia-szabalyok-okok-nyomok-es-orokolt-jelleg.md));
  - utódlás: egy leánykirálynővel új kolónia indul; az örökség tudást és kinézetet visz át (naplólapok, bélyegek, kinézetek, kertrészek, fajok), erőt nem. Valósághű módban a királynő elvesztése után egy már repült kolóniánál a lezáró oldal ezt kínálja fel ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)).

## Megjelenés és felület

- **Felszíni nézet:** a kertfolt ferde felülnézetből, mozgatható, nagyítható, korlátozottan forgatható kamerával. Kisgyerek sem tud „elveszni” benne.
- **Szeletnézet:** a fészek metszete szemből, mozgatható, nagyítható, kicsit billenthető kamerával.
- **Környezet:** a kertfolt körül háttérnövényzet és elmosott kerti háttér (sövény, kerítés), napszak, évszak és időjárás szerint színezve.
- **Látvány:**
  - az MVP-ben tiszta, stilizált low-poly, egy árnyékos fény (a nap vagy a hold), eső- és hóesés, évszakos színszűrő és aranyóra, egyéb utóeffekt nélkül;
  - később lágy árnyékok, „miniatűr” hatás (tilt-shift), finom ragyogás, majd realisztikusabb anyagok és mélységélesség. Gyengébb gépen kikapcsolva.
- **Hangyák:** aranyosak, de anatómiailag helyesek: nagyobb fej és szem, kerek potroh, de valódi testfelépítés (fej, tor, potrohnyél, potroh, hat láb a toron, térdes csáp, rágók).
- **Felület:** természetbúvár-napló stílus. A jelzők, gombok és kártyák papír- és tintahatásúak, a mérföldkövek bélyegzők. Ikonközpontú, hogy olvasni nem tudó gyerek is eligazodjon; az állapotok színnel és ikonnal is látszanak.
- **Elrendezés** ([ADR-0105](adr/0105-felso-sav-es-kolonia-konzol.md)): fent egy keskeny sötét sáv (a kolónia, az időjárás, az óra és a sebesség). Alul egy teljes szélességű kolónia-konzol a talajban: térkép az Erdő / Fészek váltóval, készletek, munkamegosztás, kijelölés panel és 3×3-as parancsrács. Fölötte balra az osztagok, az őrhelyek és az utak gombjai, jobbra a Fejlesztések, az Építmények, a Terepnapló és a Kedvencek. Bal felül a küldetések, jobb felül a hírek, középen felül a riadó szalagja.
- **Visszajelzések:** finom, apró animációk a tettekre: mézharmatcsepp fejéskor, villanás kikeléskor, porfelhő a kész kamránál, felragyogó feromonút, csillanás a talált élelemnél, bélyegnyomás a naplóban; új hang nélkül, az M5-01 siker- és veszélyhangjával. A „Kevesebb mozgás” kapcsoló mindet kikapcsolja ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md), [ADR-0085](adr/0085-finom-visszajelzesek.md), M5-02).
- **Beállítások (MVP):** napszakkövetés, hangerő (zene és effektek külön), minőségi fokozat, szövegszint (egyszerű vagy részletes), szövegméret, mozgáscsökkentés.
- **Akadálymentesség (M11-03):** a feromonutak és az osztagok mintázattal is különböznek, nem csak színnel; a fontos hangoknak vizuális párjuk van.
- **Mentések:** a beállításokból nyíló naplóoldal: export és import fájlba, az utolsó öt nap első mentése és a csere előtti állapot visszatölthető, kétszeri megerősítéssel. Ha a mentés nem töltődik be, ugyanez az oldal a helyreállító oldal.

## Hangya-mód

Bármelyik kijelölt hangyát átveheted, és a szeméből játszhatsz tovább ([ADR-0124](adr/0124-hangya-mod-elorehozva.md), M9-01 – M9-06, az MVP része).

### Irányítás és kamera

- **Billentyűk:** WASD mozgás, egérrel nézés, Shift futás, E művelet, Q szaglás, Esc kilépés.
- **Kamera:** belső nézet; görgővel a hangya mögé húzható, és ott sem megy a falba.
- **Mozgás:** a talajon, a növényszárakon, a járatok padlóján, falán és mennyezetén, a felülethez igazodva.
- **Fény és érzékelés:** a járatokban félhomály, a hangya körül lágy fény. A szaglás színes felhőkkel mutatja a közeli élelmet, a nyomokat, a fészket és a veszélyt.
- **Idő és tét:** a kolónia 1× sebességgel él tovább. A hangya meghalhat; gyerekmódban csak megsérül, és hazamegy.

### Feladatok

- **Élelem:** falatot cipelsz a raktárba, levéltetveket fejsz; ugyanannyit hozol, mint a többi hangya.
- **Szagnyom:** a hazafelé húzott nyomodat a társaid követik.
- **Harc:** a közeli osztagoddal együtt vadászol, vagy elűzöd a pókot.
- **MVP után (M13):** dajkálás, takarítás, fiókák költöztetése, kattintásos irányítás a kisebbeknek.

### Szabad ásás, beomlás és visszaépítés (MVP után)

- **Ásás:** a hangya földgolyót kap a szájába, amit valahol le kell raknia.
- **Fesztáv:** minden talajtípusnak van egy maximális alátámasztatlan fesztávja. A laza homoké kicsi, a nedves homoké és az agyagé nagyobb. Amit nem tart semmi, az leomlik.
- **Figyelmeztetés:** a beomlás előtt a mennyezet repedezik és porzik.
- **Következmény:** a beomlás elzárhat járatot, vagy maga alá temethet fiókákat. Gyerekmódban senki nem sérül, csak ki kell ásni.
- **Visszaépítés:** földgolyók lerakásával oszlop vagy fal építhető; az NPC hangyák besegítenek az omladék elhordásába.

## Ismeretterjesztő tartalom

A játék szabályai valódi hangyabiológián alapulnak, és ahol egyszerűsítünk, azt ki is mondjuk.

- **MVP:**
  - a Lasius niger adatai a fajprofilban (méret, fejlődési idők, táplálék, kolóniaméret, telelés, levéltetű-gondozás), forrásokkal;
  - a bevezető naplójegyzetei;
  - a „gyorsítva” jelölés a valódi értékkel;
  - a megfigyelések érdekességei és a fejlesztések leírásai, forrással, két szövegszinten;
  - utólagos magyarázat a nagy veszteségek után („miért pusztult el a tetűtelep?”): két mondat az okról és a biológiáról, forrással (M5-03b).
- **MVP után:**
  - **Hangyalexikon:** fajlapok, amelyek az adott faj megszerzésekor nyílnak meg, és egy általános rész (kasztok, életciklus, feromonok, testfelépítés, telelés).
  - **Mítoszok és tények:** lapok eseményekhez kötve („Van egy szálló hangyák napja?”, „A királynő parancsol?”, „A hangyák a levéltetvek barátai?”). A királynő élettartama vitatott rekordként szerepel (sok év, akár két évtized; a 28¾ év egyetlen fogságban tartott királynőn alapul), és egy „Detektívmunka” lap elmagyarázza, hogyan ellenőrzik a tudósok a rekordokat.
  - **„Tudtad?” kártyák:** betöltéskor, mérföldköveknél és az NPC hangyák szájából (háromtámaszú járás, szociális gyomor, levéltetvek fejése, szemétdomb).
  - **Felelős természetjárás:** a kerti hangyák hasznosak; vadon élő kolóniát nem szabad kiásni vagy elvinni. A magyarországi védett fajokat a szöveg megírása előtt hivatalos forrásból kell ellenőrizni.
- **Tartalomkészítés:** minden tényt Claude ír meg forrással (pl. AntWiki, szakcikkek, magyar természetvédelmi oldalak). A tartalom JSON-fájlokban él, két nyelvi szinten (egyszerű és részletes).

## Technikai áttekintés

A részletek az [ARCHITECTURE.md](ARCHITECTURE.md) és az [ASSETS.md](ASSETS.md) fájlban vannak.

- **Felépítés:** MVC és OOP. A modell tiszta, determinisztikus TypeScript (nincs benne React, Three.js vagy böngésző-API). A vezérlők parancsokat hajtanak végre, a nézet (React felület és Three.js 3D) csak megjelenít.
- **Eszközök:** Vite 8, TypeScript 7, React 19, three.js, Biome, Vitest, Playwright, IndexedDB, vite-plugin-pwa.
- **Renderer és 3D réteg:** `WebGPURenderer` + TSL automatikus WebGL2-visszaeséssel, tiszta Three.js nézetosztályokkal. Az M0-05 mérése döntött ([ADR-0007](adr/0007-renderer-es-3d-reteg.md)), a kerti jelenetre az M0-07 mérése megerősítette ([ADR-0014](adr/0014-kerti-jelenet-es-fu.md)).
- **Talaj és navigáció:** a fészekszelet 150 × 100 × 6 voxeles (2 mm-es voxel, 300 × 200 × 12 mm), a felszíni navigációs rács 5 mm-es; a hálózás workerben, az útkeresés szinkron, a szimulációban fut. Az M0-08 mérése döntött ([ADR-0015](adr/0015-voxel-halo-es-navigacio.md)).
- **Assetek:** Blender 5.3, headless Python-szkriptek, glTF (.glb), egy közös színpaletta-textúra és néhány sütött textúra.

## Ütemterv

A munka egy ülésnyi lépésekben halad az MVP-ig, minden lépés végén kipróbálható állapottal. A teljes lista a [MILESTONES.md](MILESTONES.md) fájlban van.

```mermaid
flowchart LR
  M0["M0 · Alapok és mérések<br/>eszközök, modellmag, renderer-,<br/>kert-, voxel-, navigáció- és mentésmérés,<br/>Blender-pipeline, hangyamodell"]
  M1["M1 · Élő kert<br/>kert és szelet, kolónia, kijelölés,<br/>állapot, élelem, gyűjtés, irányítás,<br/>időjárás, napszak"]
  M2["M2 · Kolónia, idő, fejlődés<br/>életciklus, dajkálás, nehézség,<br/>mentés, távollét, döntési jegyzetek,<br/>bélyegzők, megfigyelések, krónika,<br/>királynő-oldal, statisztika, fejlesztések"]
  M3["M3 · Ásó kolónia<br/>ásás, kamrajelölés,<br/>fészeképítész, építmények,<br/>kamra-adatlap, földkupac"]
  MS["MS · Stratégia, első fele<br/>sebesség, felderítés, osztagok,<br/>feromonút, riadók, vadászat,<br/>pók, őrség, rövid küldetések"]
  YEAR["M3 maradéka · M4<br/>(az MS-07b után)<br/>távolléti ásás, kezdés érintetlen talajból,<br/>évszakok és színek, telelés"]
  M5["M5 · Élő kert<br/>hang, visszajelzések,<br/>nagy események"]
  M6["M6 · A nászrepülés<br/>szárnyasok, nyári kirepülés,<br/>csillagok"]
  M7["M7 · Nagyobb világ<br/>nagy erdő, hálószövő pók,<br/>erdőrészek"]
  M8["M8 · Építkezés<br/>katonák (előrehozva), fedett út,<br/>sánc, raktár, második bejárat"]
  MV["MV · Eleven erdő<br/>kismadár, hangyaleső, katica, béka,<br/>repülők, talajlakók, tápláléklánc"]
  M9["M9 · Hangya-mód"]
  M10["M10 · Mélység<br/>a tél részletei, penész, csapatvezetők,<br/>tetűfarmok, fejlesztési ágak, küldetések,<br/>a királynő elvesztése, kezdés a dátum szerint,<br/>Hangyaév"]
  MJ["MJ · Játékosabb kolónia<br/>szűkösség és tét, növekedési szintek,<br/>döntések belépéskor"]
  M11["M11 · Lezárás<br/>bevezető, PWA, felület,<br/>akadálymentesség, teljesítménykapu,<br/>kiegyensúlyozás"]
  MVP{{"MVP · v0.1.0"}}
  NEXT["Később (M12–M16)<br/>fátyolka, élősködő királynő,<br/>határháború, hangya-mód II, beomlás,<br/>utódlás, kertrészek, fajok, lexikon"]
  M0 --> M1 --> M2 --> M3 --> MS --> YEAR --> M9 --> M5 --> M7 --> M10 --> MJ --> M8 --> MV --> M11 --> M6 --> MVP --> NEXT
```

Az első szakasz sorrendje kockázat-első volt: előbb a technikai mérések, aztán az élő kert egy előre kiásott fészekkel, utána az ásás és a stratégiai parancsok, majd az MS-07b után az évszakok és a telelés ([ADR-0074](adr/0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)). A 2026-12-17-i hullám-átrendezés ([ADR-0083](adr/0083-hullamok-elobb-latvany-es-jatekelmeny.md)) óta a sorrend hatás-első: előbb jön az, ami egyre több látványt és játékélményt ad, a lezárás (M11) a végére marad. Az [ADR-0126](adr/0126-naszrepules-a-vegen.md) óta az M7 után a mélység (M10) és a játékosabb kolónia (MJ) jön, majd az építkezés (M8). Az [ADR-0167](adr/0167-eleven-erdo.md) óta ezután az eleven erdő (MV) és az M11 első négy lépése következik, utolsó játéktartalomként a nászrepülés (M6), végül az M11 kiegyensúlyozása és átvétele. A még el nem kezdett lépések ezért új mérföldkövet és új számot kaptak; a megfeleltetés a [MILESTONES.md](MILESTONES.md#régi-lépésszámok) „Régi lépésszámok” részében van.

## Kockázatok

| Kockázat | Miért számít | Kezelés |
| --- | --- | --- |
| A WebGPU-renderer még kísérleti jelölésű | Hibák vagy lassú visszaesés gyenge gépen | M0-s mérés; visszalépési út: klasszikus WebGL-renderer ugyanazokkal az anyagokkal; a rendererfüggő kód egy mappába zárva |
| A szabadtéri jelenet drágább a farmnál | A fű, a nagyobb terep és a perspektíva túllépheti a keretet | M0-07 szabadtéri mérőjelenet; a fűsűrűség és a részletességi szintek fokozatonként állíthatók |
| Nincs gyenge tesztgép | A fejlesztőgép minden lassúságot elrejt | Az M0 mérései szigorúbb küszöbbel becsülnek; a valódi ellenőrzés a kiadás előtti teljesítménykapunál |
| Voxel + fészeképítés + NPC-k + évszakok túlnövik az MVP-t | Elakadhat félúton | Az élő kert előre kiásott fészekkel készül el először; az ásás és az évszakok külön szakasz; a többi ragadozó és a határháború az MVP után |
| Csendes tél, lassú téli kezdés | A valós tél hónapokig tart; aki télen kezd, sokáig nem lát nyári kolóniát | Téli tennivalók és események, év-album és tavaszi terv (ADR-0074); a kiegyensúlyozás külön figyeli; a rövidebb kerti év az alapértelmezés (ADR-0034, ADR-0060) |
| Az irányítás nem ad elég döntést, vagy a fejlesztés darálássá válik | A játék unalmas vagy kényszeres lesz | Bekövetkezett: a döntési jegyzetek és a megfigyelések nem adtak elég tennivalót. A válasz a stratégiai irány ([ADR-0060](adr/0060-strategiai-irany-a-kert-mint-ellenfel.md)): gyorsítható idő, közvetlen parancsok, vadászat, ragadozók, építés, küldetések és győzelem; az M11-05 méri, mennyi aktív játék egy kolónia |
| A stratégiai réteg túlnő a kereten | A 20× sebesség és a négyszer akkora kert túllépheti a tick- és a képkockakeretet; az MVP 28 lépéssel nő | Mérés az elején (MS-01, M7-01), és a fokozat vagy a méret a mért számhoz igazodik; a lépések önállóan kipróbálhatók, így a sor bármikor megállítható |
| A tét elrontja a nyugodt hangulatot | A gyerekeknek és a casual játékosoknak sok lehet | A gyerekmód békés marad; az események ritkák; távollétben a veszély kisebb |
| A távollét igazságtalannak érződik | A játékos nem érti, mi történt | Ugyanazok a szabályok és véletlen események élőben és távollétben; kalibrációs teszt; részletes összefoglaló |
| A szkriptelt hangya helyes, de nem elég bájos | A játék varázsa ezen múlik | Stílus-jóváhagyás valós képernyőméretben; kézi finomítás lehetősége |
| Többnapos és évszakos játékmenet hangolása | Napokig, hónapokig tartó tesztelés kellene | Időgyorsító és dátumeltoló debug panel, gyorsított forgatókönyvtesztek kézi naptárral, adatvezérelt egyensúly |
| A böngésző törölheti a helyi mentést | Elveszik a kolónia | Biztonsági másolatok, export/import, tartós tárhely kérése |
| Az architektúra sok ülés alatt elkopik | Nehezen bővíthető kód | Fordítási szintű tisztaság, automatikus architektúra-teszt, ADR-ek, `CLAUDE.md` |
| Nem minden böngésző telepít PWA-t | Firefoxban korlátozott | Chrome/Edge az elsődleges cél; telepítés nélkül is működik |

## Nyitott kérdések

| Kérdés | Mikor dől el |
| --- | --- |
| A kezdő évszakok pontos határai, a telelő kolónia mérete | M10-09, kiegyensúlyozással |
| Gyenge tesztgép | Később szerzel; legkésőbb az M11-04 teljesítménykapunál kell |
| Betűtípus a naplóstílushoz | M11-03, a te jóváhagyásoddal |
| Zene- és hangforrások | Eldöntve: kódból, Web Audio szintézissel ([ADR-0084](adr/0084-hang-kodbol.md)) |
| Az MVP 5–6 fejlesztésének végleges listája és forrásai | M2-08 elején |
| A kerti év évszakhossza és kezdése (alapítás vagy kis kolónia) | Az évszakhossz eldöntve: 10 valós nap, a kezdés nyár eleje ([ADR-0078](adr/0078-naptar-evszakok-es-kerti-ev.md)); az alapítás vagy a kis kolónia az M10-09 |
| A döntési jegyzetek küszöbei (fehérje, hulladék, eső) | M2-09, kipróbálással |
| A krónika eseménylistája és a mentés mérete egy év után | Eldöntve: tíz sorfajta, naponta legfeljebb 5 sor; egy év a legrosszabb esetben kb. 310 kB ([ADR-0043](adr/0043-kronika-sorai-es-a-napi-adatsor.md)) |
| A királynő öregedési görbéje és forrása | Eldöntve: valósághű módban a fajprofil görbéje, gyerek- és normál módban látható görbe ([ADR-0044](adr/0044-kiralyno-oldal-lathato-oregedes-es-kedvencek.md)) |
| Az élő zsákmány fajtái | Eldöntve: hernyó, poloskalárva, katicalárva, kis futóbogár ([ADR-0065](adr/0065-elo-zsakmany-a-kertben.md)) |
| Az összecsapás szabálya, a veszteség és a jutalom mértéke | Eldöntve ([ADR-0066](adr/0066-vadaszat-osztagokkal.md)) |
| A gyorsított kerti óra és a fali időhöz kötött véletlen világ viszonya | Eldöntve: az élelem és az időjárás a kert órájához kötött, ami gyorsításkor előrefut, szünetben áll ([ADR-0061](adr/0061-sebesseg-szunet-es-a-kert-oraja.md)) |
| A kert végleges mérete | Eldöntve: 2 × 2 m-es erdő ([ADR-0088](adr/0088-nagy-erdo.md)) |
| A pókok fajai, viselkedése és forrásai | A portyázó pók eldöntve: farkaspók ([ADR-0067](adr/0067-portyazo-pok-es-riado.md)); a hálószövő: *Cryptachaea riparia* ([ADR-0130](adr/0130-haloszovo-pok.md)) |
| A 15–20 fejlesztés listája, az ágak és a drágulás mértéke | M10-06 elején |
| A nászrepülés feltételeinek számai (létszám, készlet, a királynő kora) és a csillagok szabálya | M6-01 és M6-02 elején |
| Az évszakcélok listája és számai módonként | M10-10 elején |
| A tetűfajok, a mézharmat-hozam és a „fejés vagy evés” szabálya, forrással | M10-05 elején |
| Az erdőrészek listája és jellege | Eldöntve: korhadó rönk, napos lejtő, mohás mélyedés ([ADR-0131](adr/0131-kulonleges-erdoreszek.md)) |
| Magyarországon védett hangyafajok | A lexikon megírása előtt, hivatalos forrásból |
