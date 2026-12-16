# ADR-0057: Tetűistálló és napkamra

- **Állapot:** Elfogadva (M3-02b)
- **Dátum:** 2026-12-16

## Kontextus

Az [ADR-0034](0034-fejlesztesek-megfigyelesek-es-kerti-ev.md) két földből épülő fejlesztést ígért az MVP-be: a tetűistállót és a napkamrát. Az M3-01 és az M3-02 óta van hozzájuk föld, ásó hangya és kamra. A tulajdonos döntései (2026-12-16):

- Az istálló az esőtől véd: az eső lemos néhány tetvet a szárról, a burok alól nem.
- A napkamra egy kijelölt helyű lapos kő alatt van. A hangyák maguktól kiássák, ha a játékos elindítja a fejlesztést.

## Döntés

### Közös

- Mindkettő a fejlesztések ívéről indul, és egyszerre továbbra is csak egy fejlesztés készül. Ételbe nem kerülnek: az ár a hangyák munkája (`UpgradeCost.by`: `surplus`, `carrying`, `digging`). A `ProjectWork` csak a `surplus` fajtát lépteti.
- A készültség azt mutatja, mennyi föld van a helyén, nem az eltelt időt.

### Eső és tetűistálló

- Eső idején óránként a tetvek 15%-a vész el (`rainWashPerHour`), egy kétórás záporban kb. 28%. Az `AphidColony` zárt képlettel számol, az `AphidSystem` óránként lép a kert időjárásával, ezért az eredmény nem függ a lépés hosszától.
- Az istálló 60 golyó föld. Amíg épül, az első pitypang tetveihez induló gondozó előbb felvesz egy golyót a kupacról, felviszi a száron, és a burokra teszi (`BarnBuilding`). Távollétben az `AwayWork` ugyanannyi golyót számol, ahány fordulót.
- A félkész burok arányosan véd. Készen az eső veszteségének 90%-át tartja vissza, és a telep 25%-kal több mézharmatot ad.
- A burok alulról felfelé nő, a levél felőli oldalán rés marad, ott járnak be a hangyák, és ott lát be a játékos.
- Feltétele a „Mézharmat” bélyeg.

### Napkamra

- A lapos kő közepe a bejáratétól 44 mm-re van, a metszet síkjában, így a kertben és a szelet tetején is látszik. A helye minden kertben ugyanaz.
- A `SunChamberWorks` a kamrát a játékos kijelölései mögé teszi a sorba. A jelölést törölni nem lehet, és a helyére más kamra nem kerülhet.
- A készültségbe a kamráig vezető járat is beleszámít. Kész akkor lesz, amikor a kamra zónává válik.
- Napos időben 5, szárazságban 4 fokkal melegebb a többinél, más időben ugyanolyan. A dajkák ide viszik a bábokat, kivéve hőhullámban, vagy ha túl száraz. A petéket és a lárvákat nem viszik ide, mert azoknak a nedvesség fontosabb.
- Feltétele „Az első báb” bélyeg.

### Mentés

- 28-as séma: a két új fejlesztés készültsége. A régebbi mentésekben mindkettő 0.

## Következmények

- A kezdő kolónia kb. 9, egy 50 fős kb. 1,5–2, egy 150 fős kb. 1–1,5 óra alatt építi fel az istállót. Óránként 50 hangyánál élőben 38, távollétben 34 golyó jut fel, 150-nél 48 és 64.
- **A napkamra távollétben nem halad**, mert a távolléti ásás az M3-03-ban jön. Addig a fejlesztések helyét is foglalja. A panel kimondja, hogy az ásás áll, amíg a játékos nincs ott. 150 hangyánál, 5% ásóval, rövid mérésből becsülve kb. 3 óra játék.
- Az eső miatt egy esős nyári héten szűkebb a cukor. A `pnpm balance` 37-es magjánál normál és valósághű módban a 63 ránézésből 6 helyett 9-szer üres. A létszám alig változik (158 helyett 156), a többi magnál nincs különbség. A célsáv felső határa ezért 8-ról 10-re nőtt.
- A kő miatt más utakon járnak a hangyák. A `pnpm calibrate` 10 hangyás futásai egyenként 30–80%-kal is eltérhetnek, a kővel és anélkül is (16 mag), mert fél óra alatt kevés forduló jut rájuk. Ezért a 10 hangyás eset három magot ad össze, változatlan 25%-os tűréssel.

## Források

- Az eső hatása: von Berg és mtsai (2008), Bulletin of Entomological Research 98: a búza hajtásáról a tetvek 57%-át, a kalászáról 25%-át verte le.
- Földsátor a tetvek körül: *Formica montana* (Psyche, 1990). **Közvetlen forrást arra, hogy a fekete kertihangya is épít ilyet, nem találtunk.** A játék leírása ezt kimondja.
- Kő alatti fészkek, köztük *Lasius niger*: Fragmenta entomologica (2021). A napsütötte kövek alatt volt a legerősebb a fiókák fejlődése, nyáron a hangyák elköltöztek a forró kövek alól.
- A 15%-os, a 90%-os, a 25%-os és a fokban megadott mértékek becslések.

## Elvetett lehetőségek

- **Az istálló ragadozók ellen véd:** a ragadozók csak az MVP után jönnek.
- **A játékos választ követ a napkamrához:** a kamra csak a metszet síkjában látszik, ezért egy máshol lévő kő alatt a játékos nem látná.
- **A napkamra magától is készül távollétben, idő alapján:** kétféle ásást jelentene, amit az M3-03 úgyis kiváltana.
