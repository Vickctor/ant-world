/** The forest's special areas (M7-07, ADR-0131): where each stands, what it gives and risks. */
export const HU_WILDS = {
  title: 'Erdőrészek',
  hint: 'Különleges helyek az erdőben, saját élelemmel és veszéllyel. A felderítők találják meg az átjárót; vezess oda feromonutat, és nyittasd meg a fejlesztések között. A nyitott erdőrészt a gyűjtők maguktól járják.',
  unknown: 'Ismeretlen erdőrész',
  place: {
    rottenLog: {
      name: 'Korhadó rönk',
      gives: 'Élelem: kövér szúlárvák, sok fehérje.',
      risk: 'Veszély: egy százlábú vadászik a kéreg alatt. Legalább 6 hangyás őrhely vagy osztag mellett nem mer előjönni. A korhadékon lassabb a járás.',
    },
  },
  stage: {
    unknown: 'A felderítők még nem jártak arra.',
    found: 'Megvan az átjáró. Vezess oda feromonutat.',
    ready: 'Út vezet az átjáróhoz: megnyitható.',
    building: 'A hangyák nyitják az átjárót: {percent}%.',
    open: 'Nyitva.',
  },
  lostToday: 'Ma {count} hangya járt pórul benne.',
  news: {
    found: 'A felderítők átjárót találtak: {place}.',
    opened: 'Nyitva az átjáró: {place}. A hangyák behordják, amit ott találnak.',
    lost: 'Odaveszett egy hangya: {place}.',
    scared: 'Egy hangya ijedten hazaszaladt: {place}.',
  },
} as const;

/** The works that open the areas' passages, in the upgrade tree. */
export const HU_WILD_UPGRADES = {
  logPassage: {
    name: 'Átjáró a korhadó rönkhöz',
    short:
      'A hangyák elhordják a rönk elől a forgácsot. Odabent kövér szúlárvák élnek a korhadékban, de egy százlábú is.',
    more: 'A korhadó fában bogárlárvák egész sora él: puha, fehérjében és zsírban gazdag falatok. A kéreg alatt azonban a barna százlábú is otthon van, amely éjjel, tapintással vadászik apró állatokra. A mennyiségek a játék becslései.',
    source:
      'A barna százlábú (Lithobius forficatus) élőhelye és tápláléka: Wikipedia, Lithobius forficatus; vadászata tapintással: Nature 156 (1945).',
  },
} as const;
