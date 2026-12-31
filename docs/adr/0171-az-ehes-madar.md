# ADR-0171: Az éhes madár a hangyákra vadászik

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-30

## Kontextus

Az MV-02 ([ADR-0167](0167-eleven-erdo.md)) szerint a kismadár eszik, és ritkán veszélyes: a tulajdonos döntése szerint egy látogatás 5–10 hangyába kerülhet, gyerekmódban egybe sem. Az [ADR-0170](0170-kismadar-a-tisztason.md) látogatásai előre megírt forgatókönyvek, mentett állapot nélkül. A hangyák helye viszont a játékosé, nem írható meg előre.

## Döntés

- **Az éhes látogatás is seedelt húzás.** A kert idejének minden 6 órájából 40% eséllyel egy rés az övé, ami nyári nappal nagyjából egy látogatás. A nyugodt madár csak csipeget.
- **Előjel:** leszállás előtt 40 másodpercig köröz. Ilyenkor figyelmeztetés jön riadógombbal, és a játék 1×-re lassul. Ha az eső, a déli hőség vagy a hideg bent tartja a hangyákat, a madár jelzés nélkül jön és megy.
- **A csípés célja a csípés pillanatában dől el** (`BeakAim`): a csőr elérésén belül a legközelebbi hangya, ha a madár éhes, különben mag vagy döglött rovar. A nézet ugyanezt a választ kérdezi le (`BirdAim`), így a csőr oda megy, ahol a szabály szerint a zsákmány van.
- **Korlát:** 5–10 hangya, de legfeljebb a dolgozók 5%-a (a mód szorzójával); az utolsó dolgozók megmaradnak. Negyven dolgozó alatt a madár egyet sem visz el, és figyelmeztetés sincs (az MV-06 mérése óta): egy húszfős kolóniát két-három elveszett hangya napokkal vetett vissza.
- **Védekezés:** a riadó, a lezárt bejárat, az őrhely környéke és a fedett út. A pók lapul, amíg madár van a közelben.
- **Távollétben** minden csípés külön seedelt húzás (5%), látogatásonként legfeljebb egy hangya, ezért az eredmény nem függ a lépésmérettől. Éjjel, riadó alatt, zárt bejáratnál és erős őrség mellett nincs veszteség.
- **Amit hátrahagy:** az éhes madár egy rovardarabot ejt el, a nyugodt néha magot; a gyűjtők hazahordják. Hírt csak akkor kapnak róla, ha valaki kint jár. A toll csak látvány, az utolsó látogatásból számoljuk.
- **Mentés: 77-es séma.** Csak azt tároljuk, meddig számoltunk el a látogatásokkal, és az utolsó éhes madár hányat fogott. Új halálok: `bird`.

## Következmények

- Régi mentés veszteség nélkül töltődik be: a madarak onnantól számítanak, ahol a játék folytatódik.
- Riadó nélkül a veszteség attól függ, hányan járnak a bejárat körül, ezért kis kolóniánál gyakran nulla.
- A számok a játék becslései. Hogy a vörösbegy hangyát is eszik, arra Herrera (1984, Ardeola 30: 77–81) dél-spanyolországi vizsgálata a forrás.

## Elvetett lehetőségek

- **A hangyákhoz igazodó útvonal:** a látogatás a világ állapotától függene, így távollétben más madár jönne, mint élőben.
- **A madár elűzése osztaggal:** egy 14 cm-es madarat néhány hangya nem kerget el; a menekülés a hihető válasz.
