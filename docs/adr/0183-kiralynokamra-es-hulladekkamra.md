# ADR-0183: Királynőkamra és hulladékkamra

- **Állapot:** Elfogadva
- **Dátum:** 2027-01-01

## Kontextus

A királynő magától járja a kamrákat ([ADR-0165](0165-a-kiralyno-panelje.md)), a hulladék pedig az élelem mellett hever, amíg ki nem viszik. A „Föld alatti szemétlerakó” fejlesztés külön kamráról beszélt, de a fészekben nem látszott semmi belőle.

## Döntés

- **Királynőkamra:** ha van ilyen és száraz, a királynő ott marad. Beázáskor, kimentéskor és télen ugyanúgy elmegy, mint eddig. Ha nincs, továbbra is járkál. Ez kiegészíti az ADR-0165-öt: alapból a királynő dönt, de a játékos kijelölhet neki helyet.
- **Hulladékkamra:** a dolgozók oda hordják a hulladékot az élelem mellől, és a takarítók onnan viszik ki. Ami ott van, attól nem penészedik az élelem. A penész maga az élelem mellett marad.
- **A hulladékkamrát a „Föld alatti szemétlerakó” első szintje nyitja meg**, ahogy a kincskamrát is a saját fejlesztése. A fejlesztés eddigi hatása (a hulladék kevésbé rontja a tisztaságot) kamra nélkül is megmarad, így egyetlen kolónia sem veszít vele.
- A hulladékkamrában nem lehet telelni, és fiókát sem mentenek oda. A királynő csak akkor megy be, ha máshol nincs száraz hely.

## Következmények

- Új mentési séma (83): `colony.waste.apartMg` az elkülönített hulladék. Régi mentésben 0.
- Új szabály: `WasteSorting`. Élőben és távollétben ugyanaz, a hordást külön hangya nem mutatja.
- A kamrák zárját a `chamberLock.ts` írja le egy helyen.
- A *Lasius niger* fészkében nem ismerünk forrást külön királynő- vagy hulladékkamrára: ez a játék egyszerűsítése. A hulladék elkülönítését egy rokon fajnál írták le (Hart és Ratnieks, 2001). A hordás üteme becslés.

## Elvetett lehetőségek

- **Zár nélküli hulladékkamra:** a fejlesztésnek nem maradna értelme.
- **A fejlesztés hatása csak kiásott kamrával:** akinek már megvan, elveszítené, amiért fizetett.
