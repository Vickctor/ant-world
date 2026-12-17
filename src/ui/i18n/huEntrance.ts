/** The nest entrance sealed against rain and the spider (MS-07, ADR-0073). */
export const HU_ENTRANCE = {
  seal: 'Bejárat lezárása',
  sealHint:
    'Mindenki hazajön, aztán a dolgozók földdel eltömik a bejáratot (L). Így nem folyik be az esővíz, és a pók sem kap el senkit a bejáratnál. Addig senki nem megy ki, és nem jön élelem.',
  open: 'Bejárat kinyitása',
  openHint:
    'A dolgozók kiássák a bejáratot, és a hangyák újra kijárnak (L). Ha nem nyitod ki, egy órával az eső után maguktól kiássák.',
  flooding:
    'Esik, és a nyitott bejáraton befolyik a víz. A felső kamrák beázhatnak, a fiókák megfulladhatnak.',
  state: {
    gathering: 'A hangyák hazajönnek, utána eltömik a bejáratot.',
    filling: 'Tömik a bejáratot: {percent}%, még {minutes} perc.',
    sealed: 'A bejárat le van zárva. Ha nem nyitod ki, {minutes} perc múlva maguktól kiássák.',
    sealedRain: 'A bejárat le van zárva. Amíg esik, zárva marad.',
    opening: 'Kiássák a bejáratot, még {minutes} perc.',
  },
  news: {
    sealed: 'Lezárták a bejáratot: se víz, se pók nem jut be.',
    opened: 'Kiásták a bejáratot, a hangyák újra kijárnak.',
    drowned: 'A beázott kamrában {count} fióka megfulladt.',
  },
} as const;
