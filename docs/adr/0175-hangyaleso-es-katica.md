# ADR-0175: Hangyaleső és katica: lesben állók közös alapon

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-31

## Kontextus

Az MV-04 ([ADR-0167](0167-eleven-erdo.md)) két új állatot hoz, amelyek hatnak a kolóniára: a hangyaleső lárváját a homoktölcsérével és a kifejlett katicát a levéltetveken. Az MV-05 varangya és gyíkja is lesből támad majd.

## Döntés

- **Közös alap a lesben állóknak** (`domain/ambush`): az `AmbushSystem` tudja, hogyan lesz valaki áldozat, mennyi a legtöbb, és mi történik távollétben. Ami fajonként más (mikor jön, hová, mikor megy el), azt az `AmbushHabit` adja.
- **A hangyaleső** legfeljebb két tölcsért ás, a laza, csupasz talajba, a hangyák útjai közelébe. A ráfutó hangyák 37%-át fogja el (Larabee és Suarez 2015: 117 találkozásból 36,8%), a többi kimászik. Egy látogatás normál módban legfeljebb 5 hangyába kerül, gyerekmódban egybe sem.
- **Eső után** a tölcsér tönkremegy, és a lárva három kerti óra alatt ássa újra.
- **Védekezés:** elűzni nem lehet. A kártya „Kerüljék ki” gombja elkerülő jelölést tesz rá; út is vezethet mellette. Amíg senki nem látta, nem jelenik meg sem a képen, sem a térképen.
- **A katica** ismert tetűtelepre repül, naponta átlagosan fél alkalommal, és hatpercenként egy tetűt eszik. Nyolcat mindig meghagy. Három őr vagy osztagtag a növény tövénél elkergeti.
- **78-as séma:** az `ambushes` és a `ladybird` állapot. A régi mentés üres listával indul, hangyát nem veszít.
- **A tölcsér képe** lapos korongra vetített kúp: a talaj hálója nem változik. Ami benne van (lárva, hangya), a látósugár mentén a talaj síkjáig közelítve rajzolódik. A tölcsérbe eső kavics és gally a föld alá süllyed.

## Következmények

- A varangy és a gyík új `AmbushKind` lesz, saját szokással és képpel; a szabály, a mentés és a kártya marad.
- A tölcsér helyét az `app/looseSoil.ts` szűri: gyökér, avar, fűcsomó és nagyobb kő mellé nem kerül.
- A katica és a tetűtelep mérete összefügg: egy növényen legfeljebb 60 tetű él, ezért eszik keveset. Ha a telepek nőnek, a számait újra kell nézni.
- A hangyaleső számai közül csak az elfogási arány és a tölcsér mérete jön mérésből; a gyakoriság és a felső korlát a játéké.

## Elvetett lehetőségek

- **Valódi mélyedés a talajban** (`SurfaceTerrain.raise`): a rács 5 mm-es, a tölcsér 34 mm széles, így szögletes lett volna, és minden ásás az útkeresést is újraszámolta volna.
- **Osztag a hangyaleső ellen:** a lárva a homokban védve van, a harcnak nem lenne értelme.
