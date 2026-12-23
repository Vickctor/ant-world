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
    sealedRain: 'A bejárat le van zárva. Amíg el nem áll az eső, zárva marad.',
    sealedByColony:
      'A kolónia magától zárta le a bejáratot. Ha elmúlt a veszély, maguktól kiássák: eső után egy órával, a pók elmentével rögtön.',
    opening: 'Kiássák a bejáratot, még {minutes} perc.',
  },
  news: {
    sealed: 'Lezárták a bejáratot: se víz, se pók nem jut be.',
    opened: 'Kiásták a bejáratot, a hangyák újra kijárnak.',
    drowned: 'A beázott kamrában {count} fióka megfulladt.',
    closingRain: 'Eső jön: a kolónia magától lezárja a bejáratot.',
    closingSpider: 'A pók a bejárat közelében jár: a kolónia magától lezárja a bejáratot.',
    rescued: 'A hangyák lemenekítik a fiókákat.',
    rescueOver: 'Vége a mentésnek: a fiókák visszakerülnek a helyükre.',
  },
} as const;

/** The rescue of the young and the self-closing entrance (MS-07b, ADR-0075). */
export const HU_RESCUE = {
  start: 'Fiókák mentése',
  startHint:
    'A fészekben dolgozó hangyák minden más munkát félretesznek, és a fiókákat mély, száraz kamrába viszik (M). Ami nem fér el, fent marad. Egy órával az eső után maguktól visszaviszik őket.',
  where: 'Most {where} vinnék őket.',
  whereShallow:
    'Nincs olyan kamra, amit a befolyó víz nem ér el, ezért {where} vinnék őket. Ásass mélyebb fiókakamrát.',
  to: {
    brood: 'a legmélyebb fiókakamrába',
    store: 'a legmélyebb kamrába, a raktárba',
    wintering: 'a legmélyebb kamrába, a telelőkamrába',
    treasury: 'a legmélyebb kamrába, a kincskamrába',
    founding: 'az alapítókamrába',
  },
  stop: 'Fiókák vissza',
  stopHint: 'A fiókák visszakerülnek a helyükre, és a hangyák visszatérnek a munkájukhoz (M).',
  state: {
    carrying: 'A fiókákat {where} viszik, még {count} van fent.',
    byColony: 'A kolónia magától menti a fiókákat {where}, még {count} van fent.',
    down: 'A fiókák {where} kerültek.',
    back: '{minutes} perc múlva visszaviszik őket.',
    whileRain: 'Amíg el nem áll az eső, lent maradnak.',
  },
  auto: 'Magától zár',
  autoHint:
    'Ha eső jön, vagy a pók a bejárat közelében jár, a kolónia magától lezárja a bejáratot, és utána ki is nyitja. Eső előtt a sekély kamrából a fiókákat is lemenekíti.',
} as const;
