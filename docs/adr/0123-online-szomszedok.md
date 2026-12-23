# ADR-0123: Online szomszédok az MVP után

- **Állapot:** Elfogadva (a tulajdonos döntései, 2026-12-23; részben felülírja: [ADR-0018](0018-mentes-es-idougras.md), [ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md))
- **Dátum:** 2026-12-23

## Kontextus

A tulajdonos online részt szeretne: egy ismerős meghívóval csatlakozhasson, és a két kolónia hasson egymásra, akár támadással is. A játék ma egyjátékos, statikus oldalként fut, szerver nincs, a mentés a böngészőben van és átírható, az idő pedig 20×-ra gyorsítható. Az ADR-0060 rivális kolóniát, az ADR-0018 szervert nem tervezett.

Kedvező adottság, hogy a `domain` tiszta és seedelt, a parancsok és a mentés pedig szerializálhatók.

## Döntés

**Az MVP után az ismerősök kolóniái szomszédok lehetnek, köztük határvidékkel. A kolónia a böngészőben marad; egy kis szerver csak a határról dönt.** A részletek és a lépések: [ONLINE.md](../ONLINE.md).

- **Kapcsolat:** kb. 5 meghívott szomszéd, idegenek nélkül. Eltolva játszható, élő jelenléttel és hírekkel.
- **Tartalom:** felderítés, csere, kölcsön hangyák, közös célok, vita öt határfoltért. Támadni engedély nélkül lehet, szomszédonként naponta egyszer. A fészek, az otthoni készlet és a királynő sosincs veszélyben; a gyerekmód nem támadható és nem támad.
- **Idő:** a határ valós időben jár, az otthoni gyorsítás megmarad.
- **Szerver:** Cloudflare Worker egy Durable Objecttel, a repó `server/` mappájában, csak ingyenes kereten. A csata szabályait a `src/domain/online` tartja, a szerver és a játék ugyanazt használja.
- **Egy út a kolóniába:** minden online hatás a szerver sorszámozott naplójából érkezik, és parancsként lép életbe. A mentés az utolsó sorszámot őrzi.
- **Azonosítás:** becenév és a böngészőben őrzött kulcs, helyreállító kóddal; e-mail, jelszó és szabad szöveg nincs.

## Következmények

- Régi mentés visszaállítása után a napló hiányzó része újra lefut, így visszaállítással nem lehet online veszteséget eltüntetni vagy készletet duplázni.
- A repó először kap szervert: telepítés, kulcs, verzióegyeztetés és adattörlés is kell. Ha a szerver áll vagy betelik a keret, az egyjátékos rész zavartalan.
- A szerver nem látja az egész kolóniát, ezért átírt mentéssel lehet csalni. Ismerősök között ezt elfogadjuk.
- A méretkülönbséget semmi nem egyenlíti ki; az MO-08 méri, elég-e a napi korlát és az egynapos védettség.
- Az MVP tartalma és sorrendje nem változik.

## Elvetett lehetőségek

- **Egy közös erdő két fészekkel:** folyamatosan futó szervert kérne, és a mostani kolóniák nem lennének átvihetők.
- **Csak élőben játszható harc:** ritkán jönne össze, és technikailag a legnehezebb.
- **Rajtaütés az otthoni készletre:** a tulajdonos nem kérte; aki ritkán lép be, sokat veszítene.
- **Teljes kolónia a szerveren:** csalásbiztos, de drága, és megszűnne az offline játék.
- **Supabase:** az ingyenes projekt egy hét tétlenség után leáll, és a szabályokat nehezebb rajta futtatni.
- **E-mailes vagy Google-belépés:** személyes adatot kellene kezelni, gyerekeknél is.
- **Nyilvános ellenfelek és ranglista:** moderálást és szigorú csalásvédelmet kérne.
