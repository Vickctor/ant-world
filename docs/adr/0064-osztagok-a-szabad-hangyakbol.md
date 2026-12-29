# ADR-0064: Osztagok: a kiküldött csapat együtt marad, kijelölhető és irányítható

- **Állapot:** Elfogadva (MS-05b; felülírja: [ADR-0063](0063-gyulekezo-a-szabad-hangyakbol.md) egyetlen, egyórás gyülekezőjét; pontosítja: [ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md))
- **Dátum:** 2026-12-16
- **Módosítja:** [ADR-0159](0159-vadaszok-a-kinti-munkabol.md) (vadászathoz kinti dolgozók is)

## Kontextus

Az MS-05 gyülekezője odament a kijelölt helyre, és onnan a játékosnak nem volt vele több dolga. A tulajdonos szerint ha a csapat odaért, legyen belőle egy osztag, amelyet kijelölve irányítani lehet.

A tulajdonos döntései (2026-12-16):

- egyszerre **legfeljebb három** osztag, mindegyik saját színnel;
- egy osztag addig él, **amíg fel nem oszlatják, vagy véget nem ér az, amire küldték**;
- kijelölés **a kertben kattintva** (egy tagra vagy a zászlóra) **és kártyáról**; a következő kattintás a célja, az Esc megszünteti a kijelölést;
- egy puszta helyen az osztag **ott marad és őrzi**; élelmet csak akkor hord, ha arra küldik;
- esőben és éjjel hazamegy pihenni, de együtt marad.

## Döntés

- **`Squads`** váltja a `RallyCall`-t: legfeljebb három `Squad`, 1–3-as hellyel (ez adja a nevét és a színét), céllal és a tagok azonosítóival. Egy hangya egyszerre egy osztagban lehet. Az egyórás határidő megszűnt.
- **Parancsok:** `FormSquad`, `SendSquad`, `DisbandSquad`. Az új cél azonnal érvényes: az úton lévők megfordulnak, a rakott hangya előbb hazaviszi a terhét.
- **Vége** (`SquadSystem`): elfogyott az élelem, amelyre küldték (`done`), feloszlatták (`disbanded`), vagy nem maradt tagja (`lost`).
- **Pihenés** (`onDuty`): esőben, déli pihenőben és egy jegyzet „maradjatok bent” válasza alatt mindig a fészekben van, éjjel pedig akkor, ha nem éjjel kapta a parancsát. Az éjjel adott parancsot az osztag aznap éjjel végrehajtja (`awake`), a következő éjjel már pihen. Így az este játszó játékos is tudja használni. Az esőben adott parancs az eső után lép életbe.
- **A tagok nem szabadok.** A munkamegosztás a szabadok számából levonja őket (`CrewPlan`, `AssignWorkers`), és a munkák kor szerinti sorrendje átlép rajtuk (`WorkerOrder`). Enélkül egy napokig tartó osztagnál a korosodó tag egy munka helyét foglalná el, és az a munka eggyel kevesebb hangyával menne.
- **Távolléti pár:** az osztag együtt marad, a tagjai dolgozóként esznek, de távollétben nem hordanak; az élelmet a gyűjtők viszik. Ha közben elfogy, az osztag feloszlik. Ez az élőnél óvatosabb becslés: a játékos hiányában az osztag sosem hoz többet, mint amennyit élőben hozna.
- **Kattintás** (`SquadPointer`): egy tag vagy a zászló kijelöl; a kijelölt osztag saját tagjára újra kattintva a hangya kártyája nyílik; kijelölés mellett a kert minden más pontja a cél. Kijelölés nélkül az élelemre kattintás új osztagot tervez.
- **Kép:** zászló és kör a célnál (`SquadFlags`, `MarkerView`), gyűrű minden tag alatt (`SquadRings`, egyetlen rajzolási hívás), kártya a jobb szélen (`SquadPanel`), mindenhol ugyanazzal a színnel és sorszámmal.
- **Mentés:** 31-es séma, `directives.squads`. A `V30_TO_V31` a futó gyülekezőből az 1. osztagot csinálja.

## Következmények

- Az MS-08 és az MS-09 zsákmánya egy osztag célja lesz, az MS-11 pókja ellen pedig egy helyet őrző osztag állítható.
- Egy kedvenc hangya később egy osztag élére állítható (ADR-0060).
- Aki hosszan tart osztagot, annak kevesebb a pihenő tartaléka, és több élelem fogy.
- Ha annyi dolgozó hal meg, hogy a tartalék az osztagok létszáma alá csökken, a munkák egy ideig a beosztottnál kevesebb hangyával mennek; az osztagból a modell nem vesz el.

## Elvetett lehetőségek

- **Egyórás osztag:** a tulajdonos elvetette.
- **Kijelölőkeret:** az egérhúzás a kamerát mozgatja, és három osztagnál nem kell.
- **A frissen küldött osztag magától kijelölve:** a következő kattintás, amellyel a játékos csak körülnézne, véletlenül átirányítaná.
- **Éjjel semmilyen parancsot nem fogad:** télen fél napig használhatatlan volna.
