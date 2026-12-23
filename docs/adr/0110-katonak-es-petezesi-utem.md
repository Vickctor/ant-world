# ADR-0110: A játékos irányt ad a petézésnek és a katonák nevelésének

- **Állapot:** Elfogadva (a tulajdonos döntései, 2026-12-22); a számok becslések, a lépésekben hangoljuk őket
- **Dátum:** 2026-12-22

## Kontextus

A tulajdonos stratégiai döntést szeretne a fiasításba: a kolónia neveljen katonát vagy dolgozót, ha ő azt kéri. Nem darabszámot akar megadni: az eredmény a kolóniától függjön, és az is rendben van, ha napokba telik.

Az [ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md) szerint külön katonakaszt nincs, mert a fekete kertihangyának sincs: a bőven etetett lárvákból nagyobb dolgozók kelnek. Ez volt az M8-01 terve. A petézés (`QueenLaying`) és a lárvák etetése (`BroodDevelopment`) ma teljesen magától megy; a „Bőven etetett lárvák” fejlesztés minden új dolgozót egyformán növel.

## Döntés

Az M8-01 előrejön, közvetlenül az M7-03b után, két lépésben. A játékos két irányt ad, a többit a kolónia dönti el.

**Petézés üteme (M8-01a).** Visszafogott, szokásos vagy bőséges; fejlesztés nélkül is állítható.

- Az ütem egy újabb tényező a petézés szorzatában (becslés: 0,6 / 1 / 1,4). A hideg, az éhség, a zsúfoltság és a dajkák terhelése ugyanúgy fékezi.
- A bőséges ütemnél a dajkák minden többletpetéért külön etetik a királynőt (becslés: 0,03 mg cukor és 0,02 mg fehérje petenként). Ha erre nincs készlet, csak annyival petézik többet, amennyire jut. A nagyobb ár a több lárva: egy lárva kb. 0,45 mg fehérjéből nő fel.
- Az irányt a `Rearing` tartja a `Colony`-ban, a `SetLayingPace` parancs állítja, a mentésben a `world.colony.rearing` (55-ös séma). A szokásos ütem hash-e a régi.
- Az alapérték a szokásos, ami pontosan a mai petézés. Régi mentés így folytatódik.

**Katonák nevelése (M8-01b).** Csak dolgozók, néhány katona vagy sok katona; addig érvényes, amíg át nem állítják.

- **Mi a katona:** nagy dolgozó, a kasztja `worker` marad, külön jelöléssel. A játékban katonának hívjuk, a kártyája elmondja, hogy ennél a fajnál a nagy dolgozók töltik be ezt a szerepet.
- **Mikor dől el:** a lárvakor közepén. Az irány a lárvák legfeljebb mekkora részét engedi, a tényleges számot a fehérje és a dajkák gondozása adja. Ha ezek hiányoznak, dolgozó lesz belőlük. A petékről és a bábokról már nem lehet dönteni.
- **Idő:** a katonalárva tovább nő (becslés: 18 helyett 26 biológiai nap), így petétől kb. 3–3,5 valós nap 1×-es sebességnél. A már meglévő fiatal lárvákból hamarabb lesz katona.
- **Ár:** kb. kétszer annyi fehérje a felneveléséhez, és felnőttként is többet eszik.
- **Erő:** vadászatban, a pók ellen és az őrségben két dolgozónak számít, és ritkábban sérül meg.
- **Munka:** dolgozik, mint a többi, és többet cipel. Osztagba és őrségbe elsőként megy.
- **Fejlesztés:** új „Katonanevelés” csomópont a Királynő és fiókák ágon, a „Bőven etetett lárvák” után, 30 dolgozótól, három szinttel. A szint a katonának szánható lárvák legnagyobb arányát emeli.

**Felület.** Mindkét beállítás a királynő lapján van, a kolónia konzoljáról egy kattintásra. A lap becslést mutat: hány katona nevelődik, mikor kel ki az első, és ha kevesebb lesz a kértnél, mi hiányzik hozzá.

