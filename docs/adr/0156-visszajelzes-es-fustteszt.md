# ADR-0156: Visszajelzés gomb és darabolt füstteszt

- **Állapot:** Elfogadva (a tulajdonos kérésére; a részletek Claude javaslatai)
- **Dátum:** 2026-12-25

## Kontextus

Gyenge gépről csak annyi jut el hozzánk, hogy „szaggat”. A GitHub füsttesztje közben sosem lett kész: videokártya nélkül a processzor rajzol, és a kattintásoknak nem maradt idő (72 tesztből 29 futott le 20 perc alatt, több elbukott).

## Döntés

- A beállítások alján a játékos leírhatja, mi történt. A gomb a leírást és az adatokat a **vágólapra** másolja; a játék semmit nem küld el. Ami belekerül, előre elolvasható.
- Az adatok: változat és commit, a kolónia napja, létszáma és módja, sebesség, minőség, képkockák nézetenként (medián és a lassú 5%), videokártya, gép, böngésző, az utolsó öt hiba. A kolónia neve nem kerül bele.
- A füstteszt négy párhuzamos részben fut.
- `?debug&draws=4`: legfeljebb ennyi rajzolás másodpercenként. A CI-ban a 3D nézetes tesztek ezzel futnak (`openColony`); helyben minden a szokásos ütemben rajzol.

## Elvetett lehetőségek

- **Automatikus hibaküldés:** szervert és adatkezelést kívánna.
- **3D nézet nélküli tesztek:** 22 teszt a nézethez kötött kártyákat és eszközöket próbálja.
