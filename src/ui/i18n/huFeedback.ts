/** The report of a problem (ADR-0156), on the settings page. */
export const HU_FEEDBACK = {
  title: 'Visszajelzés',
  ask: 'Mi történt, és mit csináltál közben?',
  hint: 'A gomb a leírásodat és a lenti adatokat a vágólapra másolja, hogy elküldhesd a játék készítőjének. A játék maga semmit nem küld el.',
  copy: 'Másolás',
  copied: 'Kimásolva, most már beillesztheted egy üzenetbe.',
  refused: 'A böngésző nem engedte a másolást. Jelöld ki és másold ki a lenti szöveget.',
  details: 'Ez kerül bele',
  /** The copied text, line by line. */
  report: {
    heading: 'Hangyavilág – visszajelzés',
    noWords: '(nincs leírás)',
    build: 'Változat: {build}',
    colony: 'Kolónia: {day}. nap, {ants} hangya, {mode}, {speed}× sebesség',
    quality: 'Minőség: {tier}{notes}',
    automatic: 'automatikus',
    eased: 'most egyszerűsítve',
    halfRate: 'kevesebb képkocka',
    frames: 'Képkockák, {place}: {fps} kép/s, a lassabbak {slow} ms',
    place: {
      garden: 'erdő',
      slice: 'fészek',
      eye: 'hangyaszem',
    },
    noFrames: 'Képkockák: még nincs elég adat',
    graphics: 'Videokártya: {name}{software} ({backend})',
    software: ', a processzor rajzol',
    unknown: 'ismeretlen',
    noScene: 'nincs 3D nézet',
    machine:
      'Gép: {cores} mag, {memory} GB memória, {width} × {height} ablak, {ratio}× képpontarány',
    browser: 'Böngésző: {browser}',
    error: 'Hiba: {message}',
  },
} as const;
