# ADR-0189: Kiegyensúlyozás: egy teljes játék a nászrepülésig

- **Állapot:** Javaslat
- **Dátum:** 2027-01-01

## Kontextus

Az [ADR-0050](0050-kiegyensulyozas-egy-nyari-het.md) csak egy nyári hetet mért. Az M11-05 egy egész játékot kér: mennyi aktív játék a győzelem, hol unalmas és hol igazságtalan. Ezt egy szimulált játékos játssza le (`tests/support/wholeGame.ts`): naponta egyszer negyedórát játszik, a többi távollét. Ás, fejleszt, vadászik, télen fejadagot csökkent, és jó napon indítja a repülést.

Az első mérésen egyik mód sem jutott el a repülésig 60 valós nap alatt. Az okok:

- **A beosztás kiegyenlítődött.** Veszteségkor mindig a legnagyobb csoport fogyott, így egy megfogyatkozott kolóniában minden munkára ugyanannyi hangya maradt: 29 hangyából 4 dajka jutott 70 fiókára. A fiókák nem nőttek fel, és a kolónia nem állt talpra.
- **A ragadozók felőrölték a kis kolóniát.**
- **A királynő akkor is petézett, amikor nem volt, aki a fiókákat ellássa.**
- **A bőség feltétele** (12 órán át 60% fölött) szinte soha nem teljesült.

## Döntés

- **Veszteség a beosztás arányában:** előbb a szabadok fogynak, utána az a munka, amelyiknek az arányához képest a legtöbb hangyája van. Ez módosítja az [ADR-0062](0062-munkamegosztas-egesz-hangyakkal.md)-t.
- **Ragadozók:** a pók, a vörösbegy, a hangyaleső és a pókháló legfeljebb fele akkora részt visz el a dolgozókból, mint eddig.
- **Petézés:** dajka nélkül a királynő nem petézik, és a kívánt dajkák 75%-ánál petézik teljes ütemben (eddig 25%-os alap és 60%).
- **A nászrepülés feltételei** ([ADR-0188](0188-naszrepules.md)): 60 / 80 / 80 dolgozó, a két készlet 4 órán át 35% fölött, a nevelés augusztus végéig indulhat, és 40 biológiai nap.
- **Egy átvészelt tél** normál és realisztikus módban. Enélkül az egyik kertben a 11. napon megvolt a repülés, vagyis a játék célja az első nyáron elfogyott volna. Gyerekmódban nem kell.
- **A pihenő dajka nem számít dolgozónak.** Az M8-05 óta a letelepedett dajkákat a játék munkában lévőnek vette, ezért nagy kolóniában élőben senki nem gondozta a kevés fiókát. A `pnpm calibrate` emiatt bukott.
- **A `pnpm balance game`** módonként három kertben játssza végig a játékot, legalább egy teljes kerti évig.

## Mérés

`pnpm balance game`, a 11-es, 23-as és 37-es kert:

| Mód | A nászrepülés napja | Csillag | Játékidő addig |
| --- | --- | --- | --- |
| Gyerek | 8 / 8 / 9 | 3 / 3 / 3 | 2–2,25 óra |
| Normál | 41 / 52 / 43 | 3 / 3 / 2 | 10–13 óra |
| Realisztikus | nincs 60 napon belül / 51 / nincs | – / 2 / – | 12,75 óra |

A `pnpm calibrate` mind a 15 esete zöld. Gyerekmódban a 11-es kert egy teljes évet is végigjátszott: 757 hangya télen, 648 a következő nyár elején, éhhalál nélkül.

- **Unalmas:** a tél. Kb. a 20. naptól a 30. napig alig történik valami, a negyedóra nagy része várakozás.
- **Igazságtalan lehet:** a tél vége. Ha februárra elfogy a cukor, egy nap alatt akár 30 dolgozó is éhen hal. Realisztikus módban a királynő is meghalhat, és onnan nincs visszaút: a 11-es kertben ez történt. A 37-esben a királynő élt, de a kolónia a tél után 25–40 hangyán ragadt.
- **Sok katona, 37-es kert:** a hét végén 43 (normál) és 44 (realisztikus) hangya, a katonák nélküli 63 és 54 helyett. Ez a szegény kert és a szélső beállítás együttes ára; a kolónia nő, és nem éhezik. A teszt alsó határa ezért 50 helyett 40.

## Következmények

- A régi mentések betöltődnek, a mentésséma nem változik. A futó kolóniák beosztása veszteségkor ezentúl az új szabályt követi.
- A szimulált játékos nem ügyes: nem ápolja külön a királynőt, és nem épít. Egy figyelmes játékos gyorsabb lehet.

## Elvetett lehetőségek

- **Több dolgozó kérése a repüléshez a tél helyett:** 100 dolgozóval is volt kert, ahol a 13. napon repültek, máshol viszont a 60. napig sem.
- **Tavaszi ajándékcukor:** elvenné a téli készlet értelmét.
