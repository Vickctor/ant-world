# ADR-0059: Hírsor javasol új kamrát

- **Állapot:** Elfogadva (M3-02d)
- **Dátum:** 2026-12-16

## Kontextus

Az M3-02c óta ([ADR-0056](0056-kamrak-ferohelye-es-adatlapja.md)) a zsúfolt fiókakamra lassítja a petézést, a megtelt készletkamra pedig megállítja a gyűjtést. Ezt eddig csak a nyitott munkamegosztás panelje vagy egy mérő magyarázata mondta meg. A tulajdonos döntése (2026-12-16): a kolónia magától nem ás, egy hírsor javasol új kamrát, a helyét a játékos választja.

## Döntés

- A kolónia kártyája alatti hírek közé egy javaslat kerül, ha a fiókakamrák zsúfoltak (70%-tól, amikor a petézés lassulni kezd), vagy ha egy élelemnek nincs több helye (95%-tól). Egyszerre egy látszik, a fiókáké az első.
- A „Kijelölöm a helyét” gomb a fészekszeletre vált, és kézbe adja a kamrajelölőt. A sor ezután megmondja, hová kell kattintani, és ha a hely nem jó, azt is, miért. A munkamegosztás paneljét nem kell kinyitni hozzá.
- A javaslat eltűnik, ha a játékos kijelöl egy ilyen kamrát, ha az új kamra elég helyet ad, vagy ha a telítettség 60%, illetve 85% alá csökken. A külön alsó küszöb miatt nem villog.
- A „Most nem” addig hallgattatja el, amíg a hely egyszer fel nem szabadul, és megint el nem fogy.
- Nem látszik távollét pótlása és az összefoglaló olvasása közben, sem akkor, ha már nincs több kijelölhető hely. A napkamra jelölése nem számít új fiókakamrának, mert az fejlesztés, és csak báboknak való.
- A `ChamberSuggestionPresenter` a port `Chambers` és `Digging` lekérdezéséből számol. Nem kerül a mentésbe, a séma marad 28.

## Következmények

- Újratöltés után a „Most nem” elfelejtődik: ha a kamrák még mindig tele vannak, a javaslat egyszer újra megjelenik.
- Távolléti pár nem kell, mert a javaslat csak a játékosnak szól, a kolónia működésén nem változtat.

## Elvetett lehetőségek

- **Döntési jegyzet ([ADR-0039](0039-donesi-jegyzetek-es-ideiglenes-eltolas.md)):** két perc után eltűnik, és ideiglenes műszakot indít. Egy kamra helyét viszont ki kell választani, és a gond órákig tart.
- **A kolónia magától jelöl:** a tulajdonos elvetette.
- **Mentett elutasítás:** új sémát kérne egy ritka, ártalmatlan ismétlés miatt.
