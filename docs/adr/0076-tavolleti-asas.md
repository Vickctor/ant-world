# ADR-0076: Távolléti ásás

- **Állapot:** Elfogadva (M3-03)
- **Dátum:** 2026-12-17

## Kontextus

Az M3-01 óta ([ADR-0053](0053-asas-a-kijelolt-helyen.md)) a hangyák a játékos kijelölte helyeket ássák, golyónként, de csak élőben. Távollétben a hely nem haladt, és így a napkamra ásása sem ([ADR-0057](0057-tetuistallo-es-napkamra.md)). Pedig a valós tempó lassú: egy kamra 1–2 nap. A játékos nagyrészt nincs ott, így az ásás az idő nagy részében állt. Ez a lépés a távolléti párt adja meg ([ADR-0033](0033-tavollet-szaballyal-meretkorlat-es-a-hurok-maradeka.md), [ADR-0037](0037-tavollet-visszajatszas-es-atereszto-munka.md)).

A tulajdonos döntései (2026-12-17):

- a temp **ugyanaz, mint élőben**, a `pnpm calibrate` méri össze az élő hangyákkal;
- az alak **pontosan ugyanolyan**: ugyanaz a front, ugyanaz a sorrend;
- **esőben, déli pihenőben és lezárt bejáratnál nem ásnak**, mint élőben;
- a távolléti összefoglaló **megnevezi a kész kamrát**, és **számmal megmondja a kihordott földet**;
- a föld **ott hull a kupacra, ahová élőben** (seedelt húzással);
- visszatéréskor **az ásók a fronton állnak**;
- az életút **új tettet** kap: a kihordott földgolyókat, élőben és távollétben is.

## Döntés

- **`AwayDigging`** (`domain/labor/away`):
  - Lépésenként annyi golyót visz ki, amennyit `ásók × idő × hatékonyság ÷ körút` ad. A golyónál kisebb maradék a következő lépésre marad.
  - A golyókat ugyanabból a frontból veszi, mint élőben (`DigSite`, a `DigPlan`), a legjobbtól kezdve. Annyi voxelre osztja őket, ahány ásó van, ahogy élőben is mindegyik egy szabad voxelt választ.
  - Minden golyó a `WorldOps.dig`-en át jön ki, és a `WorldOps.deposit`-on át esik a kupacra. A kupac celláját az `npc` folyamból húzza, abból a gyűrűből, ahová élőben is viszik.
  - Ha a hely elfogyott, a maradékot nem viszi tovább; ha a föld nem jön ki, nem halmozza.
- **Körút** (`AwayTrips.digMs`): a front voxelétől a bejáratig az út lefelé és oldalra számolva, a kerülővel, aztán ki a kupac gyűrűjének közepéig. Kifelé terhelten, vissza üresen, plusz a kifejtés (12 s) és a lerakás (2 s). Az ásó az egész út alatt tartja a helyét, mint élőben.
- **Beosztás:** az `AwayRoster` a `dig` munkát most már kiosztja (mindig 1-es pontszám, a helyei szerint), a `AwayWork` pedig az `AwayDigging`-nek adja. Esőben, déli pihenőben és lezárt bejáratnál a beosztási terv senkit nem küld ki, így ásó sincs.
- **Visszatérés** (`AgentReseater`): az ásókat a front voxelei mellé teszi, a legjobbtól kezdve. Onnan döntenek újra, és ásnak tovább.
- **Életút:** új tett a `pellets` (`LIFE_DEEDS`). Élőben a `Digging` írja, amikor a golyó a kupacra kerül; távollétben a `DeedTally` osztja szét az ásók között. A hangya lapján „Kihordott földgolyó” sor.
- **Összefoglaló:** a `DigMarkDone` esemény most megmondja, mi készült el (a kamra rendeltetése, vagy `null` a sima helynél). A `DigPlan.retireDone` helyenként egyszer szól. Az `AbsenceRecord` két új mezője: `dug` (sorrendben) és `soilMm3` (a `WorkTally`-ból). Mondatok: „Elkészült: 1 fiókakamra.” és „Az ásók … mm³ földet hordtak ki a kupacra.”
- **Kalibráció:** a `pnpm calibrate` külön futásokban méri az ásást: kijelölt hely, 50–300 dolgozó, három seed. Az első mérésben a modell 17%-kal kevesebbet ásott ki az élő hangyáknál, ezért `efficiency.dig = 1,21`. Utána 9 esetben 0,96–1,04.
- **Mentés:** 41-es séma. Az életút `pellets` mezője, az utolsó összefoglaló `dug` és `soilMm3` mezője. A `V40_TO_V41` 0-t, üres listát és 0-t ad.

**Saját döntéseim**, amikről a tulajdonost nem kérdeztük:

- a körút modellje (lefelé és oldalra, kerülővel) és a hatékonyság;
- hogy a sima kijelölt hely az összefoglalóban „kijelölt hely”-ként szerepel;
- hogy a föld a köbmilliméterben szerepel, nem golyóban.

## Forrás

- A golyó mérete, a kifejtés ideje és a valós tempó az [ADR-0053](0053-asas-a-kijelolt-helyen.md) forrásaiból és becsléseiből jön; ez a lépés nem vezet be új biológiai számot.

**Egyszerűsítések:**

- **Más kalibráció:** az ásást a kalibráció külön futásban méri. Egy új munka az élő játékban megváltoztatja, melyik élelmet találják meg először a felderítők, és ez egy-egy seednél nagyon elviszi az élelem arányát (két seednél 1,5-ös és 2,2-es arányt mértünk). Ez a szórás nem az ásásból jön: ha a kupac nem nő, a különbség megmarad, és egy próbán meg is fordult. Ezért az élelem futásai változatlanok maradtak, és a számaik egyeznek a korábbiakkal.
- **Esemény és összefoglaló:** a felzárkózás eseményei az összefoglalóba mennek, nem a nézetekbe. Ezért a „Kész a hely” hír a felzárkózás után nem jelenik meg; az összefoglaló mondja ki.

## Mérés

`pnpm calibrate`: az élelem 10 esete változatlan (átlag 1,04), az ásás 9 esete 0,96–1,04 között.

## Következmények

- A kijelölt helyek és a napkamra távollétben is haladnak, valós tempóban.
- Az M3-04 (indulás érintetlen talajból) erre épít: az első kamrát a kolónia távollétben is ássa.
- Az M4 téli ásása ugyanezt a távolléti ásást használja.
