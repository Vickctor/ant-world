/** Those that lie in wait and the ladybird (MV-04, ADR-0175): the cards, and how it ended. */
export const HU_BEASTS = {
  ambush: {
    antlion: {
      label: 'Hangyaleső',
      found:
        'Homoktölcsér az úton! Az alján egy hangyaleső lárvája lapul, és homokkal dobálja azt, aki belecsúszik.',
      danger:
        'Van, aki kimászik belőle. Elűzni nem lehet, de meg lehet kerülni: jelöld kerülendőnek, vagy rajzolj utat másfelé.',
      waitHint: 'Az eső szétmossa a tölcsért, és pár nap múlva a lárva is odébbáll.',
      gone: 'A hangyaleső odébbállt, egyetlen hangyát sem fogott.',
      goneCaught: 'A hangyaleső odébbállt. {count} hangyát fogott el.',
      goneScared: 'A hangyaleső odébbállt. {count} hangyát ijesztett haza.',
    },
  },
  caught: 'Eddig {count} hangyát kapott el.',
  avoid: 'Kerüljék ki',
  avoidHint: 'Kerülendő jelölés kerül rá: a hangyák körbejárják. A jelölés vele együtt eltűnik.',
  ladybird: {
    label: 'Katica a levéltetveken',
    came: 'Katica szállt a levéltetvekre, amelyeket a hangyáid fejnek. Egyenként eszi meg őket.',
    eaten: 'Eddig {count} levéltetvet evett meg.',
    send: 'Menjen oda egy osztag',
    sendHint:
      'Szabad hangyák indulnak a növényhez. Három is elég, hogy elkergessék; ahol őrhely áll, onnan maguktól is elzavarják.',
    waitHint: 'Jóllakik, és egy-két óra múlva továbbrepül. Néhány levéltetvet mindig meghagy.',
    driven: 'A hangyák elkergették a katicát: felrepült a levéltetvekről.',
    drivenEaten:
      'A hangyák elkergették a katicát. {count} levéltetvet evett meg, mielőtt felrepült.',
    left: 'A katica jóllakott, és továbbrepült. {count} levéltetvet evett meg.',
    leftNone: 'A katica továbbrepült, egyetlen levéltetvet sem evett meg.',
  },
} as const;
