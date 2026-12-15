/**
 * The colony's chronicle (M2-07c, ADR-0040, ADR-0043): the lines the model wrote, one short
 * sentence each and a longer one behind „Bővebben”. They tell only what the simulation
 * recorded, and give the ants no feelings.
 */
export const HU_CHRONICLE = {
  label: 'Krónika',
  intro: 'A kolónia története napról napra: a fontos események, naponta legfeljebb öt.',
  empty: 'Még nem történt semmi, amit a krónika feljegyzett volna.',
  emptyFilter: 'Ebben a csoportban még nincs bejegyzés.',
  filters: 'Szűrés',
  filter: {
    all: 'Mind',
    brood: 'Szaporodás',
    colony: 'Kolónia',
    garden: 'Kert és időjárás',
    food: 'Élelem',
    loss: 'Veszteség',
    season: 'Évszak és idő',
  },
  day: '{date}',
  hidden: 'és még {count} kisebb esemény ezen a napon',
  more: 'Bővebben',
  less: 'Kevesebbet',
  showAnt: 'Megnézem',
  someone: 'Egy ismerős hangya',
  line: {
    stamp: 'Új bélyeg a naplóban: {stamp}.',
    farewell: {
      age: '{name} megöregedett, és elpusztult.',
      hunger: '{name} éhen pusztult.',
      thirst: '{name} szomjan pusztult.',
      farewell: '{name} elbúcsúzott, és kisétált a kertből.',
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
    },
    peak: 'A kolóniában először él egyszerre {count} dolgozó.',
    rain: 'Eleredt az eső.',
    drought: 'Száraz idő köszöntött be.',
    heat: 'Kánikula köszöntött be.',
    aphids: 'A felderítők levéltetű-telepet találtak.',
  },
  long: {
    stamp: 'A bélyeget a terepnapló Bélyegzők lapján is megtalálod, egy érdekességgel.',
    farewell:
      'A hangya kártyája emlékként megmarad: a „Megnézem” gomb megnyitja, és elolvashatod, mit csinált életében.',
    famineBegan:
      'A készlet kiürült, és a hangyák egy ideje nem jutnak elég élelemhez vagy vízhez. Ha tartósan így marad, a legidősebbek elpusztulhatnak; több gyűjtő a munkamegosztásban segíthet.',
    famineEnded: 'A készlet újra pótolja a hiányt, a kolónia kiheverte az ínséget.',
    feast:
      'Egy nagy falat egészen elfogyott: a gyűjtők darabonként hordták haza, és a készletbe került.',
    peak: 'Ennyi dolgozó még sosem élt egyszerre a kolóniában. A létszám a fészek helyéig nőhet.',
    rain: 'Eső idején a hangyák a fészekben maradnak; az esőcseppekből ihatnak, és a föld nedvesebb lesz.',
    drought: 'Száraz időben a föld kiszárad, és a víz hamarabb fogyhat.',
    heat: 'Kánikulában a hangyák a déli órákban kevesebbet járnak kint.',
    aphids:
      'A levéltetvek mézharmatot adnak: a fejők rendszeresen járnak hozzájuk, és cukrot hoznak haza.',
  },
} as const;
