/**
 * The colony's chronicle (M2-07c, ADR-0040, ADR-0043): the lines the model wrote, one short
 * sentence each and a longer one behind „Bővebben”. They tell only what the simulation
 * recorded, and give the ants no feelings.
 */
export const HU_CHRONICLE = {
  intro: 'A kolónia története napról napra: a fontos események, naponta legfeljebb öt.',
  empty: 'Még nem történt semmi, amit a krónika feljegyzett volna.',
  emptyFilter: 'Ebben a csoportban még nincs bejegyzés.',
  filters: 'Szűrés',
  filter: {
    all: 'Mind',
    brood: 'Szaporodás',
    colony: 'Kolónia',
    garden: 'Erdő és időjárás',
    food: 'Élelem',
    loss: 'Veszteség',
    season: 'Évszak és idő',
    queen: 'Királynő',
  },
  hidden: 'és még {count} kisebb esemény ezen a napon',
  source: 'Forrás: {source}',
  more: 'Bővebben',
  less: 'Kevesebbet',
  showAnt: 'Megnézem',
  someone: 'Egy ismerős hangya',
  line: {
    stamp: 'Új bélyeg a naplóban: {stamp}.',
    favourite: {
      age: 'Elment {name}, az egyik kedvenced: {days} napot élt, és megöregedett.',
      hunger: 'Elment {name}, az egyik kedvenced: {days} napot élt, és éhen pusztult.',
      thirst: 'Elment {name}, az egyik kedvenced: {days} napot élt, és szomjan pusztult.',
      fight: 'Elment {name}, az egyik kedvenced: {days} napot élt, és harcban esett el.',
      spider: 'Elment {name}, az egyik kedvenced: {days} napot élt, és elkapta egy pók.',
      wild: 'Elment {name}, az egyik kedvenced: {days} napot élt, és egy veszélyes erdőrészben veszett oda.',
      bird: 'Elment {name}, az egyik kedvenced: {days} napot élt, és felcsípte egy madár.',
      antlion:
        'Elment {name}, az egyik kedvenced: {days} napot élt, és egy hangyaleső tölcsérébe csúszott.',
      toad: 'Elment {name}, az egyik kedvenced: {days} napot élt, és bekapta egy varangy.',
      lizard: 'Elment {name}, az egyik kedvenced: {days} napot élt, és elkapta egy gyík.',
      flood: 'Elment {name}, az egyik kedvenced: {days} napot élt, és vízbe fulladt.',
      farewell: '{name}, az egyik kedvenced, {days} nap után elbúcsúzott, és kisétált az erdőből.',
    },
    leaderLost: 'Elment {name}, egy csapatvezető: {count} sikeres utat vezetett végig.',
    queenWeakened: '{name} királynő legyengült: kevesebb petét rak.',
    queenRecovered: '{name} királynő felépült, újra teljes erővel petézik.',
    queenRaised: 'A dolgozók új királynőt neveltek: {name} elkezdett petézni.',
    flight: 'Nászrepülés, {stars} csillag: {count} fiatal királynő jutott messzire.',
    alatesGrown: 'Kinőtt a szárnyasok szárnya: {count} fiatal királynő várja a nászrepülést.',
    alatesGone: 'Elmaradt a nászrepülés: {count} szárnyas itthon pusztult el.',
    queenAgeing: '{name} királynő öregszik: már csak fiatalkori petéi {percent}%-át rakja.',
    farewell: {
      age: '{name} megöregedett, és elpusztult.',
      hunger: '{name} éhen pusztult.',
      thirst: '{name} szomjan pusztult.',
      fight: '{name} elesett a harcban.',
      spider: '{name} a pók áldozata lett.',
      wild: '{name} egy veszélyes erdőrészben veszett oda.',
      bird: '{name} egy madár csőrébe került.',
      antlion: '{name} egy hangyaleső tölcsérébe csúszott.',
      toad: '{name} egy varangy nyelvére ragadt.',
      lizard: '{name} egy gyík szájába került.',
      flood: '{name} vízbe fulladt a felhőszakadásban.',
      farewell: '{name} elbúcsúzott, és kisétált az erdőből.',
    },
    famineBegan: {
      hunger: 'Elfogyott az élelem: a kolónia éhezik.',
      thirst: 'Elfogyott a víz: a kolónia szomjazik.',
    },
    famineEnded: {
      hunger: 'Véget ért az éhezés.',
      thirst: 'Véget ért a szomjazás.',
    },
    feast: {
      biscuit: 'Lakoma: a hangyák egy egész kekszmorzsát hordtak haza.',
      apple: 'Lakoma: a hangyák egy egész almaszeletet hordtak haza.',
      wildApple: 'Lakoma: a hangyák egy lehullott vadalma minden levét hazahordták.',
      wildPear: 'Lakoma: a hangyák egy lehullott vadkörte minden levét hazahordták.',
    },
    hunt: {
      beetle: 'Az osztagod elejtett egy futóbogarat.',
      nymph: 'Az osztagod elejtett egy poloskalárvát.',
      larva: 'Az osztagod elejtett egy katicalárvát.',
      caterpillar: 'Az osztagod elejtett egy hernyót.',
      spider: 'Az osztagod legyőzött egy farkaspókot!',
      carabus: 'Ritka zsákmány: az osztagod elejtett egy aranyos futrinkát!',
      grub: 'Ritka zsákmány: az osztagod elejtette egy szarvasbogár lárváját!',
      elater: 'Ritka zsákmány: az osztagod elejtett egy pattanóbogarat!',
    },
    spider: {
      none: 'Farkaspók járt az erdőben, de egyetlen hangyát sem kapott el.',
      caught: 'Farkaspók járt az erdőben: {count} hangyát kapott el.',
      scared: 'Farkaspók járt az erdőben: {count} hangyát ijesztett haza.',
      driven: 'A hangyáid elűztek egy farkaspókot.',
    },
    bird: 'Éhes vörösbegy vadászott a tisztáson: {count} hangyát kapott el.',
    web: {
      none: 'A hálószövő pók üres hálóval költözött tovább.',
      caught:
        'Egy pók hálót szőtt a hangyák útjára: {count} hangyát fogott el, mielőtt továbbállt.',
      scared:
        'Egy pók hálót szőtt a hangyák útjára: {count} hangyát ijesztett haza, mielőtt továbbállt.',
      torn: 'A hangyáid lebontották az útjukra szőtt pókhálót.',
    },
    antlion: {
      none: 'A hangyák hangyaleső tölcsérére bukkantak, de egyikük sem veszett oda.',
      caught: 'Egy hangyaleső ásott tölcsért a hangyák útja mellé: {count} hangyát fogott el.',
      scared: 'Egy hangyaleső ásott tölcsért a hangyák útja mellé: {count} hangyát ijesztett haza.',
    },
    toad: {
      none: 'Varangy üldögélt a hangyák útja mellett, de egyikük sem veszett oda.',
      caught: 'Varangy üldögélt a hangyák útja mellett: {count} hangyát kapott be.',
      scared: 'Varangy üldögélt a hangyák útja mellett: {count} hangyát ijesztett haza.',
    },
    lizard: {
      none: 'Fürge gyík sütkérezett egy kövön, és egyetlen hangyát sem bántott.',
      caught: 'Fürge gyík sütkérezett egy kövön: {count} hangyát kapott el.',
      scared: 'Fürge gyík sütkérezett egy kövön: {count} hangyát ijesztett haza.',
    },
    wildFound: {
      rottenLog: 'A felderítők megtalálták egy korhadó rönk átjáróját.',
      sandSlope: 'A felderítők egy napos, homokos lejtőre bukkantak.',
      mossHollow: 'A felderítők egy mohás mélyedésre bukkantak.',
    },
    wildOpened: {
      rottenLog: 'Megnyílt az út a korhadó rönkhöz.',
      sandSlope: 'Megnyílt az út a napos lejtőre.',
      mossHollow: 'Megnyílt az út a mohás mélyedésbe.',
    },
    wildLoss: {
      rottenLog: 'A korhadó rönkben egy százlábú kapott el hangyát.',
      sandSlope: 'A napos lejtőn a déli hőség végzett egy hangyával.',
      mossHollow: 'A mohás mélyedésben az összegyűlt esővíz elsodort egy hangyát.',
    },
    cloudburst: {
      dry: 'Felhőszakadás vonult át az erdőn, de a lezárt fészek szárazon maradt.',
      wet: 'Felhőszakadás öntötte el a fészek tetejét, de minden hangya megmenekült.',
      flooded: 'Felhőszakadás öntötte el a fészek tetejét: {count} hangya megfulladt.',
    },
    bounty: {
      bigCaterpillar: 'Nagy lakoma: a hangyák {mg} mg-ot hordtak haza egy hatalmas hernyóból.',
      raspberry: 'Nagy lakoma: a hangyák {mg} mg-ot hordtak haza egy óriási málnából.',
      blackberry: 'Nagy lakoma: a hangyák {mg} mg-ot hordtak haza egy óriási szederből.',
      wildApple: 'Nagy lakoma: a hangyák {mg} mg-ot hordtak haza egy nagy vadalmából.',
      wildPear: 'Nagy lakoma: a hangyák {mg} mg-ot hordtak haza egy nagy vadkörtéből.',
      none: 'Nagy lakoma hullott az erdőbe, de megromlott, mielőtt a hangyák hazahordhatták volna.',
    },
    huntLoss: 'Súlyos veszteség a vadászaton: {count} hangya odaveszett.',
    aphidsEaten: 'Egy katica nagyjából {count} levéltetvet evett meg.',
    ladybirdDriven: 'A hangyák elkergettek egy katicát a levéltetvekről.',
    aphidsGone: 'Elpusztultak az utolsó levéltetvek egy növényen, csak petéik maradtak.',
    peak: 'A kolóniában először él egyszerre {count} dolgozó.',
    winterBegan: 'A kolónia telelni húzódott.',
    winterEnded: 'Véget ért a telelés, a kolónia szétszéledt a fészekben.',
    rain: 'Eleredt az eső.',
    drought: 'Száraz idő köszöntött be.',
    heat: 'Kánikula köszöntött be.',
    snow: 'Havazni kezdett.',
    aphids: 'A felderítők levéltetű-telepet találtak.',
  },
  long: {
    favourite:
      'Az emlékkártyája végleg megmarad: a „Megnézem” gomb megnyitja, és elolvashatod, mit csinált életében. A kedvencek listáján a helye felszabadult.',
    leaderLost:
      'Akivel az élen egy osztag célba ért, tapasztaltabb lett, és a csapata erősebben fogta a rovarokat. Az emléke a krónikában marad.',
    queenWeakened:
      'Tartós éhség vagy szomjúság gyengíti a királynőt. Ha a készlet újra megtelik, lassan felépül.',
    queenRecovered:
      'A királynő ereje helyreállt, a petézését már csak a kora és a készletek szabják meg.',
    flight:
      'A fekete kerti hangya szárnyasai meleg, párás nyári délutánokon repülnek ki. A megtermékenyült királynő leveti a szárnyait, beássa magát, és egyedül neveli fel az első dolgozóit.',
    alatesGrown:
      'A szárnyas királynők és hímek hetekig a fészekben várnak a megfelelő időre. Addig a dolgozók etetik őket.',
    alatesGone:
      'A szárnyasok ősszel már nem repülnek ki, a hímek pedig csak egy nyarat élnek. A királynő lapján te indítod el a nászrepülést.',
    queenRaised:
      'A játék egyszerűsítése: a kerti hangyánál (Lasius niger) a királynő nélkül maradt kolónia a valóságban többnyire lassan elfogy. Más hangyafajok viszont nevelnek utódot.',
    queenAgeing:
      'Ahogy a királynő öregszik, egyre kevesebb petét rak. A kolónia ettől nem fogy el, de lassabban nő. A királynő oldalán a terepnaplóban látod, hogy van.',
    stamp: 'A bélyeget a terepnapló Bélyegzők lapján is megtalálod, egy érdekességgel.',
    farewell:
      'A hangya kártyája emlékként megmarad: a „Megnézem” gomb megnyitja, és elolvashatod, mit csinált életében.',
    famineBegan:
      'A készlet kiürült, és a hangyák egy ideje nem jutnak elég élelemhez vagy vízhez. Ha tartósan így marad, a legidősebbek elpusztulhatnak; több gyűjtő a munkamegosztásban segíthet.',
    famineEnded: 'A készlet újra pótolja a hiányt, a kolónia kiheverte az ínséget.',
    feast:
      'Egy nagy falat egészen elfogyott: a gyűjtők darabonként hordták haza, és a készletbe került.',
    hunt: 'A hangyák együtt erősebbek: körülvették, lefogták, és darabonként hordták haza. Egy élő rovar többszörösét adja annak a fehérjének, amit egy elhullott légy.',
    spider:
      'A pók a magányos hangyákra vadászik; a csapatban járókat és a bejárat környékét elkerüli. A „Mindenki haza” riadó véd ellene, egy legalább 8 fős osztag vagy őrhely pedig el is űzheti.',
    bird: 'A madár a tisztáson járó hangyákat szedi össze; a fészekbe nem jut be. A „Mindenki haza” riadó, az őrhelyek közelsége és a fedett út véd ellene. Amit elejt, azt a gyűjtők hazahordják.',
    web: 'A törpepók a fűszálak közé szövi a hálóját, és ragadós szálakat feszít a földhöz: ezeken akadnak fenn az arra járó hangyák. Kerülőút vagy kerülendő jelölés kivezeti belőle a gyűjtőket, egy legalább 8 fős osztag vagy őrhely pedig lebontja.',
    antlion:
      'A hangyaleső egy fátyolka-szerű rovar lárvája. A tölcsérét laza, száraz homokba ássa: a fala megcsúszik a hangya lába alatt. Kerülendő jelölés vagy másfelé rajzolt út megvédi a hangyákat, és az eső is tönkreteszi a csapdáját.',
    toad: 'A varangy a nyirkos estéken jön elő, és mozdulatlanul várja, hogy valami elmozduljon előtte. Elűzni nem lehet, de nem marad sokáig: kerülendő jelölés, más út vagy a „Mindenki haza” riadó megvédi a hangyákat.',
    lizard:
      'A fürge gyík a kövön melegszik fel, hogy gyors legyen. A legtöbb hangyát békén hagyja: inkább pókot és nagyobb rovart eszik.',
    ladybirdDriven:
      'A levéltetveket fejő hangyák védik a telepet: aki a tetveket eszi, azt megtámadják. Őrhely a növény mellett állandó védelmet ad.',
    wildFound:
      'Vezess feromonutat az átjáróhoz, és a fejlesztések között elindíthatod a megnyitását.',
    wildOpened:
      'A gyűjtők innentől maguktól járnak oda. Az Építmények lapja mondja meg, mit ad az erdőrész, és mire kell vigyázni.',
    wildLoss:
      'Őrhely, osztag vagy a megfelelő napszak véd ellene; kerülendő jelöléssel egy időre el is zárhatod a gyűjtők elől.',
    cloudburst:
      'A felhőszakadás vize mélyebbre hatol, mint a szokásos eső. Lezárt bejárattal kívül marad; ha nyitva van, a sekély kamrákban hangyák és fiókák fulladhatnak meg, és a készlet egy része elázik. Mélyebb kamrák ásása segít.',
    bounty:
      'Néhány naponta nagy falat hullik a fészek közelébe: tavasszal hernyó, nyáron bogyó, ősszel alma vagy körte. Egy osztag gyorsabban hazahordja, mint a gyűjtők, őrhellyel pedig a pók sem zavarja meg.',
    huntLoss:
      'Nagyobb osztag hamarabb legyűri a zsákmányt, és kevesebbet veszít. A támadás előtt a rovar fölé vitt mutató megmondja, mennyi az esély.',
    aphidsEaten:
      'Egy osztag elkergeti a katicát és a lárváját is, ha még a látogatása elején ráküldöd. A telep magától visszanő, ha marad belőle elég.',
    aphidsGone:
      'Tavasszal a petékből új telep kel ki. Addig ez a növény nem ad mézharmatot, ezért a téli készlet az őszi gyűjtésen múlik.',
    peak: 'Ennyi dolgozó még sosem élt egyszerre a kolóniában. A létszám a fészek helyéig nőhet.',
    winterBegan:
      'Hidegben a fiókák nem fejlődnek, a királynő nem petézik, és a hangyák alig esznek. A szabad dolgozók a telelőkamrában vagy a legmelegebb kamrában gyűlnek össze, és tavaszig ott pihennek. Ha a kamra túl kicsi, rosszabbul telelnek.',
    winterEnded:
      'Tavasszal felmelegszik a föld: a fiókák újra fejlődnek, és a királynő újra petézik.',
    rain: 'Eső idején a hangyák a fészekben maradnak; az esőcseppekből ihatnak, és a föld nedvesebb lesz.',
    drought: 'Száraz időben a föld kiszárad, és a víz hamarabb fogyhat.',
    heat: 'Kánikulában a hangyák a déli órákban kevesebbet járnak kint.',
    snow: 'Havazáskor a hangyák a fészekben maradnak, mint esőben.',
    aphids:
      'A levéltetvek mézharmatot adnak: a fejők rendszeresen járnak hozzájuk, és cukrot hoznak haza.',
  },
} as const;
