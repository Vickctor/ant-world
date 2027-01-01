/** A chamber's card in the nest slice (M3-02c, ADR-0056). */
export const HU_CHAMBERS = {
  label: 'A kiválasztott kamra',
  name: {
    brood: 'Fiókakamra',
    store: 'Készletkamra',
    wintering: 'Telelőkamra',
    treasury: 'Kincskamra',
    rest: 'Pihenőkamra',
    queen: 'Királynőkamra',
    waste: 'Hulladékkamra',
    hollow: 'Üreg',
    sun: 'Napkamra',
    founding: 'Alapítókamra',
  },
  about: {
    brood: 'Itt nőnek a peték, a lárvák és a bábok.',
    store: 'Itt tartja a kolónia az élelmét.',
    wintering: 'Télen ide húzódik a kolónia. Addig a dolgozók pihennek benne.',
    treasury:
      'Itt tartja a kolónia az osztagok által hozott ritka anyagokat. A gyanta tisztábban tartja a fészket: kevésbé árt a benne maradt hulladék.',
    rest: 'A dolgozók a falain sorakozva pihennek, így sokkal több hangyának ad helyet, mint bármelyik másik kamra.',
    queen:
      'A királynő itt marad, és nem jár a többi kamrába. Csak akkor megy máshová, ha ez a kamra beázik, télen vagy mentéskor. A petéit a dajkák a fiókakamrába viszik.',
    waste:
      'A dolgozók ide hordják a hulladékot az élelem mellől, így a hulladéktól nem penészedik az élelem. Innen viszik ki a takarítók.',
    hollow: 'Ennek a kamrának még nincs célja: a dolgozók csak járkálnak benne.',
    founding:
      'Ezt a kis kamrát a királynő ásta a nászrepülés után. Itt fekszenek a fiókák és az élelem is, amíg a kolónia nem ás nekik saját kamrát.',
    sun: 'A lapos kő alatt van. Napos időben a kő felmelegszik, és itt gyorsabban fejlődnek a bábok. Hőségben a dajkák lejjebb viszik őket.',
  },
  queen: 'Most itt van a királynő.',
  winter: 'Itt telel a kolónia.',
  // "Telelők: 60 / 45"
  wintering: 'Telelők',
  // Why mould grows, and what helps.
  mould: {
    wetHere:
      'Penész nő, mert ez a kamra beázott: a nedvessége {percent}%, és {from}%-tól penészedik a fészek. Esőben zárd le a bejáratot; eső után néhány óra alatt kiszárad.',
    wetOther:
      'Penész nő, mert beázott egy másik kamra ({name}, {cm} cm mélyen): a nedvessége {percent}%, és {from}%-tól penészedik a fészek. Esőben zárd le a bejáratot; eső után néhány óra alatt kiszárad.',
    waste:
      'Penész nő, mert sok a hulladék: {waste} mg hever az élelem mellett, és {from} mg-tól penészedik. A takarítók hordják ki, ha kimehetnek; egy hulladékkamra meg is előzi.',
    left: 'Penész maradt a hulladék között, de most nem nő: nincs beázott kamra, és kevés a hulladék. A takarítók kihordják, ha kimehetnek.',
  },
  pickWinter: 'Itt teleljünk',
  unpickWinter: 'Vissza a legmelegebb kamrába',
  winterCrowded:
    'Túl sokan vannak: a zsúfolt kamrában a hangyák kevésbé spórolnak a hideggel, többet esznek, és gyorsabban öregszenek. Ássatok nagyobb, mély telelőkamrát.',
  // "Fiókák: 42 / 95 (12 pete, 20 lárva, 10 báb)"
  young: 'Fiókák',
  used: '{used} / {room}',
  stages: '{egg} pete, {larva} lárva, {pupa} báb',
  sugar: 'Cukor',
  protein: 'Fehérje',
  mg: '{used} / {room} mg',
  stored: '{used} mg, még {left} mg fér el',
  storedFull: '{used} mg, tele',
  // "12 mg, innen most kihordják"
  leaving: '{used} mg, most hordják át',
  noneKept: 'itt nem tartják',
  /** What a store chamber keeps (M8-25b). */
  keeps: {
    label: 'Mit tartsanak itt?',
    mixed: 'Vegyes',
    sugar: 'Csak cukor',
    protein: 'Csak fehérje',
    hint: 'Egyféle ételből kétszer annyi fér ide. Ami nem idevaló, azt a dolgozók átviszik a többi kamrába; semmi nem vész el.',
    last: {
      sugar: 'Ez az egyetlen kamra, ahol cukrot tartanak. Előbb legyen másik készletkamra.',
      protein: 'Ez az egyetlen kamra, ahol fehérjét tartanak. Előbb legyen másik készletkamra.',
    },
  },
  stuck:
    'A többi kamrában most nincs több hely. Ami itt maradt, azt akkor viszik át, ha felszabadul a hely.',
  restRoom: 'Férőhely',
  waste: 'Hulladék',
  ants: '{count} hangya',
  /** Making a chamber into another kind (M8-23). */
  turn: {
    open: 'Átalakítás…',
    openHollow: 'Legyen belőle…',
    hint: 'Mi legyen belőle? A tartalmát előbb átviszik.',
    hintHollow: 'Mi legyen belőle?',
    now: 'Átalakítják, ez lesz belőle: {name}.',
    left: 'Előbb átviszik innen: {left}.',
    young: '{count} fióka',
    food: '{mg} mg élelem',
    cancel: 'Mégse, maradjon ami volt',
    refused: {
      'last-room':
        'Ez az utolsó ilyen kamra, a kolónia nem lehet meg nélküle. Előbb ássatok másikat.',
      rescuing: 'Most ide mentik a fiókákat. Várd meg, amíg visszaviszik őket.',
      'too-many': 'Nem fér el több kamra a fészekben.',
      other: 'Most nem lehet átalakítani.',
    },
  },
  // The treasury (M5-05a): "Kincskamrák: 26 / 113 mg", then each material.
  treasuryRoom: 'Kincskamrák',
  materialMg: '{mg} mg',
  moisture: 'Nedvesség',
  percent: '{percent}%',
  temp: 'Meleg',
  degrees: '{degrees} °C',
  depth: 'Mélység',
  cm: '{cm} cm',
  state: {
    plenty:
      'Bőven van cukor. A kolónia többet eszik belőle, a királynő többet petézik, és a fejlesztések gyorsabban készülnek. Nem kell új kamra.',
    brood: {
      ok: 'Van még hely.',
      filling: 'Kezd megtelni.',
      full: 'Tele van: a dajkák a legközelebbi fiókakamrába viszik a többit, ha ott van hely.',
    },
    store: {
      ok: 'Van még hely.',
      filling: 'Kezd megtelni.',
      full: 'Tele van. Ha minden készletkamra megtelik, a hangyák nem hoznak többet belőle.',
    },
    founding: {
      ok: 'Van még hely.',
      filling: 'Kezd megtelni: ideje új fiókakamrát vagy készletkamrát ásni.',
      full: 'Tele van: a fiókáknak vagy az élelemnek nincs több helye. Jelölj ki új kamrát.',
    },
  },
  /** A marked chamber not dug out yet. */
  mark: {
    now: 'Kijelölve: most ezt ássák.',
    waiting: 'Kijelölve: sorra vár, előbb az előtte lévőt ássák ki.',
    dug: 'Kiásva',
    turn: 'Sorban',
    removeHint: 'Nem ássák tovább. Amit már kiástak, üregként megmarad.',
  },
  /** The line suggesting a new chamber (M3-02d). */
  suggest: {
    label: 'Javaslat új kamrára',
    reason: {
      brood:
        'Zsúfoltak a fiókakamrák, ezért a királynő kevesebbet petézik. Jól jönne egy új fiókakamra.',
      sugar: 'Megtelt a készletkamra, több cukor nem fér el. Jól jönne egy új készletkamra.',
      protein: 'Megtelt a készletkamra, több fehérje nem fér el. Jól jönne egy új készletkamra.',
    },
    mark: 'Kijelölöm a helyét',
    notNow: 'Most nem',
    notNowHint: 'Csak akkor szólunk újra, ha közben felszabadult a hely, és megint elfogyott.',
  },
} as const;
