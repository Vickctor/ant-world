/** The colony's growth levels (MJ-02, ADR-0144). */
export const HU_GROWTH = {
  heading: '{level}/{levels}. szint: {ants} hangya fölé',
  news: {
    soon: '{ants} hangya fölé új igények kellenek',
    held: 'A kolónia nem nő tovább, amíg nincs meg a szint',
    ready: 'A kolónia szintet léphet',
  },
  held: 'A királynő most csak a veszteséget pótolja.',
  soon: 'Ha addig nincs meg, a királynő alig petézik tovább.',
  need: {
    brood: 'fiókakamra',
    store: 'készletkamra',
    wintering: 'telelőkamra',
    treasury: 'kincseskamra',
    rest: 'pihenőkamra',
    queen: 'királynőkamra',
    waste: 'hulladékkamra',
    guards: 'őr az Őrség sorban',
    grounds: 'a gyűjtők a fészektől távolabbi területre járnak',
    points: 'fejlesztési pont',
  },
  row: '{have} / {count} {need}',
  met: 'megvan',
  missing: 'hiányzik',
  rise: 'Szintlépés',
} as const;
