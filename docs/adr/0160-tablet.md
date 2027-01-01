# ADR-0160: Tablet, fektetve

- **Állapot:** Elfogadva (a tulajdonos válaszai; a méretek Claude javaslatai)
- **Dátum:** 2026-12-29

## Kontextus

A játék egérre és billentyűzetre készült, 1366 px szélességtől. Tableten nem lehetett közelíteni és forgatni, 1180 px alatt a kijelölés panel olvashatatlanra nyomódott, a gombok ujjnak kicsik voltak, a rámutatásra megjelenő súgók nem látszottak, és a hang sem indult el.

## Döntés

- **iPad és Android, csak fektetve**, 1024 px szélességtől. Állítva egy kártya kéri, hogy fordítsd el.
- **Mi számít tabletnek:** amit a böngésző ujjal kezeltnek mond (`pointer: coarse`), nem a szélesség. Asztali gépen és érintős laptopon a felület nem változik.
- **Kamera:** egy ujj pásztáz és koppint; két ujj széthúzva közelít, elfordítva forgat, egymás mellett húzva dönt és forgat. Az első mozdulat dönti el, melyik, így közelítés közben nem billen a kép. Út rajzolása vagy ásás közben egy ujj rajzol, kettő a képet mozgatja; a második ujj a félbehagyott vonalat eldobja.
- **Konzol:** a munkamegosztás és a kijelölés közös helyen, két füllel. Új kijelölés vagy eszköz magától előre jön, utána a munka visszatér. A munkák csempék, a −/+ nyomva tartva ismétel.
- **Súgó:** gombon hosszú nyomásra, máshol koppintásra; a hosszan nyomott gomb nem sül el.
- **A terepnapló, az Építmények és a munkamegosztás részletei** a konzolt is takarják, mert fölötte nincs elég hely.
- **Hangya-mód tableten nincs**, a gombja nem látszik. Az ezt pótló lépést (M8-17) a tulajdonos 2027-01-01-jén elvetette.
- **Kép:** a szintet az első indulás mérése adja, mint eddig (ADR-0150). Az „egyszerű” szint tableten legfeljebb 1,5-szeres felbontású és 2 millió képpontos (becslés); ha sok, a `PerfGovernor` visszavesz.

## Következmények

- A sávok magasságának harmadik párja van (`TOUCH_SCREEN` és `tokens.css`), teszt őrzi az egyezést.
- Új kezelőfelületnek ujjal is működnie kell: rámutatás nélkül, legalább kb. 34 px széles gombokkal. A `tests/e2e/tablet.spec.ts` a konzolon ezt méri.

## Elvetett lehetőségek

- **Állítva is:** a konzol két sorba törne, és alig maradna erdő.
- **Kétsoros konzol fektetve:** minden egyszerre látszana, de az erdő rovására.
- **Szélesség szerinti váltás:** a kis asztali ablakot is átrendezné.
