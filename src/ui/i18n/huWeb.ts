/** The web spider (M7-06, ADR-0130): the web across the way, the decision, and how it ended. */
export const HU_WEB = {
  label: 'Pókháló az úton',
  spun: 'Pókháló! Egy törpepók a levéltetvekhez vezető útra szőtte a hálóját, és ragadós szálakat feszített a földhöz.',
  danger:
    'A gyűjtők néha beleakadnak. Rajzolj feromonutat egy másik irányba, vagy válassz az alábbiakból.',
  caught: 'Eddig {count} hangya akadt bele.',
  answer: { avoid: 'Kerüljék ki', tear: 'Bontsa le egy osztag' },
  answerHint: {
    avoid: 'Kerülendő jelölés kerül rá: a hangyák körbejárják. A jelölés a hálóval együtt eltűnik.',
    tear: 'Legfeljebb 15 szabad hangya indul oda osztagként. Nyolcan már néhány perc alatt széttépik a szálakat, és a pók odébbáll. Fejlesztési pontot is ér.',
  },
  waitHint: 'A pók néhány nap múlva magától továbbköltözik.',
  tearing: 'A hangyák bontják a pókhálót: {percent}%.',
  news: {
    torn: 'Lebontottátok a pókhálót, és a pók odébbállt. +1 fejlesztési pont.',
    left: 'A hálószövő pók továbbköltözött, szabad az út.',
    caught: 'A hálószövő pók továbbköltözött. {count} hangyát fogott el.',
    scared: 'A hálószövő pók továbbköltözött. {count} hangyát ijesztett haza.',
  },
} as const;
