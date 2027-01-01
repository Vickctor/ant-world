# ADR-0181: A kamrák beállítása

- **Állapot:** Elfogadva
- **Dátum:** 2027-01-01

## Kontextus

A tulajdonos kérte, hogy kamránként lehessen dönteni a cukorról és a fehérjéről ([ADR-0172](0172-cukorboseg.md)). A cukor folyamatosan érkezik, a fehérje ritkábban; eddig minden készletkamra mindkettőnek ugyanannyi helyet adott.

## Döntés

- **Mit tartsanak itt?** A készletkamra kártyáján: vegyes, csak cukor vagy csak fehérje. A kamrának két fele van, ételenként egy; ha csak egyfélét tart, mindkét felét arra használja, tehát kétszer annyi fér bele.
- **Kihordás:** ami nem odavaló, azt a dolgozók átviszik a többi kamrába, a létszámuk szerinti tempóban (40 dolgozóval kb. öt játékbeli perc egy tele kamra). Addig foglalja a helyet. Ha máshol nincs hely, ott marad, amíg meg nem eszik: a beállítás soha nem vesz el élelmet.
- **Az utolsó kamra** egy ételt nem adhat fel: a gomb letiltva, és megmondja, miért.
- **A hangyák** a zsákmányt a fehérjekamrába, a mézharmatot a cukorkamrába viszik. A kamrában egyetlen nagy halom látszik.

## Következmények

- Új mentési séma (81): `world.chamberPlans`, csak a megváltoztatott kamrákkal. A régi mentések minden kamrája vegyes marad, az állapotuk kivonata sem változik.
- Az élelem továbbra is egyetlen készlet; a kamrák csak a helyet adják. A kihordást ezért szabály számolja, élőben és távollétben ugyanaz, és nem látszik rajta külön hangya.
- A kihordás tempója becslés.

## Elvetett lehetőségek

- **Külön cukor- és fehérjekamra típus:** a beállítás ugyanazt adja új ásás nélkül.
