# ADR-0156: Visszajelzés gomb és darabolt füstteszt

- **Állapot:** Elfogadva (a tulajdonos kérésére; a részletek Claude javaslatai)
- **Dátum:** 2026-12-25

## Kontextus

Gyenge gépről csak annyi jut el hozzánk, hogy „szaggat”. A GitHub füsttesztje közben sosem lett kész: videokártya nélkül a processzor rajzol, és a kattintásoknak nem maradt idő (72 tesztből 29 futott le 20 perc alatt, több elbukott).

## Döntés

- A beállítások alján a játékos leírhatja, mi történt. A gomb a leírást és az adatokat a **vágólapra** másolja; a játék semmit nem küld el. Ami belekerül, előre elolvasható.
- Az adatok: változat és commit, a kolónia napja, létszáma és módja, sebesség, minőség, képkockák nézetenként (medián és a lassú 5%), videokártya, gép, böngésző, az utolsó öt hiba. A kolónia neve nem kerül bele.
- A füstteszt négy párhuzamos részben, a GitHub macOS-gépein fut: ezekben van grafikus gyorsítás, amelyet a fej nélküli böngésző csak kérésre használ (`--use-angle=metal`). Egy rész 2–5 percig tart.
- Ha épp nincs szabad macOS-gép, egy rész sokáig vár, vagy el sem indul; ilyenkor újra kell futtatni. A közzététel nem függ tőle.

## Elvetett lehetőségek

- **Automatikus hibaküldés:** szervert és adatkezelést kívánna.
- **Linuxos gépek ritkább rajzolással** (4 kép másodpercenként): így is 8 teszt bukott el.
- **3D nézet nélküli tesztek:** 22 teszt a nézethez kötött kártyákat és eszközöket próbálja.
