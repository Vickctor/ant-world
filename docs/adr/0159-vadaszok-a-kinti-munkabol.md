# ADR-0159: Vadászathoz a kinti dolgozók is átjönnek

- **Állapot:** Elfogadva (a tulajdonos kérésére; a módja Claude javaslata)
- **Dátum:** 2026-12-29

## Kontextus

Az [ADR-0157](0157-tobb-rovar-a-feszek-korul.md) és az [ADR-0158](0158-rovarok-jelolese.md) óta van mire vadászni, és látszik is. A vadászatot most a szabad hangyák száma fogja vissza: osztagba csak ők mehettek ([ADR-0064](0064-osztagok-a-szabad-hangyakbol.md)), a kész fészekkel induló kolóniában 2–3, egy hernyóhoz viszont kb. 8 kell. A játékosnak előbb a munkamegosztásból kellett elvennie, vadászat után pedig visszaadnia a hangyákat.

## Döntés

- **Rovarra küldve a kinti dolgozók is átjönnek**, ha kevés a szabad hangya: legfeljebb a gyűjtők, gondozók, takarítók, ásók és felderítők **fele**. Dajka soha. Előbb a szabadok és az őrök mennek. A Lasius nigernél is a kint járó, idősebb dolgozók vadásznak.
- **A munkamegosztás beállítása nem változik** ([ADR-0062](0062-munkamegosztas-egesz-hangyakkal.md)). Amíg vadásznak, a kinti munkák arányosan kevesebb hangyával mennek tovább.
- **Utána visszamennek:** hazahordás után az osztag feloszlik, mint eddig. Ha a zsákmány megszökött, vagy a játékos máshová küldte az osztagot, a kölcsönvettek két perc (mozgásidő) múlva térnek vissza a munkájukhoz, a szabadok maradnak. Ez távollétben is így van, tehát nem áll fél kolónia tétlenül.
- **A csúszka a jó esélyhez elég hangyánál áll**, ha van annyi; a kártya kiírja, hányan jönnek át a munkájukból. Élelemhez és helyhez továbbra is csak szabad hangya megy, a csúszka ott a játékos legutóbbi számát tartja.

## Következmények

- Nincs új mentett adat: a kölcsönvettek száma az osztagok és feromonutak létszáma a szabadokon felül (`LentWorkers`). A régi mentések változatlanul betöltődnek.
- Ha a szabadok közben elfogynak (például elpusztulnak), a `CrewPlan` ezentúl a kinti munkákból vonja le a hiányt, nem számol kétszer egy hangyát.
- Nagy vadászat alatt kevesebb élelem jön haza: ez a döntés ára.

## Elvetett lehetőségek

- **Több szabad hangya alapból:** minden kolóniát lassítana, akkor is, ha a játékos nem vadászik.
- **Külön vadász munkakör:** még egy sor a munkamegosztásban, és ugyanúgy előre kellene beosztani.
- **A munkamegosztás átírása:** a tulajdonos szerint semmi ne állítson át mást magától, és a visszaállítás a játékosra maradna.
