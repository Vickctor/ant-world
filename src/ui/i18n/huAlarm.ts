/** The spider in the garden, the hungry bird (MV-02) and the alarm that calls everyone home (MS-11, ADR-0067). */
export const HU_ALARM = {
  label: 'Riadó',
  homeHint:
    'A gyűjtők, a fejők, a felderítők és az osztagok is hazamennek, és bent várnak, amíg le nem fújod, legfeljebb egy órát az erdő idejében (H). Addig nem jön élelem.',
  on: 'Riadó: mindenki a fészekben marad. Még {minutes} percig tart.',
  offHint: 'A hangyák újra kimehetnek, és az osztagaid is a parancsodra várnak (H).',
  over: 'Letelt az egy óra, a riadónak vége: a hangyák újra kimennek.',
  spider: {
    caught: 'Már {count} hangyát elkapott.',
    scared: 'Már {count} hangyát megijesztett.',
    advice: 'Hívd haza a hangyákat, vagy űzd el legalább 8 hangyával.',
  },
  bird: {
    title: 'Éhes madár!',
    above: 'A tisztás fölött köröz, mindjárt leszáll, és a kint járó hangyákat csipegeti.',
    landed: 'A tisztáson vadászik a hangyákra.',
    advice: 'Hívd haza őket; az őrhelyek közelében és a fedett úton is védve vannak.',
    call: 'Mindenki haza',
  },
  left: {
    none: 'A pók elment, egyetlen hangyát sem kapott el.',
    caught: 'A pók elment. {count} hangyát kapott el.',
    scared: 'A pók elment. {count} hangyát ijesztett haza, mind jól vannak.',
    birdNone: 'Az éhes madár továbbszállt, egyetlen hangyát sem kapott el.',
    birdCaught: 'Az éhes madár továbbszállt. {count} hangyát kapott el.',
    driven: 'Az elűzött pók elhagyta az erdőt, és egy ideig nem jön vissza.',
  },
} as const;
