/** The forest's special areas (M7-07, M7-08, ADR-0131): where each stands, what it gives and risks. */
export const HU_WILDS = {
  title: 'Erdőrészek',
  hint: 'Különleges helyek az erdőben, saját élelemmel és veszéllyel. A felderítők találják meg az átjárót; vezess oda feromonutat, és nyittasd meg a fejlesztések között. A nyitott erdőrészt a gyűjtők maguktól járják.',
  unknown: 'Ismeretlen erdőrész',
  place: {
    rottenLog: {
      name: 'Korhadó rönk',
      gives: 'Élelem: kövér szúlárvák, sok fehérje.',
      risk: 'Veszély: egy százlábú vadászik a kéreg alatt. Legalább 6 hangyás őrhely vagy osztag mellett nem mer előjönni. A korhadékon lassabb a járás.',
      now: 'A százlábú most ébren van.',
    },
    sandSlope: {
      name: 'Napos lejtő',
      gives: 'Élelem: bükkönynektár, sok cukor.',
      risk: 'Veszély: meleg napokon 11 és 16 óra között halálosan forró a homok. Őrség nem segít: ilyenkor tegyél bele kerülendő jelölést, az az egész erdőrészt lezárja.',
      now: 'Most forró a homok.',
    },
    mossHollow: {
      name: 'Mohás mélyedés',
      gives: 'Élelem: ritkán egy földigiliszta, rengeteg fehérje.',
      risk: 'Veszély: eső alatt és utána 3 óráig víz áll benne. Őrség nem segít: ilyenkor tegyél bele kerülendő jelölést, az az egész erdőrészt lezárja. A mohán lassabb a járás.',
      now: 'Most víz áll benne.',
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
  slopePassage: {
    name: 'Átjáró a napos lejtőre',
    short:
      'A hangyák elhordják az útból a kavicsot. Odafent bükkönyök nektárja vár, de délben forró a homok.',
    more: 'A bükkönyök a leveleik tövén, a virágjukon kívül is adnak nektárt, és hangyák sora látogatja őket. A csupasz homok viszont meleg nyári délben halálosan felforrósodik. A mennyiségek és a hőhatár a játék becslései.',
    source:
      'Fekete kerti hangya bükköny nektárján: Winnall, Worcestershire Record 32; hangyák gyepűbükkönyön: Lenoir és Pihlgren (2006).',
  },
  hollowPassage: {
    name: 'Átjáró a mohás mélyedésbe',
    short:
      'A hangyák utat vágnak az összetapadt avaron. A nedves mohán néha földigiliszta hever, de az esővíz is itt gyűlik össze.',
    more: 'A földigiliszta esős időben a felszínre jön, és elpusztulva nagy falat a hangyáknak. Ugyanaz az eső viszont a mélyedésben fut össze, és órákig ott áll. A mennyiségek és az időtartam a játék becslései.',
    source: 'A játék becslése; forrást a fekete kerti hangya gilisztafogyasztására nem találtunk.',
  },
} as const;
