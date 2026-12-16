# ADR-0070: Feromonút

- **Állapot:** Elfogadva (MS-06)
- **Dátum:** 2026-12-16

## Kontextus

Az [ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md) szerint a játékos a felszínre rajzolt utakkal is irányít: a hangyák ezeket követik, gyorsabban járnak rajtuk, és az út a használattól él.

A tulajdonos döntései (2026-12-16):

- az utat **hangyák rakják le**: a rajz csak terv, 1–3 szabad hangya végigjárja, és onnantól él;
- **csak a teherrel hazatérők** erősítik; ha a forrás elfogy, az út 1–2 kerti óra alatt eltűnik, az eső elmossa;
- erős úton **legfeljebb 25%-kal gyorsabbak, és az út vonz**: egy kis kerülőt megér, és a végénél lévő munkára szívesebben mennek;
- egyszerre **három út**, mindegyik a bejárattól indul.

## Döntés

- **Az út** (`Trail`): a bejárattól induló vonal 20 mm-enként egy ponttal (60–900 mm), és egy erősség 0 és 1 között. `DrawTrail { points }` rajzolja, `ClearTrail { slot }` törli.
- **Lerakás:** a `TrailSystem` másodpercenként legfeljebb három szabad hangyát küld a terv lerakására (`TASK_TRAIL`, `TrailLaying`). Addig nem szabadok, osztagba sem hívhatók. Aki végigér, a hiányzó erősség 45%-át adja hozzá: egy hangya után 45%, három után 83%. Esőben, hőségben és riadókor bent várnak, és utána újrakezdik; a terv megmarad. Ha nincs járható út, a terv megszűnik, és hír szól róla.
- **Erősítés:** aki élelmet vagy mézharmatot visz haza az úton, a megtett hossz arányában erősíti (egy teljes hossz a hiányzó rész 22%-a).
- **Halványulás:** exponenciális, átlagosan 47 perc élettartammal, esőben 8 perccel. 7% alatt az út megszűnik. Használat nélkül ez nagyjából két óra, esőben húsz perc.
- **Sebesség:** az úton járó minden hangya `1 + 0,25 × erősség`-szer gyorsabb.
- **Útválasztás:** amíg van élő út, a felszíni rács minden úton kívüli cellája lépésenként 6-tal drágább (egy egyenes lépés 10). Így egy kb. 30%-kal hosszabb út is megéri. Az elkerülő jelölés ennél jóval drágább, tehát azt út sem írja felül. A rács csak akkor változik, amikor egy út élni kezd vagy megszűnik; az erősség az útvonalat nem befolyásolja.
- **Munkaválasztás:** az út végétől 60 mm-en belüli munkák pontszáma `1 + erősség`-szeres. A gyűjtő jelölés háromszoros szorzója ettől függetlenül hat.
- **Távolléti pár:** a halványulás ugyanaz a rendszer. A lerakók a megtett távolsággal haladnak (`layTrails`), a fuvarok a forduló hosszával erősítik az utat, és a felszíni szakasz rövidebb ideig tart (`reachAlong`). Az út akkor számít, ha a munka a végénél van, és az út legfeljebb 1,3-szor hosszabb az egyenesnél. Az erősítés és a halványulás zárt képlet, ezért egy hosszú lépés ugyanazt adja, mint sok rövid.
- **Mentés:** 37-es séma, `directives.trails`. A régebbi mentésben nincs út. Az állapot-hashbe csak akkor kerül, ha van.
- **Felület:** „Új út” gomb az osztagok fölött (U), húzással rajzolás, Esc; utanként egy kártya azzal, hová vezet és milyen erős. A kertben a terv szaggatott vonal, amit a lerakók folytonosra töltenek; az élő út derengő sáv, és minél erősebb, annál jobban látszik.

**Saját döntéseim**, amikről a tulajdonost nem kérdeztük: a 45% és a 22%, az esőben töltött élettartam, a 60 mm-es kör, a kétszeres vonzás, a rajz hosszának határai, és hogy a terv esőben megmarad.

## Források

- A *Lasius niger* nyomának átlagos élettartama kb. 47 perc: Beckers, Deneubourg és Goss 1992, *Insectes Sociaux* 39: 59–72 ([doi:10.1007/BF01240531](https://doi.org/10.1007/BF01240531)).
- A nyomferomon és az út ismerete együtt 25%-kal gyorsabb járást ad: Czaczkes, Grüter, Jones és Ratnieks 2011, *Biology Letters* ([PMC3130237](https://pmc.ncbi.nlm.nih.gov/articles/PMC3130237)).

Mindkettőnek csak a kivonatát olvastuk.

**Egyszerűsítések:**

- A 25% a forrás szerint csak azoknál a hangyáknál jelentkezik, amelyek az utat is ismerik. A játékban minden hangya megkapja.
- A valódi hangya maga dönt arról, hová rak nyomot. Itt a játékos rajzolja, és a lerakók élelem nélkül is végigjárják.
- Hogy az eső mennyi idő alatt mossa el, becslés.

## Mérés

Élőben, 60 dolgozós kolóniával: három hangya egy percen belül lerakta a levéltetvekhez vezető utat, 0,82-es erősséggel. Óránként kb. nyolc fejőfordulóval egy óra múlva 0,5 körül volt; eső kb. 17 perc alatt tüntette el.

`pnpm balance`, normál mód, három seed, tétlen játékossal: a 7. napon 138 / 148 / 151 hangya, ugyanannyi, mint az MS-04 után. A játékos utat nem rajzol, tehát a görbe csak azt mutatja, hogy út nélkül semmi nem változott.

`pnpm calibrate`: a távollétben behordott élelem az élőhöz képest átlagosan 1,04-szeres. Ez is út nélküli mérés; az úttal töltött távollétet egységtesztek őrzik (`awayTrails.test.ts`), az élővel nem mértük össze.

## Következmények

- Az út a fejők és az osztagok forgalmából él. Kevés fuvarnál közepes erősségen áll be, üres helyre rajzolva két órán belül eltűnik.
- Az őrhely az úton (MS-10) és a felszíni építés (fedett út) ugyanerre a vonalra épülhet.
- Az úton járók a rácscellák zsúfoltsági szabályát is követik: egy nagyon forgalmas úton egymást kerülgetik.
