# ADR-0121: Kolóniaszabályok és látható okok az MVP előtt; nyomok az erdőben és örökölt jelleg utána

- **Állapot:** Elfogadva (a tulajdonos döntése)
- **Dátum:** 2026-12-23

## Kontextus

A tulajdonos egy külső játékötletet (COLONY) kért összevetni a játékkal. A legtöbb eleme már kész vagy tervezett. Négy olyan irány maradt, amely illik a játékhoz: szabályokkal irányítás, látható okok, a kolónia visszahatása a környezetre és a kolóniavonalak.

Ma a munkamegosztást kézzel állítja a játékos. Önműködő viselkedés kevés van (a bejárat magától záródása, a sürgős helyzetben segítő szabadok), a feltételeit a játékos nem szabhatja meg.

## Döntés

1. **Kolóniaszabályok (M10-11, az MVP előtt).** A játékos kész feltételekből és tettekből állít össze néhány szabályt. A tett csak olyasmi lehet, amit kézzel is kérhet; szabadon írható szkript nincs. A szabály ideiglenesen tolja el az irányt, a kézi beállítást nem írja át.
2. **Látható okok (M10-12, közvetlenül utána).** A hangyakártya és a munkamegosztás egy mondatban megmondja, miért azt csinálja a kolónia. A modell okkódot ad, a szöveg az `i18n`-ben van.
3. **Nyomok az erdőben (M15, az MVP után).** Elhagyott magból növény kel, a sokat használt út kitaposódik, a túlvadászott részen egy ideig kevesebb a rovar.
4. **Örökölt jelleg (M15, az utódlással).** A leánykolónia egy jelleget örököl, amelynek előnye és ára is van. Ez kiegészíti az [ADR-0074](0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md) 8. pontját: az örökség továbbra sem ad erőt, a jelleg más játékot ad, nem könnyebbet.

## Következmények

- Kevesebb ismétlődő kattintás; a távollét előre megtervezhető.
- A szabályok élőben és távollétben ugyanazt adják, szerializálható `Command`-ok, bekerülnek a mentésbe, migrációval.
- Ütköző szabályokhoz rögzített sorrend, a ki-be kapcsolgatás ellen türelmi idő kell; mindkettőhöz teszt.
- A nyomok és a jellegek adatai a saját lépésük elején, forrással dőlnek el.

## Elvetett lehetőségek

- **Rivális kolóniák:** továbbra is elvetve ([ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md)).
- **Gombatermesztő faj:** a levélvágó hangyák nem illenek a közép-európai erdőbe.
- **Mobil változat:** a játék asztali böngészőre készül.
- **Szabadon írható szabályok:** nehezen érthető és nehezen tesztelhető.
