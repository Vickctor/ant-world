/** The player's profile and the start page (MF-02a). */
export const HU_PROFILE = {
  open: 'Profil',
  title: 'Profil',
  close: 'Bezárás',
  name: 'Neved',
  namePlaceholder: 'Hogy hívunk?',
  picture: 'Képed',
  pictureName: {
    ant: 'Dolgozó hangya',
    queen: 'Királynő',
    caterpillar: 'Hernyó',
    spider: 'Pók',
  },
  hint: 'Csak ezen az eszközön marad meg, sehova nem küldjük el.',
  toStart: 'Vissza a kezdőképernyőre',
  toStartHint: 'A kolónia előbb elmenti magát.',
} as const;

export const HU_START_PAGE = {
  title: 'Hangyavilág',
  greeting: 'Szia, {name}!',
  greetingNoName: 'Szia!',
  continue: 'Folytatás',
  // "12. nap · 33 dolgozó, 12 fióka"
  colonyLine: '{day}. nap · {workers} dolgozó, {brood} fióka',
  noQueen: 'a királynő már nem él',
  // "Utoljára mentve: ma 14:02."
  savedAt: 'Utoljára mentve: {time}.',
  newGame: 'Új játék',
  keepFailed:
    'A mostani kolóniát nem sikerült félretenni, ezért nem indult új játék. A kolóniád megvan: folytathatod, vagy próbáld újra.',
} as const;
