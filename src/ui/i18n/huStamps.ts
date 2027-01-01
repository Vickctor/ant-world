/**
 * The field journal's stamps (M2-07, ADR-0041): their names, what earns them, one interesting
 * sentence each about the black garden ant (Lasius niger), and where that sentence comes from.
 * The sentences were checked against the papers named; where a popular figure did not hold up
 * (the queen's 28¾ years, colonies of 40 000), the papers' own numbers stand here.
 */
export const HU_STAMPS = {
  label: 'Bélyegzők',
  count: '{earned} / {total} bélyeg',
  fresh: 'új',
  missing: '{name} (még nincs meg)',
  group: {
    brood: 'Fiókák',
    size: 'Létszám',
    garden: 'Az erdő',
    time: 'Idő az erdőben',
    observer: 'Megfigyelő',
  },
  name: {
    firstEgg: 'Az első pete',
    firstPupa: 'Az első báb',
    firstWorker: 'Az első dolgozó',
    firstFlight: 'Az első nászrepülés',
    workers25: '25 dolgozó',
    workers50: '50 dolgozó',
    workers100: '100 dolgozó',
    workers200: '200 dolgozó',
    aphids: 'Levéltetű-telep',
    honeydew: 'Mézharmat',
    insect: 'Rovar',
    seeds: 'Mag',
    biscuit: 'Makk és mogyoró',
    apple: 'Lehullott gyümölcs',
    rain: 'Átvészelt eső',
    day: 'Egy nap',
    week: 'Egy hét',
    month: 'Egy hónap',
    year: 'Egy év',
    observed1: 'Első megfigyelés',
    observed5: 'Öt megfigyelés',
    observed15: 'Minden megfigyelés',
  },
  goal: {
    firstEgg: 'A királynő lerakja az első petét.',
    firstPupa: 'Egy lárva bebábozódik.',
    firstWorker: 'Kikel az első dolgozó.',
    firstFlight: 'Kirepülnek a fiatal királynők.',
    workers25: '25 dolgozó él egyszerre.',
    workers50: '50 dolgozó él egyszerre.',
    workers100: '100 dolgozó él egyszerre.',
    workers200: '200 dolgozó él egyszerre.',
    aphids: 'A felderítők levéltetveket találnak.',
    honeydew: 'Egy hangya mézharmatot szív fel.',
    insect: 'Egy hangya rovarból vesz falatot.',
    seeds: 'Egy hangya magból vesz falatot.',
    biscuit: 'Egy hangya egy megrepedt makk belét rágja.',
    apple: 'Egy hangya egy lehullott gyümölcs levét issza.',
    rain: 'A kolónia kivár egy esőt.',
    day: 'Egy nap telik el az erdőben.',
    week: 'Egy hét telik el az erdőben.',
    month: 'Egy hónap telik el az erdőben.',
    year: 'Egy év telik el az erdőben.',
    observed1: 'Elkészül az első megfigyelésed.',
    observed5: 'Öt megfigyelésed készül el.',
    observed15: 'Mind a 15 megfigyelésed elkészül.',
  },
  fact: {
    firstEgg:
      '23 °C-on nagyjából hat hét kell ahhoz, hogy a királynő első petéjéből járó dolgozó legyen; hűvösebben ez tovább tart.',
    firstPupa:
      'A kifejlett lárva selyemgubót sző, és abban bábozódik be, ezért a halaknak és madaraknak árult „hangyatojás” valójában gubóba zárt báb.',
    firstWorker:
      'A frissen kikelt dolgozó még világos és puha, a páncélja csak néhány nap alatt keményedik meg.',
    firstFlight:
      'A fiatal királynő egyetlen napon párzik, egy vagy néhány hímmel, és egész életében az akkor kapott spermiumokkal termékenyíti meg a petéit.',
    workers25:
      'A fiatal királynő egyedül és táplálék nélkül neveli fel az első dolgozóit a zsírtartalékából és a már fölösleges repülőizmaiból, ezért ezek kisebbek a későbbieknél.',
    workers50:
      'A hangyák szájtól szájig adják át egymásnak a táplálékot; ezt trofallaxisnak hívják.',
    workers100:
      'Az élelmet találó dolgozó hazafelé a potroha hegyével illatnyomot pöttyöz a talajra az utóbeléből, és ez a nyom vezeti a társait az élelemhez.',
    workers200:
      'Egy kifejlett kolóniában néhány száztól több ezerig terjed a dolgozók száma, a legnagyobbakban 10 000 is lehet.',
    aphids:
      'A fekete kerti hangyák őrzik a levéltetveiket: elkergetik a katicalárvákat, vagy a levél széléig cipelik és ledobják őket.',
    honeydew:
      'Ha a hangya a csápjával megtapogatja a levéltetvet, az kipréseli és kitartja neki az édes mézharmatcseppet.',
    insect:
      'A felnőtt dolgozók főleg cukorból élnek, de a növekvő lárváknak és a petéző királynőnek fehérje kell, például a hazahordott rovarokból.',
    seeds:
      'Egyes magokon, például a vérehulló fecskefűén és az illatos ibolyáén, zsíros függelék ül: a hangyák hazaviszik, a függeléket felhasználják, a magot pedig a hulladékkupacra dobják, ahol kicsírázhat.',
    biscuit:
      'A felnőtt hangya nem tudja lenyelni a szilárd falatot: a nedvét nyalja fel, a szilárd darabkák pedig egy kis szájüregi zsebben gyűlnek össze, és golyócskaként köpi ki őket.',
    apple:
      'A dolgozók az édes levet a begyükben, egy tágulékony „közös gyomorban” viszik haza, és onnan etetik vele a társaikat.',
    rain: 'A szárnyas királynők és hímek meleg, szélcsendes nyári napokon, többnyire júliusban és augusztusban repülnek ki párzani.',
    day: 'A fekete kerti hangya Európa egyik leggyakoribb hangyája, és kedveli a kerteket, a gyepet, a járdákat és a városokat.',
    week: 'Egy természetbúvárnál tartott fekete kerti hangya királynő csaknem 19 évig élt.',
    month:
      'Laborban a dolgozók átlagosan nagyjából egy évig éltek, a legidősebbek csaknem három évig.',
    year: 'Télen a királynő abbahagyja a petézést, és a kolónia csak lárvákkal telel át.',
    observed1:
      'A hangya az első lábán lévő kis fésűvel tisztogatja a csápjait: egy rokon fajnál, ha a fésűt eltávolították, a csáp elpiszkolódott, és a hangya rosszabbul érezte a szagokat.',
    observed5:
      'Pierre Huber genfi természettudós már 1810-ben könyvet írt a hangyák szokásairól: üveglapot illesztett a fészek oldalához, hogy belásson.',
    observed15:
      'Egy fekete kerti hangya már egyetlen út után jobban bízik a saját emlékezetében, mint a társai illatnyomában.',
  },
  source: {
    firstEgg: 'Konu, Kulmuni és Viljakainen (2023), Insect Molecular Biology 32: 11–25',
    firstPupa: 'Tragust és mtsai (2013), BMC Evolutionary Biology 13: 225',
    firstWorker: 'Kramer, Schaible és Scheuerlein (2016), Experimental Gerontology 85: 18–23',
    firstFlight: 'Boomsma és Van der Have (1998), Molecular Ecology 7: 1709–1718',
    workers25:
      'Fedoseeva és Grevtsova (2020), Russian Entomological Journal 29: 410–420; Kramer és mtsai (2016)',
    workers50: 'Buffin, Mailleux, Detrain és Deneubourg (2011), Insectes Sociaux 58: 177–183',
    workers100:
      'Beckers, Deneubourg és Goss (1992), Insectes Sociaux 39: 59–72; Bestmann és mtsai (1992), Angewandte Chemie 31: 795–796',
    workers200:
      'Collingwood (1979), Fauna Entomologica Scandinavica 8; Okrutniak és mtsai (2020), Insects 11: 433',
    aphids: 'El-Ziady és Kennedy (1956), Proc. R. Ent. Soc. London (A) 31: 61–65',
    honeydew: 'Detrain és mtsai (2010), Physiological Entomology 35: 168–174',
    insect: 'Csata és Dussutour (2019), Myrmecological News 29: 111–124',
    seeds: 'Servigne és Detrain (2008), Insectes Sociaux 55: 220–230',
    biscuit: 'Eisner és Happ (1962), Psyche 69: 107–116, egy rokon hangyanemen (Camponotus)',
    apple: 'Eisner és Happ (1962), Psyche 69: 107–116',
    rain: 'Hart és mtsai (2018), Ecography 41: 877–888',
    day: 'Collingwood (1979), Fauna Entomologica Scandinavica 8',
    week: 'Kutter és Stumper (1969), Jaimes-Nino és Oettler (2025) nyomán, Biological Reviews 100: 2071–2083',
    month: 'Kramer, Schaible és Scheuerlein (2016), Experimental Gerontology 85: 18–23',
    year: 'Kramer, Schaible és Scheuerlein (2016), Experimental Gerontology 85: 18–23',
    observed1: 'Mizutani és mtsai (2021), Insects 12: 773, egy rokon fajon (Camponotus japonicus)',
    observed5: 'Huber (1810): Recherches sur les mœurs des fourmis indigènes. J. J. Paschoud',
    observed15:
      'Grüter, Czaczkes és Ratnieks (2011), Behavioral Ecology and Sociobiology 65: 141–148',
  },
  detail: {
    // "Megszerezve: 2026. december 15., a napló 3. napján"
    earned: 'Megszerezve: {date}, a napló {day}. napján',
    missing: 'Még nincs meg.',
    source: 'Forrás: {source}',
    pick: 'Válassz egy bélyeget, és elolvashatod, mit tudunk róla.',
  },
  notice: {
    one: 'Új bélyeg a naplóban: {name}',
    // "3 új bélyeg a naplóban"
    many: '{count} új bélyeg a naplóban',
    open: 'Megnyitom a naplót',
    dismiss: 'Elteszem',
  },
} as const;
