# ADR-0156: Visszajelzés gomb és füstteszt videokártyás gépen

- **Állapot:** Elfogadva (a tulajdonos kérésére; a részletek Claude javaslatai)
- **Dátum:** 2026-12-25

## Kontextus

Gyenge gépről csak annyi jut el hozzánk, hogy „szaggat”. A GitHub füsttesztje közben sosem lett kész: videokártya nélkül a processzor rajzol, és a kattintásoknak nem maradt idő (72 tesztből 29 futott le 20 perc alatt, több elbukott).

## Döntés

- A beállítások alján a játékos leírhatja, mi történt. A gomb a leírást és az adatokat a **vágólapra** másolja; a játék semmit nem küld el. Ami belekerül, előre elolvasható.
- Az adatok: változat és commit, a kolónia napja, létszáma és módja, sebesség, minőség, képkockák nézetenként (medián és a lassú 5%), videokártya, gép, böngésző, az utolsó öt hiba. A kolónia neve nem kerül bele.
- A füstteszt a GitHub macOS-gépén fut: ebben van grafikus gyorsítás, amelyet a fej nélküli böngésző csak kérésre használ (`--use-angle=metal`).
- Ha épp nincs szabad macOS-gép, a futás sokáig vár, vagy el sem indul; ilyenkor újra kell futtatni. A közzététel nem függ tőle.
- **Csak merge után fut, a `main`-en** (a tulajdonos döntése, 2026-12-29). A PR-eken is futtatva kétszer annyi macOS-gépet kértünk, és az M8-14 és az M8-15 futása gép nélkül maradt. Az ára: a teljes készlet hibája csak merge után látszik; előtte az érintett e2e tesztek helyi futása dönt.

## Elvetett lehetőségek

- **Automatikus hibaküldés:** szervert és adatkezelést kívánna.
- **Linuxos gépek ritkább rajzolással** (4 kép másodpercenként): így is 8 teszt bukott el.
- **Négy párhuzamos rész:** négy macOS-gép ritkán szabad egyszerre, a gép nélkül maradt rész pedig pirosnak látszik.
- **3D nézet nélküli tesztek:** 22 teszt a nézethez kötött kártyákat és eszközöket próbálja.
