# ADR-0071: Őrség és őrhelyek

- **Állapot:** Elfogadva (MS-10)
- **Dátum:** 2026-12-16

## Kontextus

Az [ADR-0060](0060-strategiai-irany-a-kert-mint-ellenfel.md) szerint a kolóniának legyen állandó védelme is, ne csak az egy-egy feladatra küldött osztag. A portyázó pók ([ADR-0067](0067-portyazo-pok-es-riado.md)) adja az értelmét.

A tulajdonos döntései (2026-12-16):

- **egy közös létszám:** az őrség a munkamegosztás új sora; a létszám egyenlően oszlik el a kijelölt őrhelyek között, őrhely nélkül mind a bejáratot őrzik;
- a pókot **már 8 hangya elriassza** az eddigi 12 helyett; a kisebb őrség hazaüzen, és ezt egy hír mutatja;
- az őrök **behívhatók az osztagba**, ők mennek elsőnek, és feloszlatás után visszatérnek; addig az őrhelyük gyengébb;
- **éjjel is őrködnek**; esőben, nagy hőségben és riadókor bemennek.

## Döntés

- **Munka:** `guard`, a nyolcadik arány. Alapból 0, tehát aki nem nyúl hozzá, annál semmi nem változik. Nem tartozik az éjjel csökkenő kinti munkák közé.
- **Őrhely** (`Post`): egy hely, és egy őrcsapat, ami belül ugyanolyan `Squad`, mint a játékosé. Így a kimenetel, az eső elől behúzódás és a harc ugyanaz a kód. `PlacePost { x, z }` jelöli ki, `RemovePost { slot }` törli; legfeljebb három lehet. A bejárat őrhelye (0. hely) magától jön létre, amíg nincs kijelölt.
- **Az őrök névre szólnak** (`Guards`). A `GuardSystem` másodpercenként feltölti vagy csökkenti a létszámot az elosztás szerint, és kiegyenlíti az őrhelyeket. Az osztagba hívott őr helyét fenntartja, mást nem küld a helyére.
- **Pók:** ha az őrhely 100 mm-es körébe ér, a legalább 8 fős őrség rátámad. A helyétől 220 mm-nél messzebb nem követi. A kisebb őrség egyszer hazaüzen (`GuardsWarned`), és nem támad. A riadót a játékos fújja meg; a kolónia magától senkit nem hív haza.
- **Védett kör:** az erős őrhely 100 mm-es körében a pók nem támad magányos hangyára.
- **A harc vége:** az őrök visszamennek a helyükre, és hír mondja el, hogyan végződött és hány hangyába került (`GuardsFought`). Nem osztagvadászatként számít, de az elűzött pók a küldetésben és a krónikában igen.
- **A pók küszöbe:** az idegessége a szükséges létszám 23%-a, vagyis 7 rátámadt hangya. Nyolcból egyet elveszíthet az őrség úgy, hogy a pók még fut. Az esély szavai ehhez igazodnak: 8 alatt kevés, 8–9 kockázatos, 10–14 jó esély, 15-től biztos. Ez a játékos osztagaira is érvényes.
- **Távolléti pár:** a létszám és az elosztás ugyanaz a rendszer. Harc távollétben nincs; ha van legalább egy erős őrhely, a pók nem visz el senkit.
- **Mentés:** 38-as séma, `directives.guard` (őrhelyek, behívott őrök) és a `guard: 0` a két beosztástáblában. Az állapot-hashbe csak akkor kerül, ha van őrség.
- **Felület:** „Őrség” sor a munkamegosztásban; „Új őrhely” gomb (O, Esc) a jobb oldali panelen; őrhelyenként egy kártya azzal, mit őriz, hányan vannak ott, és elegen vannak-e a pókhoz. A kertben citromsárga zászló és kör. A panel gombjai egymás mellé kerültek a kártyák fölé, a kártyák pedig görgethetők, ha sok van.

**Saját döntéseim**, amikről a tulajdonost nem kérdeztük: a három őrhely, a 100 és a 220 mm, a védett kör, hogy távollétben egy erős őrhely az egész kolóniát megvédi, és hogy az őrök más rovarral nem foglalkoznak.

## Forrás

- Novgorodova 2015, *European Journal of Entomology* 112: 688–697 ([doi:10.14411/eje.2015.077](https://doi.org/10.14411/eje.2015.077)): egyes erdei hangyáknál (*Formica*) külön őrök védik a levéltetveket. A *Lasius niger* gyűjtőit a cikk nem specializáltnak írja le.

**Egyszerűsítés:** a játék hangyájának, a *Lasius niger*-nek a forrás szerint nincsenek külön őrei. Az állandó őrség és a 8-as küszöb játékszabály, nem mért viselkedés.

## Mérés

400 szimulált összecsapás létszámonként, normál módban, harmadnyi veszteségnél visszavonulással:

| Hangyák | Elűzi a pókot | Átlagos veszteség |
| --- | --- | --- |
| 6 | 0% | 2,0 |
| 7 | 65% | 1,0 |
| 8 | 87% | 0,6 |
| 10 | 97% | 0,6 |
| 16 | 99,8% | 0,6 |

Az egész játékban négy seeddel: a 10 fős őrség mind a négyszer elűzte a pókot, 0–1 hangya veszteséggel; a 4 fős egyszer sem támadt, és háromszor üzent haza (egyszer a pók nem járt arra).

`pnpm balance` és `pnpm calibrate`: őrség nélkül futnak, és az eredményük ugyanaz, mint az MS-06 után (behordott élelem 1,04).

## Következmények

- Az őr nem gyűjt és nem pihen, ezért az őrség ára a kieső munka. Nyolc őr egy 60 fős kolóniánál komoly döntés.
- Három őrhelyhez 24 őr kell, hogy mindegyik bírjon a pókkal.
- A hálószövő pók (MS-12) és a nagy események (MS-21-től) erre az őrségre építhetnek.
