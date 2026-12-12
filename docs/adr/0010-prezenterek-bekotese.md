# ADR-0010: A prezenterek bekötése `useSyncExternalStore`-ral, zustand nélkül

- **Állapot:** Elfogadva (az ADR-0006 zustand-részét pontosítja)
- **Dátum:** 2026-12-12

## Kontextus

Az ADR-0006 a felülethez React 19-et és zustand 5 vanilla store-okat választott. Az M0-04-ben elkészültek az első prezenterek: a HUD és a debug panel prezentere.

A prezenterek keretrendszer nélküli, feliratkozható view modelt adnak (`subscribe` + `getSnapshot`). Ez pontosan a React `useSyncExternalStore` szerződése. Egy zustand store közbeiktatása semmit nem adna hozzá: ugyanazt az adatot másolná még egyszer, és új függőséget hozna. A változás-figyelés (értesítés csak tényleges változáskor) már a `Presenter` alaposztályban megvan.

## Döntés

- A komponensek a `useViewModel(presenter)` hookkal kötődnek a prezenterekhez, amely közvetlenül a `useSyncExternalStore`-t hívja.
- A zustand akkor kerül be, amikor a felületnek lesz saját, a modelltől független állapota (nyitott ablakok, kijelölt hangya, beállítás-űrlapok). Addig nem függőség.
- Az architektúra-szabályok változatlanok: a `zustand`, ha bekerül, csak a `ui` és az `app` rétegben használható.

## Következmények

- Eggyel kevesebb futásidejű függőség és másolat. A felület frissítési útja: prezenter, majd hook, majd komponens.
- A szelektoros feliratkozás (egy komponens a view modell egy részére) nincs meg. Kis view modelleknél ez nem számít. Ha egy képernyő view modellje nagy lesz, a prezentert érdemes szétbontani, vagy akkor bevezetni a zustandot.

## Elvetett lehetőségek

- **Zustand vanilla store minden prezenter mellé, az ADR-0006 szerint:** jelenleg csak egy felesleges réteg lenne.
- **React context a view modellekhez:** a context minden változásnál a teljes alfát rendereli újra, a 4 Hz-es frissítés miatt ez rosszabb.
