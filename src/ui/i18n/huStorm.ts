/** The cloudburst (M5-03a, ADR-0127): its omen, the decision, and what it cost. */
export const HU_STORM = {
  label: 'Felhőszakadás közeleg',
  coming:
    'Sötét felhők gyűlnek: felhőszakadás közeleg. Ha nyitva marad a bejárat, elönti a felső kamrákat.',
  left: 'Kitörésig: {time}.',
  answer: {
    seal: 'Zárják le a bejáratot',
    rescue: 'Vigyék le a fiókákat',
  },
  answerHint: {
    seal: 'Mindenki hazajön, és földdel eltömik a bejáratot. Egy órával a vihar után maguktól kiássák; addig nem jön élelem.',
    rescue:
      'A fészekben dolgozók a fiókákat olyan mély kamrába viszik, amit a víz nem ér el. A készletet és a hangyákat ez nem védi.',
  },
  wait: 'Várjunk',
  waitHint: 'Most nem történik semmi. A bejáratot később is lezárhatod (L).',
  pouringIn:
    'Zúdul be a víz! Zárd le a bejáratot (L). A felhőszakadás a nyitott bejáraton elönti a felső kamrákat: hangyák és fiókák fulladhatnak meg.',
  news: {
    dry: 'Elvonult a felhőszakadás. A bejárat zárva volt, a fészek szárazon maradt.',
    wet: 'Elvonult a felhőszakadás. Befolyt a víz, de senki nem veszett oda.',
    flooded: 'Elvonult a felhőszakadás. A víz elöntötte a fészek tetejét. Odaveszett: {lost}.',
    ants: '{count} hangya',
    brood: '{count} fióka',
    food: '{mg} mg élelem',
  },
} as const;
