# ADR-0161: Kamra a nedves homokban, tele kamrának látszó készlet

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-30

## Kontextus

A tulajdonos két dolgot jelzett. A homokrétegbe (kb. 9–15 cm mélyen) egyetlen kamra sem volt ásható ([ADR-0055](0055-feszekepitesz-es-kamrajeloles.md)), így lefelé elakadt az építkezés. A megtelt készletkamra pedig szinte üresnek látszott: 60 apró csepp volt benne, a fehérje színe beleolvadt a talajba.

## Döntés

- **A laza talaj a nedves fesztávját bírja** (`StabilityRule`): néhány centiméter mélyen a homok nyirkos, és a víz összetartja a szemcséit. A homok így 6 × 2,5 = 15 voxelt bír, a legszélesebb kamra 13. A kötött talajoknál semmi nem változik.
- **A tele kamra tele:** a készletkamrában a cukor és a fehérje kupaca majdnem az egész padlót befedi, és a hangyák fölé ér. A darabok nagyobbak, a fehérje többszínű (páncél és hús). A növekvő kupachoz csak hozzákerül, a többi darab nem mozdul (`heapSlots`).
- Az alapítókamrában a kupac alacsony marad, mert ott a fiókák is laknak.

## Következmények

- A mostani kamraméretekkel az „ez a talaj nem bírná el” elutasítás nem fordul elő; szélesebb kamránál igen.
- A férőhely, a mentés és a séma nem változik.
- A beomlásnál (M14) dönteni kell, mi történik, ha a homok kiszárad.

## Elvetett lehetőségek

- **Keskenyebb kamra a homokban:** kisebb férőhely, és a játékosnak érteni kellene, miért.
- **Fejlesztéshez kötni:** a lefelé építkezés addig is állna.
