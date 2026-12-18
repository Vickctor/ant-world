# ADR-0087: Folyamatos halk zene, alapzaj nélkül

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-18
- **Lépés:** M5-01 utáni hangolás (felülírja az [ADR-0084](0084-hang-kodbol.md) zenei és alapzajra vonatkozó részét)

## Kontextus

Az M5-01 óta a kert hangja alatt mindig szólt egy folyamatos réteg: a szél (barna zaj, lassú hullámzással) és meleg napokon a rovarzümmögés. A tulajdonos szerint ez zúgó és zavaró. A zene közben ritka volt: 2,5–5 percenként egy 8–11 másodperces dallam, köztük csak ez az alapzaj szólt.

A tulajdonos döntései (2026-12-18):

- **Nincs folyamatos alaphang:** a szél és a zümmögés megszűnik.
- **A kert rövid hangjai maradnak:** madárcsicsergés, tücsökciripelés, a hangyák neszezése közelről, és az eső, de csak esőben.
- **Folyamatos halk zene:** a dallamok egymás után szólnak, rövid szünetekkel, nem pár percenként.

## Döntés

- **`AmbienceMix`:** a `wind` és a `hum` réteg megszűnik; marad az eső, a madarak, a tücskök, a neszezés és a tompítás. Az `AmbienceSynth` nem kelt szél- és zümmögésréteget, a zajforrás csak fehér zaj.
- **Zene** (`content/balance/audio.ts`, `melody`): az első dallam 3 másodperccel a hang indulása után szól. Utána az `AudioDirector` minden dallam után a dallam hosszát (16 ütés) és egy 1,5–5 másodperces szünetet vár, majd jön a következő.
- **Tartott akkord:** mivel a dallamok egymást érik, az alattuk tartott kvint csak a dallamok kb. 30%-ában szól (`chordChance`), és halkabban, hogy ne váljon új alapzúgássá.
- **Hangerő:** a dallam hangjai kb. negyedével halkabbak, hogy a folyamatos zene a háttérben maradjon.

## Következmények

- Csendes pillanatokban (éjjel tücskök nélkül, hidegben) csak a zene szól; ez a cél.
- A szél hiánya miatt az időjárás csak az esőben és a madarak elhallgatásában hallatszik.
- A zene ismétlődőbbnek hathat, mint ritka dallamokkal; a hangsor, a hossz és a szünet a `audio.ts`-ben hangolható.

## Elvetett lehetőségek

- **Halkabb szél és zümmögés:** a tulajdonos maga a folyamatos alaphangot nem kérte, nem csak a hangerejét.
- **Gyakoribb, de továbbra is szakaszos dallamok** (fél–másfél percenként): a tulajdonos a folyamatos zenét választotta.
- **Minden kerti hang kikapcsolása:** a rövid, időnkénti hangok nem zavaróak, és élővé teszik a kertet.
