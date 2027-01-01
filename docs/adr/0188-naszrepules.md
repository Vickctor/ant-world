# ADR-0188: A nászrepülés: feltételek, nevelés, a nap és a csillagok

- **Állapot:** Javaslat
- **Dátum:** 2027-01-01

## Kontextus

Az M6 a játék célja: nyáronta egyszer szárnyas királynők és hímek repülnek ki ([ADR-0074](0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md), [ADR-0126](0126-naszrepules-a-vegen.md)). A számokat és a menetét itt kell rögzíteni.

## Döntés

- **Feltételek:** egy átvészelt tél (gyerekmódban nem kell), elég dolgozó (gyerek 60, normál és realisztikus 80), legalább egyéves, erős királynő, 4 kerti órán át 35% fölötti cukor és fehérje, két fiókakamra, valamint a Lárvalakoma és a Királynői udvartartás. A királynő lapja sorolja fel őket.
- **Nevelés:** tavasztól augusztus végéig indul el magától, ha minden megvan; a játékos kikapcsolhatja. A dolgozók 15%-ának megfelelő szárnyas nő (8–60), ötből kettő királynő. Kb. 40 biológiai nap alatt nőnek fel, és esznek.
- **A nap:** a repülést a játékos indítja, júniustól szeptemberig, nappal, esőmentes időben. Három jó jel van: meleg, pára eső után, szélcsend. Két jó jelnél a játék kártyán is felajánlja.
- **A kirepülés:** 3 perc gyülekezés és 7 perc felszállás. A dombon az őrök és az osztagok védenek, különben a pók és a többi ragadozó visz belőlük; a levegőben a jó jelek száma dönt.
- **Csillagok:** egy jár, ha legalább egy királynő messzire jut, kettő 40%-tól, három 70%-tól. Az eredmény a győzelmi oldalra, a krónikába és az év-albumba kerül. Ha egy évben nem volt repülés, az „nehéz év”, büntetés nélkül.
- **Utána:** az öreg királynő marad, a kolónia él tovább, jövő nyáron újra lehet.
- Őszig itthon maradt szárnyasok elpusztulnak; ez nem veszteség a dolgozók között.
- A számok a balanszfájlban vannak (`src/content/balance/flight.ts`), az M11-05 hangolta őket ([ADR-0189](0189-kiegyensulyozas-egy-teljes-jatek.md)). A kirepülés ideje és a fejlődés irodalmi adat, a többi becslés.

## Következmények

- 84-es mentésséma. A régi kolónia minden adata megmarad; a repülés előtti évei nem számítanak „nehéz évnek”.
- A szárnyasok nem egyedi hangyák a modellben, hanem egy csapat létszámmal és fejlettséggel: olcsó, és élőben meg távollétben ugyanaz.
- A kirepülés napján a többi fészek szárnyasai is felszállnak a képen. Ez csak látvány.

## Elvetett lehetőségek

- **Magától induló kirepülés:** a játék legfontosabb döntését venné el.
- **A játék vége a repülésnél:** a tulajdonos szerint a kolónia él tovább.
- **Utódlás (lánykirálynő átveszi a fészket):** az MVP után.
