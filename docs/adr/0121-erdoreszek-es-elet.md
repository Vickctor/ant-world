# ADR-0121: Finom erdőrészek és dísz-állatok

- **Állapot:** Elfogadva (M7-04; a tulajdonos átvételével)
- **Dátum:** 2026-12-23

## Kontextus

Az erdő mindenütt egyforma volt: ugyanolyan sűrűn nőtt a páfrány, a moha és a virág, a hangyák mindenhol ugyanúgy jártak, és a virágok télen is nyíltak ([ADR-0117](0117-evszakos-erdo-es-kodbe-veszo-hatter.md)).

## Döntés

- **Három erdőrész a sima avaron:** páfrányos, mohás és virágos folt, szabálytalan szélekkel, kb. méteres léptékben (`ForestAreas`). A helyük a pozícióból számolódik, minden játékban ugyanaz, ezért **nem kerül a mentésbe**. A tisztás mindig sima.
- **A hatásuk finom.** A páfrányosban a hangyák 25, a mohásban 12 százalékkal lassabbak. Távollétben az út lesz ugyanennyivel hosszabb (`AwayRoster.reach`). Az élelem és a rovarok *száma, helye és ideje* változatlan, csak a *fajtájuk* tolódik el: páfrányosban több rovar és hernyó, mohásban futóbogár, virágosban mag, mézharmat és poloskalárva. Katicalárva és ritka rovar nem lesz se több, se kevesebb. Az új fajtát külön véletlen-folyam húzza, így a sima részeken minden a régi maradt.
- **A növényzet az erdőrész szerint sűrűsödik.** Amit a hangyák megkerülnek vagy ami terem (kő, rönk, bokor, szamóca), a helyén marad; csak a páfrány, a moha, a gomba ritkul és szaporodik, a virágból pedig több lesz.
- **Az aljnövényzet követi az évszakot** (`undergrowthYear`): tavasszal egyenként kel ki, a gombák ősszel vannak a legtöbben, a páfrány megbarnul, télen csak a moha és a szamóca levele marad. Ami nem látszik, arra kattintani sem lehet. A szél az aljnövényzetet is hajlítja.
- **A lepke, a katica és a csiga csak dísz** (`ForestLife`): a szimuláció nem tud róluk. A mozgásuk az idő tiszta függvénye; ott élnek, ahol az aljnövényzet látszik. A lepke napsütésben, a csiga nyirkos időben jár. Mindegyiknek van természet-kártyája.
- **Porszemek a napfényben** (`SunMotes`): csak derült időben, közelről, és csak ott, ahol a lombok között besüt a nap.
- „Kevesebb mozgás” beállítással az állatok és a porszemek megállnak.

## Következmények

- A régi mentések változatlanul betöltődnek; a már lehullott élelem marad, ami volt.
- Állatfajonként egy és a porszemeknek egy további rajzolási hívás.
- Az M7-07 és az M7-08 erdőrészei erre a térképre épülhetnek.
