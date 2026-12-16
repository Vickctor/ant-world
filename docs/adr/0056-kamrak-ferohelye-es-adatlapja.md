# ADR-0056: A kamrák férőhelye és adatlapja

- **Állapot:** Elfogadva (M3-02c)
- **Dátum:** 2026-12-16

## Kontextus

Az M3-02 óta ([ADR-0055](0055-feszekepitesz-es-kamrajeloles.md)) a játékos kamrát jelölhet ki, de a kamra mérete semmit nem jelentett: a fiókák a nedvesség szerint választottak, az élelem pedig korlát nélkül gyűlt. Az [ADR-0040](0040-kronika-kiralyno-statisztika-vadaszat-es-kertreszek.md) adatlapot és zsúfoltságot ígért. A tulajdonos döntései (2026-12-16):

- A fiókák csak a fiókakamrák helyét foglalják. A fészek helye (300) csak a kifejlett hangyákat számolja.
- A készletkamra valódi korlát: ha mind megtelt, nem lehet többet eltenni, amíg a kolónia újat nem ás.
- A hangyák a közelebbi, még nem teli kamrát töltik.

## Döntés

### Fiókakamrák (`BroodChambers`)

- Egy kamra férőhelye a térfogatából jön: 36 mm³ egy fióka (`BROOD_BALANCE.room`). A kezdő fészekben ez 94 + 63 hely, egy új fiókakamra 63-at ad.
- A petézés új tényezője a `crowding`: 70%-os telítettségig 1, onnan egyenletesen csökken, 100%-nál 0. A `room` tényező marad a `NestRoom`-ból, de már csak a kifejlett hangyákkal.
- Minden szakasznak továbbra is a nedvesség választja a kamráját (`BroodSiting`). Ha az megtelt, a fölösleget a dajkák a legközelebbi fiókakamrába viszik, ahol van hely. Vissza akkor hozzák, ha az eredeti kamra 90% alá ürült. A két küszöb miatt nem hordják őket oda-vissza.
- Élőben (`BroodCarrying`) és távollétben (`AwayNursing`) ugyanaz a `BroodChambers.next` mondja meg, mit, hová és legfeljebb mennyit.

### Készletkamrák (`StoreRoom`)

- A cukornak és a fehérjének külön helye van (0,045 és 0,018 mg/mm³). Közös hellyel a mézharmat megtöltené a raktárt, és a kolónia fehérje nélkül maradna. A kezdő kamra 119 mg cukrot és 48 mg fehérjét bír, egy új kb. 73-at és 29-et. A víznek nincs korlátja, mert azt nem kamrában tartják.
- 95%-os teltségtől senki nem indul többért. A munka nem törlődik, csak 0 férőhellyel vár a táblán, így a felderítők híre nem vész el. Egy új kamra után a hangyák rögtön visszamennek.
- Ami már úton van, még elfér a maradék helyen. Ami mégsem, az a fészekben megromlik, és hulladék lesz.
- A készlet továbbra is egy közös főkönyv, a kamrák a bejárattól mért távolság sorrendjében telnek. Az élelemhordók a legközelebbi nyitott kamrába visznek (`Pantry`).
- Új kolónia legfeljebb 90%-os raktárral indul. Ez csak a nagy létszámú debug-indításokat érinti.

### Adatlap és jelzések

- A szeletben egy kamrára kattintva adatlap nyílik: mire való, mennyi van benne a férőhelyhez képest, nedvesség, meleg, mélység, állapot. Hangyára kattintva a hangyalap nyílik, a kettő közül egyszerre egy látszik. Adata a port új `Chambers` lekérdezése (`ChamberAnswers`).
- A munkamegosztás panelje külön mondja, ha a fiókakamrák zsúfoltak, és ha a fészek telik.
- A mérők magyarázatában új, biztos ok a „Megtelt a készletkamra”, és csak ekkor jön mellé az új készletkamra tanácsa.

### Közben javítva

- Egy új járat átvághatta egy kamra padlóját ott, ahol a fiókakupac van. A dajkák ilyenkor a játék újratöltéséig a már nem létező helyhez indultak. A `ZoneGrowth` most a talaj változásakor újra megkeresi a kamrák helyeit.

## Következmények

- A mentés sémája marad 27: minden férőhely a kamrák méretéből számolódik.
- Egy régi mentésben a korlátnál több élelem is lehet. Az megmarad, de új nem jön, amíg le nem fogy.
- A nyári hét számai (`pnpm balance`) a célsávban maradtak, a kolóniát egy hétig nem fogja a korlát. Gyerekmódban éri el leghamarabb.
- A férőhelyek becslések, a mért nyári hét csúcsaihoz igazítva, nem irodalmi adatok.
- A kamrák melege még mindenhol ugyanaz, az időjárásból. A mélység szerinti meleg az M4-ben jön.

## Elvetett lehetőségek

- **A fiókák mindkét helyet foglalják:** kétszer büntette volna ugyanazt.
- **Puha raktárkorlát (gyorsabb romlás):** nehezebben érthető, és nem ad okot az ásásra.
- **Kamránként külön készlet:** több adat a mentésben, miközben a játékos számára ugyanaz látszik.
