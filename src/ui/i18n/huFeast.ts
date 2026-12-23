/** The great feast (M5-03b, ADR-0129): what fell, the decision, and how it ended. */
export const HU_FEAST = {
  label: 'Lakoma az erdőben',
  fallen: {
    bigCaterpillar:
      'Lakoma! Hatalmas hernyó pottyant le a fáról a fészek közelében: csupa fehérje.',
    raspberry: 'Lakoma! Óriási málna hullott a fészek közelébe, tele édes lével.',
    blackberry: 'Lakoma! Óriási szeder hullott a fészek közelébe, tele édes lével.',
    wildApple: 'Lakoma! Nagy, érett vadalma hullott a fészek közelébe, tele édes lével.',
    wildPear: 'Lakoma! Nagy, érett vadkörte hullott a fészek közelébe, tele édes lével.',
  },
  spider: 'Siessetek: a nyüzsgésre a farkaspók is odajöhet.',
  answer: {
    haul: 'Hordja haza egy osztag',
    guard: 'Őrizzék meg',
  },
  answerHint: {
    haul: 'Legfeljebb 15 szabad hangya indul érte osztagként, és addig hordja, amíg el nem fogy.',
    guard:
      'Őrhely kerül mellé, és a szabad hangyákból annyi őr, amennyi a pókot elűzi. Az őrhely a lakoma után is megmarad; az Akciók között szüntetheted meg.',
  },
  waitHint: 'A gyűjtők maguktól is hordják, ahogy ráérnek.',
  news: {
    eaten: 'Vége a lakomának: a hangyák az utolsó falatig hazahordták, {mg} mg élelmet.',
    left: 'Vége a lakomának: a maradék megromlott. A hangyák {mg} mg élelmet hordtak haza.',
    none: 'Vége a lakomának: megromlott, mielőtt a hangyák hozzáfértek volna.',
  },
} as const;
