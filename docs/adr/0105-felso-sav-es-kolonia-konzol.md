# ADR-0105: Felső sáv és kolónia-konzol

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-22 (kiegészítve ugyanaznap, M5-02j: lásd a végén)

## Kontextus

A játék felülete az M2 óta rétegről rétegre nőtt. Bal felül egy papírkártya ült a HUD-dal, alul négy alulról felnyíló lap (Munkamegosztás, Fejlesztések, Építmények, Akciók; [ADR-0047](0047-alulrol-felnyilo-lapok.md), [ADR-0082](0082-akciok-lap-es-esemenyoszlop.md)). Jobb felül egy oszlop állt a kijelölt dolog lapjával és az eseményekkel, bal alul a minitérkép ([ADR-0104](0104-pasztazas-es-minimap.md)). A gyakori parancsokhoz előbb egy lapot kellett kinyitni. A kijelölt hangya, kamra vagy rovar lapja a jobb felső sarokban takarta a hírek egy részét.

A tulajdonos új tervet hozott a felületre („hangyaboly-konzol”, négy képernyő: Erdő, Riadó, Fészek, Fejlesztések). A terv a valós idejű stratégiai játékok alsó konzolját követi: fent egy keskeny sáv, alul egy teljes szélességű konzol, rajta egy hangyaboly.

## Döntés

**Felső sáv** (56 px, sötét kéreg):
- bal oldalt a kolónia neve, a kolónia napja és az évszak;
- középen a Fejlesztések fül (a költhető pontok jelvényével) és az Építmények fül;
- utána az időjárás most és a következő négy óra;
- jobb oldalt az óra, a szünet / 1× / 5× / 20×, a terepnapló könyve (a hírek pöttyével), a némítás és a beállítások.

**Konzol** alul (246 px, talajkép), balról jobbra öt mélyedés:
1. a minitérkép, alatta az Erdő / Fészek váltó;
2. a létszám, a fiókák és az öt mérő (%, mg, hátralévő idő; a buborék kattintásra innen nyílik);
3. a munkamegosztás −/+ gombokkal és a szabad hangyákkal; a „…” nyitja a részleteket (műszak, készletfeltöltés, tetűevés, jelölések lebegő kártyán);
4. a kijelölés panel portréval, adatsorokkal és gombokkal;
5. a 3×3-as parancsrács. Az alsó sorban a három vészhelyzet áll (Mindenki haza, Bejárat lezárása, Fiókák mentése), alattuk az automatikus zárás kapcsolója. Az erdőben a felső sorok: Új osztag, Új út, Új őrhely, Gyűjtsetek itt, Ezt kerüljétek, Kedvenc hangya. A fészekben: Fiókakamra, Készletkamra, Telelőkamra, Több ásó, Jelölés törlése, Új osztag.

**A hangyaboly** (`mound.webp`) a konzol tetején ül. Rajta állnak az osztagok, az őrhelyek és az utak gombjai. Új osztagot csak a parancsrácsról lehet indítani: a boly végén álló második „Új osztag” gomb a tulajdonos kérésére megszűnt (2026-12-23), mert az őröket is szabadnak számolta. Egy gombra kattintva a dolog lapja a kijelölés panelen jelenik meg. Az éppen létrehozott osztag, őrhely vagy út magától is oda kerül.

**A kijelölés panel** rétegei, az első nem üres látszik:
1. egy várakozó eszköz utasítása (jelölés, ásás, őrhely, út, osztag);
2. a jelenetben kattintott dolog lapja (hangya, kamra, rovar, növény, élelem, dolog);
3. a hangyabolyon választott osztag, őrhely vagy út;
4. ha semmi sincs kijelölve, a **kolónia-összefoglaló** a királynő portréjával, a Királynő és a Terepnapló gombbal.

**A jelenet fölött:**
- bal felül a küldetések;
- jobb felül a döntési jegyzet, a kedvencek, a mérő rosszabb szintje és a hírek, alattuk a riadó, a bejárat, az őrség, az utak és az osztagok eseményei;
- középen felül a farkaspók piros szalagja, „Megmutatom” gombbal. Ha a játék emiatt 1×-re lassult, a szalag ezt is kiírja.

**Oldalak:**
- a Fejlesztések egész oldal a sáv alatt: balra a fa, jobbra sötét oszlopban a kijelölt fejlesztés és a „Vissza az erdőbe” gomb;
- az Építmények bal oldali papírkártya; az Építmények fül csak a kártyát nyitja, a nézetet nem váltja;
- a terepnapló lebegő lap; a könyv vagy a J nyitja, a felső sávban nincs külön füle.

**A tulajdonos döntései (2026-12-22):**
- a terv három új eleme a meglévő viselkedésre kötve: a jegyzet „Vadásszanak a hernyóra” lehetősége a meglévő jegyzetválasztás, a „Kedvenc hangya” a kijelölt hangya csillaga, a „Több ásó” az ásók számát emeli eggyel;
- 1366 px alatt a parancsrács feliratai eltűnnek, ikon és billentyű marad;
- a riadó a meglévő lassítást mutatja (`SlowReason 'spider'`);
- a terv rajzoló szkriptjei a `tools/art/console` alá kerülnek.

