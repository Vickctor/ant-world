# ADR-0078: Naptár, évszakok és kerti év

- **Állapot:** Elfogadva (M4-01)
- **Dátum:** 2026-12-17

## Kontextus

Eddig a kertben örök nyár volt. A napszak a gép órájából jött, a nap pedig rögzített, júniusi napon kelt és nyugodott. Az [ADR-0013](0013-evszakok-es-teles.md) óta tudjuk, hogy lesznek évszakok, az [ADR-0034](0034-fejlesztesek-megfigyelesek-es-kerti-ev.md) óta pedig, hogy a valós naptár helyett választható a gyorsabb **kerti év**. Az [ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md) a kerti évet tette alapértelmezéssé. Az M4-01 adja meg az évet: a naptárat, az évszakot, a nappal hosszát, a levegő hőmérsékletét, valamint az évszakos időjárást és élelmet.

A tulajdonos döntései (2026-12-17):

- a kerti évben **egy évszak 10 valós nap**, egy év kb. 40 nap;
- a kerti éves új játék **nyár elején** (június 1-jén) indul;
- kerti évben **a nap a kerti évszak szerint kel és nyugszik**, az óra viszont a játékosé marad;
- **a régi mentések kerti évet kapnak**, a mentés pillanatától, nyár elejétől;
- a lépés **két részre** bomlik: előbb a modell (M4-01), aztán a látvány (M4-01b: paletta, dér, hó, havazás, színszűrő, aranyóra);
- a hó **új időjárás**, a havazás: ilyenkor a hangyák bent maradnak, mint esőben, és a hó nem ázik be (az olvadás az M4-04);
- a HUD-on **„Kora nyár”** a nap mellett, **„18 °C”** az időjárás mellett, a kerti dátum az egér alatti buborékban;
- az évszakos élelem **„élethű legyen, de azért sosem legyen unalmas”**.

## Döntés

- **`SeasonClock`** (`domain/time`): a játék naptára. A játékos naptárát burkolja be: a napszak (`minuteOfDay`) és a nyári időszámítás a játékosé, az év napja (`dayOfYear`) viszont az évé.
  - Kerti évben: kezdőnap + az eredet (`config.calendar.originMs`) óta eltelt napok × 365 / 40.
  - Valós naptárnál: a játékos dátuma.
  - Mindkettőhöz hozzájön a debug eltolás (`world.season.shiftDays`).
  - A `DaySystem`, a megfigyelések és minden, ami eddig a `Calendar`-t kérdezte, ezt kapja; így a nappal hossza az év napját követi.
- **Tiszta függvények** (`domain/time/Season.ts`): évszak, évszakszakasz (kora / közepe / késő), hónap és nap, **léghőmérséklet** (`airTemperatureC`). Ez utóbbi egy éves és egy napi szinuszhullám az időjárás eltolásával: derült 0, borult −1, eső −2,5, aszály +2, kánikula +6, havazás −2 °C. Havazás csak 0,5 °C alatt van.
  - Számok: évi átlag 11 °C, ±11,5 °C, a legmelegebb nap július 19., napi ingás 6–11 °C, a csúcs 15:00-kor (`content/balance/seasons.ts`).
- **Évszakos időjárás:** a `WeatherChain` minden évszakhoz külön átmenettáblát kap (`content/balance/weather.ts`). A nyári tábla a régi, havazás nélkül.
  - Tavasszal több az eső, kánikula és aszály nincs.
  - Ősszel borult és esős idő van, ritka aszály.
  - Télen borult, havas idő van, eső alig: a téli napok kb. harmadán havazik, kb. 4 órás havazásokkal.
  - A lánc a rés idejéből kérdezi az évszakot, ezért élőben és távollétben ugyanaz az idő jön.
- **Havazás** (`snow`): menedék, mint az eső (`shelter`), de nem párolog és nem ázik be. A fészek fiókakamrája havazáskor 17 °C-os (`nestTempC`), a melegítő fejlesztés ilyenkor nem ad hozzá. A krónika is feljegyzi („Havazni kezdett.”, az évszak szűrőjében).
- **Évszakos élelem** (`content/balance/food.ts`): a kert minden évszakban ad, csak mást és kevesebbet.
  - Tavasz: esély 0,65, sok mag, kevés alma.
  - Nyár: a régi, esély 1.
  - Ősz: esély 0,6, sok lehullott alma, több rovar.
  - Tél: esély 0,25. Mézharmat nincs, de van rovar, és több a kekszmorzsa (az ember kertjéből).
- **Mentés:** 43-as séma.
  - `config.calendar` (`garden` vagy `real`, és az eredet).
  - `world.season` (a debug eltolás).
  - A `V42_TO_V43` minden régi mentésnek kerti évet ad, a mentés pillanatától. Mivel az eredet nyár eleje, a régi kertek nyáron folytatódnak.
- **Felület:**
  - HUD: az évszak szakasza a nap mellett, a kerti dátum a buborékban, a léghőmérséklet az időjárás mellett.
  - Az új játék párbeszéde: „Évszakok”, kerti év (alapértelmezés) vagy valós naptár.
  - A debug panel „Évszak” csoportja: dátum, levegő, gombok az évszakok közepére és vissza a valódi dátumra.
- **Debug:**
  - `?debug&date=2027-01-15` eltolja a dátumot (új és mentett játéknál is).
  - `?debug&year=real` új játék valós naptárral.

**Saját döntéseim**, amikről a tulajdonost nem kérdeztük:

- az átmenettáblák és az élelem évszakos számai;
- a hőmérsékletmodell és a számai;
- a havazás 17 °C-os fészke;
- hogy a `GameContainer` alapértelmezése (és így a teszteké és a méréseké) a valós naptár, rögzített júniusi nappal: így a régi tesztek nem változnak; az új játékot az app mindig kerti évvel indítja;
- hogy a debug eltolás a világ állapota (`world.season`), és bekerül az állapot-hashbe, ha nem nulla;
- hogy a debug gombok az évszak közepére (a kezdete + 45 nap) ugranak;
- hogy a fiókák fejlődése egyelőre az időjárásból számolt fészekhőt követi; a talaj hőmérséklete az M4-02.

## Forrás

- Közép-európai (budapesti) éghajlat: a januári középhőmérséklet kb. 0 °C, a júliusi kb. 22 °C, a napi ingás nyáron nagyobb. A számok kerekített becslések.
- A *Lasius niger* hidegben és esőben nem gyűjt; télen a kolónia mélyen, mozdulatlanul telel (ez az M4-02).

**Egyszerűsítés:**

- A tél nem öli meg a kertet: kevés, de mindig van mit hazavinni, hogy a játék ne legyen unalmas.
- A hó nem marad meg a talajon, és nem olvad (látvány az M4-01b, olvadás az M4-04).

## Következmények

- A nap kelte és nyugta télen kb. 8 órás, nyáron kb. 16 órás nappalt ad, kerti évben 40 napos év alatt.
- A kolónia télen még ugyanúgy él, mint nyáron: a hideg lassítása, a telelés és az adagolás az M4-02 és az M4-03.
- A tesztek a valós naptárat egy rögzített júniusi napon használják. A téli viselkedést a forgatókönyv-teszt (`tests/scenario/seasons.test.ts`) a debug dátummal próbálja ki.
