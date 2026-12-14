# ADR-0013: Évszakok a valós naptár szerint, telelés és dátumfüggő kezdés

- **Állapot:** Elfogadva (a választható kerti évvel kiegészíti: [ADR-0034](0034-fejlesztesek-megfigyelesek-es-kerti-ev.md))
- **Dátum:** 2026-12-13

## Kontextus

A játék valós időben telik ([ADR-0002](0002-ido-modell.md)), és a napszak eddig is a gép óráját követte. A szabadtéri színtérben ([ADR-0011](0011-szabadteri-szinter.md)) természetes kérdés lett az évszak. Egy valódi fekete kertihangya-kolónia ősztől tavaszig telel, a nászrepülés nyár végén van.

A tulajdonos döntései:

- az évszak a valós naptárt kövesse;
- a tél ne legyen üresjárat, legyen tennivaló;
- a kezdés is szigorúan a dátumhoz igazodjon;
- télen indulva ne csak a királynő legyen meg, hanem néhány dolgozó is.

## Döntés

**Naptár.**
- A `Calendar` port a napszak mellett az év napját is megadja (északi félteke, Magyarország).
- A `SeasonModel` ebből folytonos paramétereket számol:
  - nappalhossz;
  - napmagasság;
  - havi középhőmérséklet és napi ingás;
  - az időjárás- és élelemesélyek évszakos súlyai.
- A domain továbbra sem olvassa az órát.

**Talajhőmérséklet.**
- Zárt képlet a mélység és az idő függvényében: a felszíni hőhullám a mélységgel exponenciálisan csillapodik és késik. Ez lépésméret-független, és nem kell hozzá mezőt léptetni.
- Az időjárás (napos, borult, fagyhullám) eltolja a felszíni értéket.

**Telelés.**
- A hőmérséklet hat:
  - a hangyák aktivitására (Q10-szerű lassulás, egy küszöb alatt dermedtség);
  - a fiókák fejlődésére (télen nyugalmi állapot);
  - a királynő petézésére;
  - a fogyasztásra.
- A telelés hőmérséklet-vezérelt, nem dátum-vezérelt, ezért egy enyhe téli napon néhány hangya kimozdulhat.

**Téli tennivalók:**
- **Fészekklíma:** telelőkamra kijelölése mélyen; a kolónia oda költözteti a királynőt és a fiókákat; a bejárat lezárása; a nedvesség figyelése (túl nedves fészekben penész, túl szárazban kiszáradás).
- **Tartalékgazdálkodás:** az adagolás szintje dönt a fogyasztás és a kockázat között.
- **Téli ásás:** a kolónia mélyebbre ás és átrendezi a kamrákat, a jelölések szerint.
- **Téli események:** olvadásos napok, fagyhullám, beszivárgó olvadékvíz, penészfolt.

**Kezdés a dátum szerint:**

| Új játék indítása | Induló állapot |
| --- | --- |
| Nyár vége (nászrepülés ideje) | A megtermékenyített királynő leszáll, lehullatja a szárnyait, beássa magát. Utána vezetett, gyorsított alapítás (kb. 15–20 perc, `bioScale` ≈ 200) az első dolgozókig. |
| Ősz és tél | Kis, telelő kolónia: a királynő, 5–8 kis első generációs dolgozó és néhány lárva egy kis fészekben. Rögtön a téli tennivalókkal folytatódik. |
| Tavasz és kora nyár | Ugyanez a kis kolónia ébredéskor; a királynő újra petézik. |

A pontos határokat és a dolgozók számát a kiegyensúlyozás állítja be. A vezetett bevezető a kezdő évszakhoz igazodik.

**A királynő halála:** csak valósághű módban következhet be (például egy rossz telelés után). Gyerek- és normál módban a királynő legfeljebb legyengül.

**Látvány:**
- az MVP-ben évszakos színváltás (tavaszi virágok, nyári zöld, őszi sárga lomb és lehullott levelek) és hó-, illetve dérréteg;
- később a növényzet teljes évszakos átalakulása.

## Következmények

- **Fázisok:** a `GamePhase` értékei `landing`, `founding` és `established` lesznek. A `relocation` kikerül. Az alapítás alatt a távolléti idő továbbra is befagy.
- **Távollét:** évszakváltáson is átívelhet; a szabályok ugyanúgy, lépésméret-függetlenül futnak. Egy téli távollét főleg telelésből áll, és az összefoglaló ezt mondja ki.
- **Tesztelhetőség:** a debug panel dátumeltolást kap. Az eltolás a `Calendar` port megvalósításában él, a modell nem tud róla. A forgatókönyvtesztek kézi naptárral futnak.
- **Kockázat: csendes tél.** A tél valós időben kb. novembertől márciusig tart. A téli tennivalóknak és eseményeknek ezt ki kell tölteniük, és a kiegyensúlyozásnak figyelnie kell rá.
- **Kockázat: lassú kezdés.** Aki télen kezd, hónapokig nem lát nyári kolóniát. Ezt a tulajdonos tudatosan vállalta.
- **Bővítés:** a teljes évszakos átalakulás és a nászrepülés mint visszatérő esemény (új királynők, a rivális kolóniák forrása) erre a naptárra épül.

## Elvetett lehetőségek

- **Örök nyár, csak napszak:** egyszerűbb, de a tulajdonos valós évszakokat kért.
- **Gyorsított évszakok** (egy évszak néhány valós nap): változatos, de elszakad a valós naptártól.
- **Nyitott alapítás bármikor, nyári előjátékként:** kényelmes, de nem „szigorúan valós”.
- **Évszakeltolás új játéknál:** a játékbeli évszak eltérne a valós hónaptól.
