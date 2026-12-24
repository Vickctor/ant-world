# Refaktorálás, 2026-12-24

A teljes kódbázis átnézése és rendbetétele. A játék működése, a mentések formátuma és a felület nem változott.

## Amit az átnézés mutatott

- A rétegek és a méretkorlátok rendben voltak: nem volt futásidejű importkör. A teendő az apróbb ismétlés, a rossz helyen lévő kód, a holt kód és a felesleges újraépítés volt.
- A modell nem szűk keresztmetszet: 300 hangya egy játékperce kb. 140 ms processzoridő, 72 óra távollét kb. 84 ms.
- A kép a GPU-n múlik: a képkocka idejének 79%-a a GPU-ra várás, a saját JavaScriptünk kb. 0,5 ms.

## Ami elkészült

| Terület | Változás |
| --- | --- |
| Modell | Közös rácsgráf (`squareGrid`), közös réshúzás (`drawRng`, 13 másolat helyett), külön állapot-hash (`hashState`); megszűnt a 11 fájlos típuskör |
| Prezenterek, vezérlők | Egy összehasonlítás (`keepSame`) kb. 20 kézzel írt helyett; közös feliratkozás és lezárás, közös hír (`Told`), közös alaposztályok |
| Összeszerelés | A munka helyei és gráfjai az `app`-ból a `domain/labor/places` alá kerültek |
| Felület | Egy adatlap (`InfoCard`) hat helyett; 64 használatlan szöveg és a használatlan stílusok törölve |
| Mentés, eszközök, tesztek | Közös migrációs segéd, közös tesztmentés, szétbontott `tools/assets/cli.ts`; a hálózó worker hibája már látszik a konzolon |

## Mérések

| Mi | Előtte | Utána |
| --- | --- | --- |
| Étel hálója, újraépítés 5 perc alatt (300 hangya) | 11 456 | 47 |
| Levéltetű és tojás hálója, ugyanott | 134 + 134 | 0 + 0 |
| Induló csomag (gzip) | 466 kB | 456 kB (a keret 450) |
| 300 hangya egy játékperce | 142 ms | 149 ms (egy mag 0,01%-ával több) |
| GPU, tisztás közepes minőségen | ≤ 5,00 ms | ≤ 5,22 ms (mérési zajon belül) |

A hálók újraépítése eddig is olcsó volt (összesen 12 ms öt perc alatt), ezért ez a képkockaidőn nem látszik. A kupac növekedésekor a fű anyaga megmarad, így nem kell újrafordítani; ennek a nyereségét nem mértem.

Viselkedés: hat játékhelyzet és a 71 régi mentés állapot-hash-e, pillanatképe és minden prezenter kimenete bitre azonos az eredetivel (4922 ellenőrzött sor).

## Ami maradt

- **GPU:** érdemi gyorsulás csak a rajzolt kép olcsóbbá tételével jön (háromszögek, árnyék, utóeffektek), ez látványdöntés.
- **`PerfGovernor`:** effektváltáskor nem melegíti be az új anyagokat, ez akadást okozhat. Előbb mérni kell.
- **Közeli erdő hálói:** a darabolásuk segíthet a látógúlás kihagyásban. Mérés kell hozzá.
- **Mérőjelenet** (`src/app/spike`): a törlése a tulajdonos döntése (ADR-0119).
- **Régi méretkivételek:** hét függvény a `tests/arch/sizeBaseline.ts` listáján.
- **Balansz:** a `pnpm balance` 37-es seedje az M7 előtt óta hibázik; ehhez a munka nem nyúlt.
