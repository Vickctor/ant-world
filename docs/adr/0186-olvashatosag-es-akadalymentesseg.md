# ADR-0186: Olvashatóság és akadálymentesség

- **Állapot:** Javaslat (az [ADR-0074](0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md) elfogadási feltételeire; a részletek Claude javaslatai)
- **Dátum:** 2027-01-01

## Kontextus

Az M11-03 elfogadási feltételei: az utak és az osztagok mintázattal is különböznek, kevesebb mozgás, állítható szövegméret, a fontos hangoknak vizuális párjuk van. Mellé végleges betűtípus, billentyűzetes kezelés és két szövegszint.

## Döntés

- **Minták:** az osztag zászlaján annyi csík, a helye és a tagjai körül annyi ív van, ahányas az osztag. A kerülendő hely pereme szaggatott, a gyűjtőhelyé egybefüggő. Az utak továbbra is lábnyomok.
- **Betűméret:** szokásos, nagyobb (1,15×), legnagyobb (1,3×). A betűk, a sorok és a két sáv együtt nőnek (`--text-scale`, `TEXT_SCALE`); a kamera kerete követi.
- **Szövegszint:** a mód szerint, egyszerű vagy részletes. Ahol az egyszerű szöveg gyerekmódban mást jelentene (ott senki nem pusztul el), külön szöveg van.
- **Felirat a hangokhoz:** a veszély és a siker hangja mellé egy sor, kapcsolóval. A lista ugyanaz, mint a hangoké (`CUE_OF`), teszt őrzi.
- **Kevesebb mozgás:** induláskor az eszköz beállítását követi, amíg a játékos mást nem választ. Az utóeffekteket az egyszerű és az alacsony minőség hagyja el.
- **Billentyűk:** V nézetváltás, F, P, N, K és J a lapok; a teljes lista a Beállításokban.
- **Betűtípus:** Alegreya és Alegreya Sans, ahogy az [ADR-0105](0105-felso-sav-es-kolonia-konzol.md) óta; a tulajdonos jóváhagyására vár.

## Következmények

- Új CSS-ben a betűméret és a sormagasság `rem` vagy `calc(… * var(--text-scale))`.
- Az osztagkörök osztagonként egy rajzolási hívás (eddig összesen egy).

## Elvetett lehetőségek

- **A böngésző nagyítása:** a 3D nézetet is újraméretezi, és a konzol kilóg.
- **Felirat alapból:** a legtöbb eseménynek már van saját híre.
