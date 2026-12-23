# ADR-0113: Fényképezett környezeti fény, egy tónusleképezés, és mérés a valódi játékon

- **Állapot:** Elfogadva (MR-01; a tulajdonos átvételével)
- **Dátum:** 2026-12-22

## Kontextus

A realisztikus látvány ([ADR-0112](0112-realisztikus-latvany-a-pwa-ban-mintajelenettel.md)) minden anyaga a fényhez igazodik, ezért ez az első lépés. Négy dolog volt nyitott:

- A minta fénye állandó, a játéké követi a napszakot, az évszakot és az időjárást.
- A minta ACES, a játék Neutral tónusleképezést használ.
- Az ASSETS.md előírja, hogy a járatok fala legalább 0,30, a hangya legfeljebb 0,08 fényességű legyen. Ezt semmi nem mérte. A régi játék képén mérve a fal hajnalban 0,195, délben 0,289, éjfélkor 0,139, esős éjjelen 0,036 volt: a szabály egyik mért napszakban sem teljesült.
- A teljesítményt eddig a mérőjelenet (`/?spike=garden`) mérte, nem a játék.

## Döntés

**Fény**

- A `SkyLight` egy fényképezett erdei fényt ad környezeti fénynek (CC0, a mintáé). A kép átlagos fényessége 1-re van állítva, így az erősséget, az árnyalatot és a lágyságot továbbra is a `daylight.ts` és a `SceneLight` adja. Borult időben és éjjel a kép egyenletes derengéssé simul; ez az éjszakai, sötét változat, külön képfájl nélkül.
- Az égbolt fényének 70%-a a képből jön, 30%-a a régi félgömbfényből.
- A kép az indulással párhuzamosan töltődik. Ha 3 másodpercen belül nincs meg, a játék egyenletes fénnyel indul, és később vált át.
- Az árnyéktérkép a kamera által látott részre feszül (legkisebb oldala 12 cm), a saját képpontjaihoz igazítva, hogy mozgás közben ne remegjen.

**Kép**

- A `CinematicPipeline` a játékban is fut: a közepes és a magas szinten repedésárnyék, ragyogás és mélységélesség, az alacsonyon egyik sem.
- Mélységélesség csak a talajhoz 15 cm-nél közelebbi kameránál van, és parancsadás közben soha.
- **Neutral tónusleképezés az egész játékban.** Képen összevetve az ACES kimosta a déli talajt, és a hangyákat 0,09–0,12-re világosította, a 0,08-as határ fölé. A minta az MR-06-os törléséig megtartja a sajátját.

**Olvashatóság**

- A `tests/e2e/readability.spec.ts` a kirajzolt képen méri a falak és a hangyák fényességét, öt fényben. A szelet fénye ehhez erősebb lett, és éjjel, esőben alig halványul.

**Mérés**

- A fő mérés a `tests/perf/gameView.perf.ts`: a valódi játék három szinten, öt nézetben, és a minta. A `&repeat=N` képkockánként N-szer rajzolja ki a jelenetet (az ADR-0014 telítéses módszere), a böngésző képkocka-korlátja nélkül.
- A GPU-idő így **felső korlát**: a CPU ideje is benne lehet.

## Következmények

- A lépés után a közepes szint GPU-ideje 0,3–1,1 ms helyett 0,9–3,3 ms, a magasé 1,3–6,6 ms (Apple M5 Pro, 1080p). A számok a [REALISM.md](../REALISM.md)-ben vannak.
- Új anyagnál az olvashatósági teszt azonnal jelzi, ha a fészek túl sötét vagy a hangya túl világos lesz.
- Az első letöltés 1,9 MB-tal nő (a fénykép). Rendes asset-útra az MR-02 teszi át.
- A mérőjelenet (`src/app/spike`) **egyelőre marad**. A képkocka mérését a `gameView.perf.ts` kiváltja, de a jelenet mást is mér: az útkeresés mezőit, az NPC-ticket, a hálózó workert, a 20 m-es erdő régióit és mentését, valamint a WebGPU és a WebGL 2 képének egyezését. A törléséről a tulajdonos dönt; addig az ADR-0014 és az ADR-0095 mérési módja érvényes.

## Elvetett lehetőségek

- **ACES mindenhol:** filmesebb, de a sötét hangyák olvashatósága romlik.
- **Külön éjszakai fénykép:** újabb letöltés, és az átmenethez két képet kellene keverni; a kisimított kép ugyanazt adja.
- **Csak a fénykép, félgömbfény nélkül:** a talaj felől jövő, évszakkal változó szín elveszne.