**Szabályok.** Mindkét irány szerializálható `Command`. Távollétben ugyanaz a szabály fut, mint élőben. A séma mindkét lépésben eggyel nő, migrációval és mentésmintával.

## Mérés (M8-01a)

Egy nyári hét módonként, 11-es és 23-as seeddel. A cellákban a 7. napi hangya + fióka:

| Mód | Visszafogott | Szokásos | Bőséges |
| --- | --- | --- | --- |
| Gyerek | 159+138, 178+125 | 177+144, 178+144 | 166+149, 172+150 |
| Normál | 108+112, 77+121 | 118+143, 81+123 | 116+151, 81+132 |
| Valósághű | 98+100, 70+112 | 104+139, 81+125 | 105+149, 78+133 |

- Egyik készlet sem fogyott ki egyszer sem.
- Az első hétben a hatás főleg a fiókákon látszik. A bőséges ütem előnyét a dajkák terhelése és a kamrák zsúfoltsága hamar visszafogja: tartósan akkor éri meg, ha van elég dajka és fiókakamra.

## Megvalósítás és mérés (M8-01b)

- **Számok** (`src/content/balance/soldiers.ts`, becslések): a lárvák legfeljebb 20, 35, majd 50%-ából lesz katona; a „néhány” ennek a 40%-a. 60%-os fehérjemérő és 90%-os gondozás alatt arányosan kevesebb. A felnőtt katona 1,4-szer annyit eszik, 1,3-szer annyit visz, és feleakkora eséllyel sérül meg.
- **Töredék:** a kis lárvacsoportok törtrésze megmarad (`soldierCredit`), így élőben és távollétben ugyanannyi katona lesz.
- **Látvány:** a katona a dolgozó modellje 25%-kal hosszabban, külön fejforma nélkül, mert ennek a fajnak nincs nagyfejű kasztja. A lárvája és a bábja is ennyivel nagyobb.
- **Erő:** az osztag, a vadászat becslése és az őrhely erőt számol. Az őrségben szabad katona lép a dolgozó őr helyére.

Egy nyári hét a fejlesztés 3. szintjével, 11-es és 23-as seeddel. A cellákban a 7. napi hangya (ebből katona):

| Mód | Csak dolgozók | Sok katona | Sok katona, bőséges petézés |
| --- | --- | --- | --- |
| Gyerek | 177, 178 | 141 (36), 146 (38) | 138 (28), 149 (37) |
| Normál | 118, 81 | 96 (15), 71 (2) | 96 (13), 64 (0) |
| Valósághű | 104, 81 | 87 (16), 63 (2) | 91 (13), 61 (0) |

Egyik készlet sem fogyott ki egyszer sem. Az ár a kisebb létszám: a katonák lassabban nőnek, és több fehérjét esznek.

## Következmények

- A fehérje valódi választás lesz: több pete, több katona vagy fejlesztés.
- A túl sok katona és a bőséges petézés együtt éhínséget okozhat; a `pnpm balance` mindhárom módban méri a szélső beállításokat is.
- Az osztagok és az őrhelyek ereje eddig a létszám volt. A pók elűzéséhez kért 8 hangya, a vadászat becslése és a felület szövegei ezután erőt számolnak.
- A szárnyasok nevelése (M6-01) ugyanerre a lárvadöntésre épülhet.
- A katonának látszania kell: a példányonkénti méret megvan, a nagyobb fejről az M8-01b lemondott (lásd fent).

## Elvetett lehetőségek

- **Külön katonakaszt saját modellel:** látványosabb, de ennél a fajnál nem valósághű, és új Blender-modell kell hozzá.
- **Darabszám megadása:** a tulajdonos kifejezetten nem ezt kérte; a kolónia döntése eltűnne.
- **Egyszeri „neveljetek katonákat” kérés:** az állandó irány ugyanezt adja kevesebb szabállyal.
- **A petézés szüneteltetése:** könnyű elfelejteni visszakapcsolni, és hetek múlva elfogy a kolónia.
- **A katona csak őrködik és pihen:** a tulajdonos azt kérte, hogy dolgozzon, mint a többi.
