# ADR-0182: Pihenőkamra és a kamrák átalakítása

- **Állapot:** Elfogadva
- **Dátum:** 2027-01-01

## Kontextus

A hangyák helyét eddig a fészek összes ürege adta, mindegyik egyformán. Nagy kolóniánál sok új kamra kellett hozzá, a fészek pedig legfeljebb 16 kamrát bír. Egy rosszul kijelölt kamrán utólag nem lehetett változtatni.

## Döntés

- **Pihenőkamra:** új kamratípus. A dolgozók a falain sorakoznak, ezért egy kiásott pihenőkamra kb. 220 hangyának ad helyet, más kamra 35–55-nek. Akinek nincs dolga, többnyire odamegy. Minden más üreg ugyanannyi helyet ad, mint eddig, tehát egyetlen futó kolónia sem lesz zsúfoltabb.
- **Átalakítás:** a kamra kártyáján választható új cél. Előbb kiürítik: az élelmet a dolgozók viszik át ([ADR-0181](0181-a-kamrak-beallitasa.md)), a fiókákat a dajkák, ugyanúgy, ahogy amúgy is hordják őket. Ha a többi kamrában nincs hely, vár. Amíg tart, visszavonható.
- **Ami marad:** az alapítókamra, a napkamra és a kincskamra nem alakítható át, ahogy a kolónia utolsó készlet- és fiókakamrája sem.
- **A kezdőfészek két cél nélküli ürege** is kaphat célt. Eddig „Pihenőkamra” volt a nevük, mostantól „Üreg”.

## Következmények

- Új mentési séma (82): a kamraterv az új célt (`purpose`) és a folyamatban lévő átalakítást (`turning`) is tárolja. A régi mentések kamrái maradnak, amik voltak.
- A kolónia szintjéhez szükséges kamrák számából kiesik, amit átalakítanak.
- A kamrák célját figyelő részek (`zoneFollowers`, `ZoneGrowth`, a nedvesség) már nemcsak az új, hanem a megváltozott kamrákat is követik (`NestZones.listenChanges`).
- A 220-as férőhely becslés: egy dolgozó néhány mm³, a falon egymás mellett állnak.

## Elvetett lehetőségek

- **Azonnali átalakítás:** a kamra tartalma a semmibe tűnne, vagy egy pillanat alatt átkerülne máshová.
- **Kevesebb hely a többi kamrában:** a meglévő kolóniák hirtelen zsúfoltak lennének.
