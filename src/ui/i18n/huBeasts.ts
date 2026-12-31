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
    toad: {
      label: 'Varangy',
      found:
        'Varangy ült le a hangyák útja mellé. Meg sem moccan, de aki elé kerül, azt a nyelvével bekapja.',
      danger:
        'Elűzni nem lehet, de egy óránál tovább nem marad. Jelöld kerülendőnek a helyet, küldd máshová a gyűjtőket, vagy hívj haza mindenkit.',
      waitHint: 'Magától továbbmászik, legkésőbb egy óra múlva.',
      gone: 'A varangy továbbmászott, egyetlen hangyát sem kapott be.',
      goneCaught: 'A varangy továbbmászott. {count} hangyát kapott be.',
      goneScared: 'A varangy továbbmászott. {count} hangyát ijesztett haza.',
    },
    lizard: {
      label: 'Fürge gyík',
      found: 'Fürge gyík sütkérezik egy kövön. Villámgyors, de a legtöbb hangyát békén hagyja.',
      danger:
        'Elűzni nem lehet: ha felmelegedett, magától elszalad. Kerülendő jelöléssel megkerülik.',
      waitHint: 'Fél óra, háromnegyed óra múlva elszalad.',
      gone: 'A gyík elszaladt a kőről, egyetlen hangyát sem bántott.',
      goneCaught: 'A gyík elszaladt a kőről. {count} hangyát kapott el.',
      goneScared: 'A gyík elszaladt a kőről. {count} hangyát ijesztett haza.',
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
