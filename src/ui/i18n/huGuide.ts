/**
 * The guided introduction (M11-01, ADR-0184): every note twice, as `simple` for kid mode and
 * the simple texts, and as `full`. `try` is what the player can do; the two are one thing.
 */
export const HU_GUIDE = {
  label: 'Bevezető',
  number: '{number} / {count}',
  next: 'Tovább',
  skip: 'Átugrom',
  back: 'Vissza',
  finish: 'Kezdődjön!',
  leave: 'Bevezető elrakása',
  leaveHint: 'A Beállításokban bármikor újraindíthatod.',
  done: 'Megvan!',
  settings: 'Bevezető',
  settingsHint: 'Rövid jegyzetek arról, hogyan működik a kolónia, a mostani évszakhoz igazítva.',
  settingsStart: 'Indítás elölről',
  note: {
    welcome: {
      title: 'Egy új kolónia',
      simple:
        'Ez itt a kolóniád: egy királynő és néhány dolgozó. A hangyák maguktól is élnek. Te megmutatod nekik, mire figyeljenek.',
      full: 'Fekete kerti hangyák élnek itt: egy királynő és az első dolgozói. Maguktól is gyűjtenek, ásnak és dajkálnak. Te azt döntöd el, mi legyen a fontos, és hol dolgozzanak.',
    },
    foundingWelcome: {
      title: 'Egyedül a királynő',
      simple:
        'Nyár végén egy fiatal királynő leszállt, és gödröt ás magának. Még nincs dolgozója, de már vannak petéi.',
      full: 'A nászrepülés után a királynő leveti a szárnyait, és egyedül ássa be magát. Nem eszik: a testében lévő tartalékból neveli fel az első dolgozókat.',
    },
    autumnWelcome: {
      title: 'Ősszel kezded',
      simple:
        'Ősz van. Kicsi a kolóniád, és közeleg a tél. Most kell ennivalót gyűjteni, amíg meleg van.',
      full: 'Ősszel kicsi a kolónia, és fogy a meleg. A fagyokig annyi cukrot kell betenni a kamrába, hogy a telet kihúzzák.',
    },
    winterWelcome: {
      title: 'Télen kezded',
      simple:
        'Tél van. A hangyák összebújnak a fészekben, és várják a tavaszt. Ilyenkor nem mennek ki.',
      full: 'Tél van: 5 °C alatt senki nem megy ki a fészekből. A kolónia összehúzódik, lassabban él, és kevesebbet eszik. Most az a dolgod, hogy kitartson a készlet.',
    },
    springWelcome: {
      title: 'Ébred a kolónia',
      simple: 'Tavasz van! A hangyák felébredtek, éhesek, és újra kimennek az erdőbe.',
      full: 'A föld felmelegedett, és a kolónia ébred. A készlet a tél végére megfogyott: az első dolog az élelem, utána jöhet a növekedés.',
    },
    nest: {
      title: 'A fészek',
      simple: 'Nézzünk be a föld alá! Kattints balra lent a „Fészek” gombra.',
      full: 'A kolónia élete nagyrészt a föld alatt zajlik. Kattints balra lent a „Fészek” gombra, és a talaj metszetét látod. Egy kamrára kattintva megtudod, mire való.',
    },
    ant: {
      title: 'Ismerj meg egy hangyát',
      simple: 'Kattints egy hangyára! Megtudod a nevét, és azt is, hogy mit csinál.',
      full: 'Kattints egy hangyára: a kamera követni kezdi, a lapja pedig elmondja a nevét, a korát és azt, hogy most miért éppen azt csinálja. A fiatalok bent dajkálnak, az idősebbek járnak ki.',
    },
    queen: {
      title: 'A királynő lapja',
      simple: 'Nyisd meg jobbra lent a „Királynő” gombot! Itt látod, hogy van.',
      full: 'Nyisd meg jobbra lent a „Királynő” gombot: itt látod az erejét, és azt, hogy mi fogja vissza a petézést. Ha ő elpusztul, nem lesz több utód.',
    },
    firstWorkers: {
      title: 'Az első dolgozók',
      simple: 'Hamarosan kibújnak az első dolgozók. Várd meg őket, vagy gyorsítsd az időt!',
      full: 'Az első dolgozók aprók, mert a királynő egyedül etette őket. Az alapítás idején gyorsabban telik az életük, így is negyedóra, mire kikelnek. Az 5× és a 20× itt sokat segít.',
    },
    forest: {
      title: 'Az erdő',
      simple: 'Menj vissza az „Erdő” gombbal! Húzd az egeret a mozgáshoz, a görgővel közelíthetsz.',
      full: 'Az „Erdő” gombbal visszajutsz a felszínre. Húzással mozogsz, görgővel közelítesz. Csak azt látod, amit a hangyáid már bejártak: a többi felfedezésre vár.',
    },
    aphids: {
      title: 'A levéltetvek',
      simple:
        'A növényeken levéltetvek laknak. Édes cseppet adnak a hangyáknak, a hangyák pedig vigyáznak rájuk.',
      full: 'Tavasszal kikelnek a levéltetvek a telelő tojásokból. A mézharmatuk a kolónia legbiztosabb cukorforrása: a „Tetűgondozás” sorban döntöd el, hány hangya járjon hozzájuk.',
    },
    food: {
      title: 'Mutass helyet a gyűjtőknek',
      simple:
        'Kattints a „Gyűjtsetek itt” gombra, aztán az erdőben arra a helyre, ahol ennivalót látsz.',
      full: 'Kattints a „Gyűjtsetek itt” gombra, majd az erdőben egy élelemre vagy egy ígéretes helyre. A gyűjtők inkább ott keresgélnek. A cukor a dolgozóké, a fehérje a lárváké: mindkettő kell.',
    },
    crew: {
      title: 'Ki mit csináljon?',
      simple: 'A „Munka” táblán a + és a − gombbal te osztod be a hangyákat. Próbáld ki!',
      full: 'A „Munka” táblán mondod meg, hány hangya végezze az egyes munkákat. A + csak szabad hangyát tud beosztani, ezért előbb vegyél el valahonnan a − gombbal. Ha van elég élelem, érdemes több ásót beállítani.',
    },
    stores: {
      title: 'Mit mutatnak a mérők?',
      simple: 'Bal oldalt látod, mennyi ennivaló és víz van. Kattints az egyikre!',
      full: 'A mérők mutatják, mennyi van a készletekből, és meddig elég. Kattints az egyikre: elmondja, mi viszi le, és mit tehetsz. Ha valamelyik sárga vagy piros, azzal foglalkozz először.',
    },
    autumnStores: {
      title: 'Készlet a télre',
      simple: 'Kattints a „Cukor” mérőre! Télig minél jobban meg kell tölteni.',
      full: 'Kattints a „Cukor” mérőre: itt látod, meddig tart ki a készlet. Télen nincs utánpótlás, ezért az első fagyokig a cukor a legfontosabb. Ha a kamra betelik, áss újat.',
    },
    winterStores: {
      title: 'Kitart-e tavaszig?',
      simple: 'Kattints a „Cukor” mérőre! Megmutatja, meddig elég az ennivaló.',
      full: 'Kattints a „Cukor” mérőre: itt látod, meddig tart ki a készlet. Télen nem jön utánpótlás, de a hideg fészekben a hangyák sokkal kevesebbet esznek.',
    },
    ration: {
      title: 'Takarékoskodás',
      simple:
        'Kattints a „Munka” melletti három pontra! Itt beállíthatod, hogy spóroljanak az étellel.',
      full: 'A „Munka” melletti három pont alatt választhatsz takarékosabb fejadagot. Tovább tart a készlet, de a királynő kevesebbet petézik, és a hangyák lassabban járnak.',
    },
    dig: {
      title: 'Nagyobb fészek',
      simple:
        'A „Fészek” nézetben válaszd a „Készletkamra” gombot, és kattints a földbe! A hangyák kiássák.',
      full: 'A „Fészek” nézetben válassz kamrát a parancsok közül, és kattints a talajba. A hangyák járatot is ásnak hozzá. Ez lassú munka, a földet pedig a bejárathoz hordják.',
    },
    speed: {
      title: 'Az idő',
      simple: 'Fent gyorsíthatod az időt, vagy megállíthatod. Próbáld ki!',
      full: 'Fent állíthatod meg vagy gyorsíthatod a játékot (szóköz, 1, 2, 3). Ha valami fontos történik, magától lelassul. A kolónia akkor is él, amikor nem játszol: belépéskor elmondjuk, mi történt.',
    },
    danger: {
      title: 'Ha baj van',
      simple:
        'Az erdőben pók és madár is jár. A piros „Mindenki haza” gombbal hazahívhatod a hangyákat.',
      full: 'Pókok, madarak és felhőszakadás is fenyeget; időben szólunk. A „Mindenki haza” gomb behívja a kint lévőket, a „Bejárat lezárása” pedig a pók és az esővíz ellen véd.',
    },
    points: {
      title: 'Fejlesztések',
      simple:
        'Nyisd meg a „Fejlesztések” lapot! Pontokért új dolgokat tanulnak és építenek a hangyák.',
      full: 'Nyisd meg a „Fejlesztések” lapot. Pontot adnak a küldetések, a bélyegek, a megfigyelések és a sikeres vadászat. Mindegyik fejlesztés mögött valódi hangyaviselkedés áll.',
    },
    journal: {
      title: 'A terepnapló',
      simple: 'Nyisd meg a „Terepnapló” könyvet! Itt vannak a feladataid és a bélyegeid.',
      full: 'Nyisd meg a „Terepnapló” könyvet (J): itt vannak a küldetések, a megfigyelések, a bélyegek és a kolónia krónikája. Ha nem tudod, mi legyen a következő lépés, itt találsz célt.',
    },
    ready: {
      title: 'Most te jössz',
      simple: 'Ennyi az egész! Gyűjtsetek, ássatok, és nőjön nagyra a kolónia!',
      full: 'Az első célod, hogy legyen elég élelem és egy új kamra. 40 hangya fölött a kolónia új igényeket támaszt, ezekről jobbra fent szólunk. Jó munkát!',
    },
    autumnReady: {
      title: 'Irány a tél',
      simple: 'Gyűjtsetek sok cukrot, mielőtt jön a hideg! Tavasszal nőhet nagyra a kolónia.',
      full: 'Az első célod a teli cukorkamra a fagyokig. Télen a kolónia a legmelegebb kamrába húzódik, a növekedés ideje a tavasz. Jó munkát!',
    },
    winterReady: {
      title: 'Várjuk a tavaszt',
      simple: 'Vigyázz a hangyákra a télen! Ha kisüt a tavaszi nap, kimennek gyűjteni.',
      full: 'Télen kevés a teendő: figyeld a készletet és az olvadást. Ha a levegő 5 °C fölé melegszik, kimennek az első gyűjtők, és újra petézik a királynő. Jó telelést!',
    },
  },
} as const;
