# ADR-0117: Évszakos lomb, szél és ködbe vesző erdő

- **Állapot:** Elfogadva (MR-05; a tulajdonos átvételével)
- **Dátum:** 2026-12-23

## Kontextus

Az MR-05 magába olvasztotta az M7-03c követelményeit: őszi szín, lombhullás, csupasz téli ágak, szél, és hogy ami eltakarja a nézett helyet, áttetsző legyen. A kertet egy Blenderből sütött sövény és kerítés zárta le, amely a 20 m-es erdő köré már nem illett.

## Döntés

- **Minden levélnek saját száma van.** Sütéskor a játék a háló összefüggő részeiből felismeri a leveleket (`leafMarks`), és csúcsonként eltárolja a levél számát és azt, mennyire hajlítja a szél. A shader ebből dönt: mikor sárgul, milyen színű lesz, mikor hullik le. Nincs új modell és újrasütés évszakonként.
- **Az év napjából számolt lombállapot** (`leafYear`): színeződés szeptember elejétől, hullás szeptember végétől november végéig, kihajtás március közepétől. A fenyő zöld marad. A modell nem változott.
- **Szél az időjárás szerint** (`PlantLife`), a fű és a lomb közös órájával. A „Kevesebb mozgás” az egészet megállítja, eddig a fű ilyenkor is mozgott.
- **Áttetsző takarás:** a kamera és a nézett hely közötti kúpban a növények képpontjainak nagy része kimarad, 1,5 m-nél közelebbi kameránál.
- **A részletességi szintek képpontonként váltják egymást** 0,45 s alatt, ugrás helyett.
- **A háttér három sor fatörzs a ködben**, shaderből rajzolva (`HorizonMaterial`). A sütött kerti háttér, a receptje és a képe megszűnt.
- **Barna, avarszínű erdőtalaj** a zöld festék helyén; a 2 m-es és a 20 m-es rész messziről ugyanazt a képet mutatja.

## Következmények

- A ködnek eddig állandó nappali színe volt, mert a `Fog` lemásolta a kapott színt; most a napszakot követi.
- A kamera 8 m helyett 27 m-ig lát, hogy a túlsó erdőszél is látsszon.
- Az évszakos lomb csak a bokrokon és a csemetéken él; a nagy fák lombja a képen kívül van. A télen is virágzó aljnövényzet az M7-04-re marad.

## Elvetett lehetőségek

- **Évszakonként külön modell:** négyszeres letöltés és újrasütés váltáskor.
- **Valódi átlátszóság a takaró növényeken:** rendezést kíván, és a levelek egymáson átlátszanának; a pontozott kihagyás ezt elkerüli.
