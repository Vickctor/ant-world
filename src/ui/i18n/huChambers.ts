/** A chamber's card in the nest slice (M3-02c, ADR-0056). */
export const HU_CHAMBERS = {
  label: 'A kiválasztott kamra',
  close: 'Bezárom',
  name: {
    brood: 'Fiókakamra',
    store: 'Készletkamra',
    wintering: 'Telelőkamra',
    rest: 'Pihenőkamra',
    sun: 'Napkamra',
  },
  about: {
    brood: 'Itt nőnek a peték, a lárvák és a bábok.',
    store: 'Itt tartja a kolónia az élelmét.',
    wintering: 'Télen ide húzódik a kolónia. Addig a dolgozók pihennek benne.',
    rest: 'Itt pihennek a dolgozók.',
    sun: 'A lapos kő alatt van. Napos időben a kő felmelegszik, és itt gyorsabban fejlődnek a bábok. Hőségben a dajkák lejjebb viszik őket.',
  },
  queen: 'Itt él a királynő.',
  // "Fiókák: 42 / 95 (12 pete, 20 lárva, 10 báb)"
  young: 'Fiókák',
  used: '{used} / {room}',
  stages: '{egg} pete, {larva} lárva, {pupa} báb',
  sugar: 'Cukor',
  protein: 'Fehérje',
  mg: '{used} / {room} mg',
  moisture: 'Nedvesség',
  percent: '{percent}%',
  temp: 'Meleg',
  degrees: '{degrees} °C',
  depth: 'Mélység',
  cm: '{cm} cm',
  state: {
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
  },
} as const;
