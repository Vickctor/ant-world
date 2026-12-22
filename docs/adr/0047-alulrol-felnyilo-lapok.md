# ADR-0047: A munkamegosztás és a terepnapló alulról felnyíló lap

- **Állapot:** Felülírva: [ADR-0105](0105-felso-sav-es-kolonia-konzol.md) (eredetileg elfogadva az M2-07h-ban)
- **Dátum:** 2026-12-15

## Kontextus

A kolónia panelje eddig egy „Irányítás” gombból nyílt a bal alsó sarokban, lebegő kártyaként. A terepnapló középre nyílt, sötétített háttér előtt, és a játékot eltakarta. A tulajdonos kérése: „a munkamegosztás, terepnapló alulról felnyíló lapok legyenek, és rejtett állapotban csak a fejléc látszódjon, kattintásra felússzon”.

## Döntés

- **Közös alsó lap** (`ui/components/BottomSheet`): becsukva csak a füle látszik a képernyő alsó szélén, a címmel és egy kis nyíllal. A fülre kattintva a lap felúszik, újabb kattintásra visszacsúszik. A csúszás 260 ms; ha a rendszer kevesebb mozgást kér, nincs csúszás.
- **Két lap egymás mellett** a bal alsó részen: balra a **Munkamegosztás** (19 rem széles), mellette a **Terepnapló** (legfeljebb 32 rem, kb. 30 rem magas). Becsukva a fül csak a címnyi széles. A tulajdonos kérésére módosítva (M2-07i): eredetileg 44 rem széles volt, és becsukva is a nyitott szélességet foglalta. A jobb alsó sarokban a nézetváltó gomb szabadon marad. A két lap egymástól függetlenül nyílik, egyszerre is nyitva lehet.
- **A terepnapló** nem takarja el a játékot: nincs sötétített háttér, a kert látszik és kattintható. A HUD könyv-gombja, a J billentyű és az Esc ugyanúgy működik, mint eddig. Az új bélyeg vagy megfigyelés pöttye a lap fülén is megjelenik. Új távolléti összefoglaló magától felnyitja.
- **A munkamegosztás** fülének címe piros, amíg egy döntési jegyzet eltolása tart (eddig az „Irányítás” gomb jelezte). Becsukáskor a jelölőeszköz leteszi magát, mint eddig a bezárásnál.
- **Becsukva a lap tartalma nem rajzolódik ki** (a csúszás végéig még igen). Így a becsukott napló nem jelöl olvasottnak semmit, és a prezenterek sem dolgoznak feleslegesen.
- A magasság nincs kiszámolva: a lap teste egyetlen rácssor, amely 0fr és 1fr között csúszik, így a lap akkora, amekkora a tartalma. A napló oszlopa legfeljebb 36 rem magas, és a lapjai görgethetők.

## Következmények

- A kert mindig látszik. A két lap füle mindig kéznél van, külön gomb nélkül.
- A kolónia vége oldal (`ColonyClosingPage`) és a mentések oldala továbbra is középre nyíló lap, mert azok egyszeri, döntést kérő oldalak.
- Keskeny ablakban (kb. 1000 px alatt) a két lap együtt szűkebb; a napló lapja zsugorodik, a munkamegosztás nem. Asztali böngészőre ez elég; telefonos elrendezés nincs a tervben.

## Elvetett lehetőségek

- **Teljes szélességű, egyetlen alsó sáv két füllel:** a kert közepét is eltakarná, és a két tartalom nem lehetne egyszerre nyitva.
- **A napló sötétített háttere megmarad:** pont azt takarná el, amit a tulajdonos látni akar.
- **A csúszás `transform`-mal, mért magassággal:** több kód, és a tartalom változásakor újra kellene mérni.
