# ADR-0177: Tápláléklánc és meglesett jelenetek

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-31

## Kontextus

Az MV-05 végére sok állat él az erdőben, de egymásról nem tudnak, és aki véletlenül meglát egy ritka jelenetet, annak nem marad nyoma. Az MV utolsó lépése ([ADR-0167](0167-eleven-erdo.md)) mindkettőn változtat.

## Döntés

- **Hat közös jelenet, csak a nézetben** (`app/scene/foodweb`): a vörösbegy hernyót húz elő, a sün földigilisztát eszik, lepke akad a pókhálóba (minden második kiszabadul), szöcske ugrik a varangy vagy (nyár végétől) a vörösbegy mellé, majd el, a szitakötő pedig néha elkap egy legyet a levegőben, és nyári éjszakán a szentjánosbogár hímje leszáll a fűben világító nőstényhez. A kolónia készleteire és hangyáira nem hatnak, ezért távolléti párjuk sincs.
- **Új naplólap, „Meglesve”:** 19 állat és 10 jelenet. A meglátottnak rajza, napja és forrásolt érdekessége van, a többinek árnyképe és egy mondatnyi sejtetése.
- **A nézet veszi észre, a modell jegyzi meg.** A `SightingWatcher` másodpercenként nyolcszor megnézi, mi van a képernyőn elég közel. Állatnál 1,2, jelenetnél 0,35 másodperc kell. Egy új dologról `NoteSighting` parancsot küld, a `SightingLog` pedig percre kerekített idővel tárolja.
- **Csendes hír:** a jobb felső sarokban 9 másodpercig látszik az új rajz; kattintásra a naplólap nyílik meg.
- **80-as séma:** `progress.sightings`. A régi mentés üres lappal folytatódik.

## Következmények

- A lap attól függ, hová néz a játékos, ezért a bejegyzés parancsként érkezik, mint a hangyákra kattintás a megfigyeléseknél.
- Az állapot-hash csak akkor változik, ha van bejegyzés: a régi kolóniák hash-e ugyanaz marad.
- A figyelő nem nézi, hogy egy levél takarja-e az állatot: ha a helye a képernyőn van, látottnak számít.
- A jelenetek gyakorisága a játék döntése, nem mért adat.

## Elvetett lehetőségek

- **A jelenetek a modellben:** csak látványt adnának, a tick idejéből és a mentésből viszont elvennének.
- **Kattintás a bejegyzéshez:** a gyors jelenetekre nem lehet időben rákattintani.
- **Jutalom a lapért:** a nézelődés így feladattá válna; a küldetések és a bélyegzők már adnak jutalmat.
