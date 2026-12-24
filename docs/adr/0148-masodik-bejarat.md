# ADR-0148: Második bejárat

- **Állapot:** Javaslat (a szabályokat és a számokat Claude választotta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-24

## Kontextus

Az M8-04 új kijáratot kér a fészekből. Eddig mindenhol egy bejárat volt: az útkeresésben, a kupacon, az esőben, a lezárásnál és a játékos hangyájánál is.

## Döntés

- **Egy nyilvántartás.** A `domain/nest/NestDoors` tartja a kijáratokat (`Earthworks.doors`). Aki az új kijárattól függ, a `follow`-val iratkozik fel: betöltéskor és átszakadáskor is ugyanaz fut le.
- **Kijelölés:** a szeleten egy oszlop (`MarkEntrance`). Közönséges ásásjel lesz belőle, sorra kerül, és ugyanúgy ássák élőben és távollétben. A jelet arról ismerni fel, hogy eléri a legfelső sort; más jel nem érheti el.
- **Az akna 7,2 cm mély.** Az út a legközelebbi üregből az aljához vezet. Sekély aknával próbáltuk: a felső járatba kötött be, és a legtöbb kamrából nem lett rövidebb az út.
- **Hol nem lehet:** 7 cm-nél közelebb a bejárathoz, a szelet szélén, kőben vagy kövön át, vízben, és ha már van egy.
- **Melyiken járnak:** amelyiken az egész út rövidebb (`nav/doorChoice`), a távolságmezők szerint. Így menet közben nem gondolják meg magukat. Amíg esőben csak a fedett utakon járnak, az első bejáratot használják, mert a tető onnan indul.
- **Kupac:** a föld a közelebbi kijárat köré kerül, és az új lyuk is szabad marad.
- **Eső:** az új aknán is befolyik. A sánc csak az elsőt védi, ezért két bejáratnál a hatása a fele. A lezárás mindkettőt betömi, és a farkaspók bármelyiknél kiváltja az automatikus zárást.
- **74-es séma:** `world.works.secondEntrance`, az akna oszlopa vagy `null`. Második bejárat nélkül a játék ujjlenyomata a régi.

## Következmények

- A második bejárat a szelet vonalán, az elsőtől legfeljebb kb. 14 cm-re nyílhat. A távoli erdőbe nem vezet, oda a raktár és az utak valók.
- Az utak, az őrjárat és a hangya-mód hazavezető nyila az első bejárathoz tartoznak.
- Nem temethető be végleg.
- A kertben a második lyuk rajzolt: a terepnek ott nincs gödre. Közelről a fölé hajló levelek átlátszanak, ahogy az élelem fölött is.
- Lerakat és második bejárat nem kerülhet egymás közelébe.

## Elvetett lehetőségek

- **Kijárat bárhol az erdőben:** a szelet 30 cm széles; azon túl nem látszana, hol ássák.
- **Mindig a célhoz közelebbi kijárat:** a fészek túlsó végéből kerülőre küldte volna a hangyákat.
