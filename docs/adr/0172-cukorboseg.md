# ADR-0172: A cukorbőség haszna

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-30

## Kontextus

A tulajdonos szerint nem élvezetes, hogy a készletkamra mindig megtelik. Mérve 50, 150 és 400 hangyánál is egy-két nap alatt kb. 95%-ig telt a cukor, és ott maradt: a mézharmat folyamatosan jön, a hangyák pedig addig gyűjtenek, amíg van hely ([ADR-0056](0056-kamrak-ferohelye-es-adatlapja.md)). Egy új kamra csak elodázta a megtelést, a játék mégis pirossal jelezte, és újabbat javasolt.

## Döntés

A tulajdonos döntései: a felesleg hajtson hasznot, a jelzés legyen nyugodt, és kamránként lehessen dönteni a cukorról és a fehérjéről.

- **Bőség:** a cukor Többlete (10 napi tartalék fölött) számít, nem a kamra telítettsége. 5 napi Többletnél teljes, alatta arányosan kisebb.
- **Haszna** teljes bőségnél: 20%-kal több pete, és a készülő fejlesztésre másfélszer annyi munkaidő jut. Közben a kolónia a napi cukrának felével többet eszik. A tartalékhoz nem nyúl.
- **Ősszel és télen szünetel**, mert akkor a téli készlet kell.
- **Jelzés:** bőségnél a tele cukorkamra zöld, nincs új kamra javaslata, és visszatéréskor sincs róla döntés. Ha a cukor úgy telik meg, hogy nincs bőség (nagy kolónia kevés kamrával, ősz), és a fehérjénél mindig, marad a régi jelzés.
- **Kamránkénti beállítás:** külön lépés (M8-25b), mert új mentési séma kell hozzá.

## Következmények

- A mentés sémája nem változik, a szabálynak nincs saját állapota. A régi kolóniákra is azonnal hat.
- A cukor továbbra is gyakran áll a kamra teteje közelében, de ez most jó hír. 150 hangyánál a hét végére 113 helyett kb. 70 mg maradt.
- 400 hangyánál egyetlen készletkamra nem elég a bőséghez: ott az új kamra valódi haszon.
- A számok becslések. A nyári hét egy maggal, módonként a célsávban maradt; a teljes `pnpm balance` nem futott.

## Elvetett lehetőségek

- **A gyűjtés igazodjon a szükséglethez:** ezt javasoltuk, a tulajdonos a hasznot választotta.
- **Nagyobb kamrák:** csak később telnének meg.
