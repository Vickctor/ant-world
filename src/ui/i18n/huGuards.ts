/** The guard posts (MS-10, ADR-0071). */
export const HU_GUARDS = {
  open: 'Új őrhely',
  openHint:
    'Kijelölöd, hol álljanak az őrök (O). Hogy hányan legyenek, a Munkamegosztás Őrség sorában állítod.',
  full: 'Már három őrhelyed van. Újhoz törölj egyet.',
  armed: 'Kattints az erdőben oda, ahol az őrök álljanak.',
  cancel: 'Mégse',
  entrance: 'Őrség',
  name: '{slot}. őrhely',
  clear: 'Törlés',
  at: {
    entrance: 'a bejáratnál',
    aphids: 'a levéltetveknél',
    place: 'az erdőben',
  },
  state: {
    empty: 'Nincs őre: adj hangyákat az Őrséghez a Munkamegosztásnál.',
    away: 'Az őrei most mind osztagban vannak.',
    fighting: '{guards} őr harcol a pókkal',
    alarm: '{guards} őr, most bent: riadó van',
    weather: '{guards} őr, most bent: rossz az idő',
    midday: '{guards} őr, most bent: déli hőség',
    night: '{guards} őr, most bent: éjszaka van',
    going: '{arrived} / {guards} őr van a helyén',
    weak: '{guards} őr áll itt. A pókhoz {strong} kell.',
    strong: '{guards} őr áll itt, a pókot is elűzik.',
  },
  /** The soldiers among them (M8-01b). */
  soldiers: 'Ebből {soldiers} katona: mind kettőnek számít.',
  called: 'További {called} őr osztagban van.',
  news: {
    warned: '{name}: pók jár a közelben, és csak {count} őr van itt. Segítséget kérnek!',
    won: '{name}: az őrök elűzték a pókot.',
    gaveUp: '{name}: az őrök nem bírtak a pókkal, és visszavonultak.',
    over: '{name}: a pók elment az őrök elől.',
    lost: 'Veszteség: {count} hangya.',
  },
  rejected: 'Nem lett belőle őrhely: {reason}.',
} as const;
