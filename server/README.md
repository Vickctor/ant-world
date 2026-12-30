# Mentésszerver

A titkosított kolóniamentéseket őrzi, hogy ugyanaz a játék több eszközön is folytatható legyen ([ADR-0164](../docs/adr/0164-felhomentes-sajat-tarhelyen.md)). PHP 8.2+ és MySQL vagy MariaDB kell hozzá; Composer, cron és állandóan futó program nem.

## Telepítés

1. Hozz létre a tárhelyen egy üres adatbázist és hozzá felhasználót.
2. Hozz létre egy aldomaint HTTPS-sel (a címét ne írd bele a repóba, mert az nyilvános).
3. Csomagold ki a zipet az aldomain mappájába. Ha beállítható, a webgyökér a `public` mappa legyen; ha nem, a mellékelt `.htaccess` ugyanezt elintézi.
4. Másold le a `config.example.php`-t `config.php` néven, és töltsd ki. Az `admin_key` legalább 24 véletlen karakter; jelszókezelővel generáld, és ott is őrizd.
5. Nyisd meg az `/admin` oldalt, lépj be a kulccsal, és kattints a „Táblák létrehozása” gombra.
6. Ellenőrizd, hogy a `/config.php` és a `/storage/` **nem** nyílik meg a böngészőben.

**Frissítés:** csomagold ki az új zipet a régire (a `config.php` és a `storage` tartalma megmarad), majd nyisd meg az `/admin` oldalt. Ha kell, felajánlja a táblák frissítését.

**Biztonsági mentés:** az adatbázis `antworld_` táblái és a `storage` mappa együtt.

## Felépítés

| Mappa | Szerep |
| --- | --- |
| `public/` | Az egyetlen kívülről elérhető mappa; minden kérés az `index.php`-ba fut |
| `src/Controller` | Kérésből hívás: ki kérdez, mit kér |
| `src/Model` | Adatok, visszautasítások, a tárolók interfészei; nem tud a HTTP-ről |
| `src/Service` | Szabályok: meghívó, játékjog, mentés, megőrzés, takarítás |
| `src/Infrastructure` | Az interfészek megvalósítása: SQL és fájlok |
| `src/View` | JSON-válaszok és az admin oldal sablonjai (magyar szöveggel) |
| `src/Application.php` | Az összeszerelés és az útvonalak |

## API

A `Authorization: Bearer <43 karakter>` a tárolót, az `X-Device: <32 hexa>` az eszközt azonosítja. Minden JSON-válaszban ott a szerver ideje (`now`).

| Hívás | Mit csinál |
| --- | --- |
| `GET /v1/health` | Él-e a szerver |
| `POST /v1/vault` `{invite}` | Tároló nyitása meghívóval; ismételve ugyanazt adja |
| `GET /v1/vault` | A legfrissebb mentés adatai, és hogy játszik-e más eszköz |
| `DELETE /v1/vault` | Minden adat törlése |
| `POST /v1/lease` `{take}` | Játékjog kérése, `take: true` esetén átvétele; 12 percig él, a feltöltés megújítja |
| `DELETE /v1/lease` | A játékjog visszaadása |
| `PUT /v1/saves` | Feltöltés: `X-Base-Revision`, `X-Saved-At`, ütközésnél `X-Pin-Base: 1` |
| `GET /v1/saves`, `GET /v1/saves/{n}` | A megőrzött mentések listája, illetve egy mentés |

Hibakódok: `bad-invite` (403), `no-such-vault` (401), `newer-save` (409), `playing-elsewhere` (423), `too-often` (429), `too-large` (413), `incomplete` (400).

## Tesztek

`pnpm server:test` (PHP és Composer kell hozzá). Alapból SQLite-on fut; valódi MySQL-hez az `ANTWORLD_TEST_DSN`, `ANTWORLD_TEST_USER` és `ANTWORLD_TEST_PASSWORD` változó kell. A tesztek az ottani `antworld_` táblákat eldobják, ezért **soha ne az éles adatbázist add meg**.
