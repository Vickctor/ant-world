/** The spider in the garden and the alarm that calls everyone home (MS-11, ADR-0067). */
export const HU_ALARM = {
  label: 'Riadó',
  home: 'Mindenki haza',
  homeHint:
    'A gyűjtők, a fejők, a felderítők és az osztagok is hazamennek, és bent várnak, amíg le nem fújod, legfeljebb egy órát az erdő idejében (H). Addig nem jön élelem.',
  on: 'Riadó: mindenki a fészekben marad. Még {minutes} percig tart.',
  off: 'Vége a riadónak',
  offHint: 'A hangyák újra kimehetnek, és az osztagaid is a parancsodra várnak (H).',
  over: 'Letelt az egy óra, a riadónak vége: a hangyák újra kimennek.',
  spider: {
    here: 'Farkaspók jár az erdőben! A magányos hangyákra vadászik.',
    caught: 'Már {count} hangyát elkapott.',
    scared: 'Már {count} hangyát megijesztett.',
    show: 'Megmutatom',
    advice: 'Hívd haza a hangyákat, vagy űzd el legalább 8 hangyával.',
  },
  left: {
    none: 'A pók elment, egyetlen hangyát sem kapott el.',
    caught: 'A pók elment. {count} hangyát kapott el.',
    scared: 'A pók elment. {count} hangyát ijesztett haza, mind jól vannak.',
    driven: 'Az elűzött pók elhagyta az erdőt, és egy ideig nem jön vissza.',
  },
} as const;
