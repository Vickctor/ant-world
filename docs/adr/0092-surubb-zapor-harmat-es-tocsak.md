# ADR-0092: Sűrűbb zápor, harmat száraz reggeleken is, tócsák eső után, harmat az előrejelzésben

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-18

## Kontextus

A tulajdonos szerint a víz szinte mindig hiányzik. Eddig nyáron nagyjából minden harmadik napon esett egy zápor. Harmat csak derült vagy borult reggelen volt, szárazságban és hőségben soha. A szárazság órás 95%-os eséllyel maradt, ezért napokig is eltarthatott, és ilyenkor nem volt vízforrás.

Az [ADR-0090](0090-harmat-fejlesztesi-fa-es-20-meteres-erdo.md) esélyes harmatot tervezett legfeljebb háromnapos szünettel. Ezzel a víz szűkösebb lett volna. A tulajdonos most azt kérte, hogy „picit sűrűbb” legyen a zápor és a harmat, és eső után maradjon apró tócsa. A PR után még egyszer kérte, hogy legyen még picit sűrűbb, és a harmat látszódjon az előrejelzésben is. A gyors élesítés miatt a lépés a gyümölcsös M5-02f elé került.

## Döntés

- **Zápor:** nyáron öt napból nagyjából háromszor esik egy átlagosan kétórás zápor; az esős órák aránya 2,6%-ról kb. 5%-ra nő. A száraz időszak átlagosan kb. 17 óra (eddig 20). Hőség után kicsit gyakoribb a zivatar. Tavasszal és ősszel is valamivel többet esik. A tél nem változik.
- **Harmat:**
  - Derült és borult éjszaka után teljes a harmat, mint eddig.
  - Szárazságban 70%-os, hőségben 50%-os, mert a száraz levegőből kevesebb víz csapódik ki. Esőben és havazásban nincs harmat.
  - Fél órával tovább marad: napkelte után másfél óráig teljes, három óra alatt szárad fel.
  - A kint lévő hangya teljes harmatban óránként 0,4 mg vizet iszik (eddig 0,3).
- **Előrejelzés:**
  - A HUD az időjárás-lánc alapján megmondja, mit hoz a következő hajnal: „hajnalban harmat”, „hajnalban kevés harmat” vagy „hajnalban nem lesz harmat”. Az időpontot a súgó adja meg.
  - Amíg harmat ül a füvön, ezt írja: „harmatos a fű”.
  - A hatórás sávban a harmatos órák mellett kis csepp látszik.
  - A számítás a kert saját óráját használja, nem a debug panel napszak-rögzítését.
- **Tócsa:** az eső minden tízperces résében 25% eséllyel apró tócsa marad a tisztás csupasz talaján, egy kétórás záporban nagyjából három. Egy tócsa kb. 3 cm-es, 0,3 ml víz, ami ötszáz begynyi. Fél napig iható, aztán felszárad vagy beszivárog. A tócsa új élelemfajta (`puddle`), a FOOD_KINDS végén, ezért a régi kódok nem változnak. A modellje új prop (`puddle`) a `props.py` receptben, tiszta víz színével.
- Minden a fali idő réseihez kötött seedelt húzás, élőben és távollétben ugyanaz történik.
- A mentés sémája nem változik. A régi mentések betöltődnek: az időjárás és az élelem a következő réstől az új számokkal jön.

## Következmények

- A víz ritkábban fogy el, de száraz, forró héten továbbra is gazdálkodni kell vele.
- Több eső több időt tart bent a hangyákat, és többször mossa le a levéltetveket. A nyári hét egyensúlyi tesztjei ezt figyelik.
- Az ADR-0090 harmatterve (esélyes harmat, legfeljebb háromnapos szünet) helyett ez a lépés készült el; az előrejelzés megvan.

## Elvetett lehetőségek

- **Esélyes harmat háromnapos garanciával (ADR-0090):** a tulajdonos szerint a víz már most is túl szűkös, ezért ez rontott volna a helyzeten.
- **A tócsa száradása időjárás szerint (hőségben gyorsabban):** a gyorsaság miatt most fix fél nap; később finomítható.