**Betűk és színek:** Alegreya és Alegreya Sans helyben, a `@fontsource` csomagokból (nem a Google-ről). Az új színek a `tokens.css`-ben (`--bark…`, `--cream…`, `--gauge-…`, `--gold`, `--danger…`), a sáv és a konzol magassága `--top-bar-h` és `--console-h`.

**A kamera középpontja** a sávok által szabadon hagyott rész közepére kerül. A `SceneRoot` a vetítést `setViewOffset`-tel tolja el: (konzol − sáv) / 2 = 95 px. A kattintás és a képernyőre vetített jelek ugyanazt a vetítést használják, így követik. A két magasság a `src/content/screen.ts`-ben is szerepel, a CSS-sel egyezően. A fészekszelet kamerája a szabad részbe illeszti a szeletet (`freeShare`), így az egész szelet a konzol fölött látszik.

A modell és a mentés sémája nem változott. A billentyűk (H, L, M, O, U, G, J, Esc, szóköz, 1–3, WASD) ugyanazt teszik.

## Következmények

- A gyakori parancsok egy kattintásra vannak, lapnyitás nélkül. A kijelölt dolog lapja nem takarja a híreket.
- A konzol a képernyő alsó negyedét elfoglalja. A játék 1366 px szélességtől van megtervezve, az e2e tesztek 1440 × 900-on futnak.
- Az alsó lapok közös komponense (`BottomSheet`), az `ActionsSheet`, a `ColonyHud`, a `ViewSwitch`, a `CrewSection` és a `WeatherForecast` megszűnt. A régi kártyák (osztag, őrhely, út) `PanelCard`-ként a kijelölés panelen élnek tovább, ugyanazokkal a tesztazonosítókkal.
- A minitérkép nem csukható össze, mindig a konzolon van. A `settings.minimapOpen` beállítás megmaradt, de már nem használjuk.
- A régi → új hely teljes listája a PR leírásában van.

## Elvetett lehetőségek

- **A régi lapok megtartása a konzol mellett:** két helyen ugyanaz a parancs, és a konzol mögött a lapok füle nem fér el.
- **Terepnapló fül a felső sávban** (ahogy a terv mutatta): a könyv ikon már nyitja, a tulajdonos szerint duplikátum lett volna.
- **A kamera eltolása a kamera-rigekben:** minden rignek külön kellett volna számolnia vele. A vetítés eltolása egy helyen elintézi, és a kattintás is követi.

## Kiegészítés (M5-02j, 2026-12-22)

A tulajdonos az élő változat kipróbálása után ezeket kérte. Ahol eltér a fentiektől, ez érvényes.

- **Alacsony talajszegély a nagy hangyaboly helyett.** A teljes szélességre nyújtott boly 2560 px-en kb. 230 px-t takart el az erdőből. Most egy ismétlődő, minden szélességen ugyanolyan alacsony szegély (`crest.webp`) ül a konzolon, közepén egy kis bollyal (`hill.webp`). Mindkettőt a `tools/art/console/crest.py` vágja ki az eredeti képből.
- **A lapok gombjai a konzol jobb végén**, a parancsrács fölött (`ConsoleDock`): Fejlesztések (a pontok számával), Építmények, Terepnapló (könyv ikon, a hírek pöttyével) és Kedvencek. A felső sávból ezek és a könyv ikon is kikerültek.
- **A kedvencek a kijelölés panel saját lapján**, nem a hírek fölött. Üresen azt írja ki, hogyan lehet valakit kedvencnek jelölni.
- **Egységes kijelölés panel.** Legfeljebb 660 px széles. Minden lap bal szélén portré vagy ikon áll (`IconWell`). Az eszközök utasításai közös kártyát kaptak (`PromptCard`): ikon, cím, teendő, „Mégse (Esc)”.
- **Kolónia-összefoglaló** sávval és három számmal (kint, dajka, pihen). A Terepnapló gomb innen kikerült, mert lent külön gombja van.
- A konzol paneljei együtt legfeljebb 1780 px szélesek (`--console-w`), ennél szélesebb képernyőn középen állnak.

## Kiegészítés (M5-02k, 2026-12-23)

A tulajdonos 13 colos képernyőn (kb. 1440 × 700 px-es ablakban) játszva jelezte, hogy a konzol túl sokat takar.

- **Alacsony ablakban minden vékonyabb.** 860 px ablakmagasságig a felső sáv 56 helyett 44, a konzol 246 helyett 180 px. A gombsor 48 helyett 36 px, a talajszegély alacsonyabb, a kis boly eltűnik, a küldetések kártyája kisebb. 700 px-es ablakban a jelenetnek így 398 helyett 476 px marad.
- **Semmi nem tűnik el:** minden mérő, munka és parancs a helyén marad, kisebb sorokkal és betűkkel.
- A határ és a méretek a `src/content/screen.ts`-ben (`LOW_SCREEN`) és a stíluslapokban vannak. A `tests/content/screen.test.ts` őrzi, hogy egyezzenek. A kamera közepe a mindenkori szabad rész közepére kerül.
- Magasabb ablakban semmi nem változott.
