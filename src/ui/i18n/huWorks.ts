/** The rampart and the depots (M8-03, ADR-0147), the second entrance (M8-04, ADR-0148). */
export const HU_WORKS = {
  depotName: '{slot}. raktár',
  rampart: {
    name: 'Védősánc',
    about:
      'Magasított perem a bejárat körül. Minél készebb, annál kevesebb esővíz folyik be, készen a víz kétharmadát kint tartja. A kész sánc mögött a farkaspók nem leshet a bejáratnál.',
    build: 'Megépítem',
  },
  depot: {
    name: 'Előretolt raktár',
    about:
      'A közeli élelmet ide hordják a gyűjtők, nem egyenként haza, így a szelet előbb biztonságban van. Innen mások viszik tovább. A raktárat kirabolhatják: egy erős őrhely a közelében megvédi.',
    place: 'Hely kijelölése',
    armed: 'Kattints az erdőben oda, ahová a raktár kerüljön: egy távoli élelem mellé.',
    stored: 'Benne: {stored} / {capacity} mg élelem',
    empty: 'Üres: a közelben talált élelem ide kerül.',
    spoiled: 'Megromlott benne az élelem.',
    guarded: 'Őrzik.',
    unguarded: 'Őrizetlen: kirabolhatják.',
    remove: 'Feladom',
  },
  secondEntrance: {
    name: 'Második bejárat',
    about:
      'Új kijárat a fészekből. A hangyák azon járnak, amelyiken rövidebb az útjuk, és a kiásott föld is a közelebbihez kerül. Az eső viszont ezen is befolyik, és a védősánc csak az elsőt védi. Lezáráskor mindkettőt betömik.',
    place: 'Hely kijelölése',
    waiting: 'Kijelölve, sorra vár: {percent}% kész',
    building: 'Ássák: {percent}% kész',
    done: 'Kész, járnak rajta.',
  },
  state: {
    waiting: '{percent}% kész. Várja az ásókat vagy a földet a kupacon.',
    building: 'Épül: {percent}%',
    done: 'Kész.',
  },
  news: {
    rampart: 'Elkészült a védősánc: kevesebb víz folyik be a bejáraton.',
    depot: '{name}: elkészült, a gyűjtők már ide is hordanak.',
    secondEntrance: 'Elkészült a második bejárat: a hangyák már ezen is járnak.',
    robbed: '{name}: idegen hangyák kirabolták, {mg} mg élelmet vittek el. Egy őrhely megvédi.',
  },
  tooClose: 'túl közel van a fészekhez vagy a másikhoz',
  rejected: 'Raktár: {reason}.',
} as const;
