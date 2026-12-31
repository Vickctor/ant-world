import { absenceNumbers } from '@ui/screens/journal/absenceNumbers';
import { absenceSentences } from '@ui/screens/journal/absenceSentences';
import { describe, expect, it } from 'vitest';
import { absence } from '../../../support/absenceFixtures';

/** What the food brought in fills of each HUD meter (M5-02g). */
const SHARES = { protein: 12, sugar: 5.2, water: 0.3 };

describe('absenceSentences', () => {
  it('tells an absence in a few sentences', () => {
    expect(absenceSentences(absence(), SHARES)).toEqual([
      '8 óra telt el, amióta itt jártál.',
      'Az idő többnyire derült volt.',
      '2 órán át esett.',
      'A hangyák 4 darab új élelmet találtak az erdőben, és 3 darabból hordtak haza.',
      'A fészekbe 21 mg cukor (+5%), 3 mg fehérje (+12%) és 1 mg víz (+0,3%) került.',
      'A felderítők 1 növényen levéltetveket találtak.',
      '2 új hangya kelt ki.',
      '1 hangya pusztult el: 1 öregségben.',
      'Köztük 1 olyan is volt, akit ismertél; a lap bezárása után olvashatsz róluk.',
      'A takarítók 12 mg hulladékot és 1 tetemet vittek ki.',
    ]);
  });

  it('tells the rested part, the losses and the end, and leaves out what did not happen', () => {
    const record = absence({
      fromWall: 0,
      toWall: 5 * 24 * 3_600_000,
      restedMs: 2 * 24 * 3_600_000,
      weatherHours: { clear: 0, overcast: 0, rain: 0, drought: 0, heat: 0, snow: 0 },
      foodAppeared: 0,
      foodUsed: 0,
      sugarMg: 0,
      proteinMg: 0,
      waterMg: 0,
      honeydewMg: 0,
      aphidsFound: 0,
      hatched: 0,
      departed: {
        age: 2,
        hunger: 5,
        thirst: 0,
        fight: 0,
        spider: 0,
        flood: 0,
        bird: 0,
        antlion: 0,
        toad: 0,
        lizard: 0,
        wild: 0,
        farewell: 1,
      },
      familiar: [1],
      queen: 'died',
      ended: true,
      carriedOutMg: 0,
      bodiesCarried: 0,
    });
    expect(absenceSentences(record, SHARES)).toEqual([
      '5 nap telt el, amióta itt jártál.',
      'Ebből 2 nap átpihent a kolónia: ebben a módban legfeljebb 3 nap távollétet élnek meg.',
      'A hangyák nem találtak új élelmet az erdőben, és nem is hordtak haza.',
      'Új hangya nem kelt ki.',
      '7 hangya pusztult el: 2 öregségben, 5 éhen.',
      '1 hangya elbúcsúzott, és kisétált az erdőből.',
      'A királynő elpusztult.',
      'A kolónia kihalt.',
    ]);
  });

  it('tells food that came but was not reached, or reached but not new', () => {
    const untouched = absenceSentences(absence({ foodAppeared: 5, foodUsed: 0 }), SHARES);
    expect(untouched).toContain(
      'A hangyák 5 darab új élelmet találtak az erdőben, de egyikből sem hordtak haza.',
    );
    const old = absenceSentences(absence({ foodAppeared: 0, foodUsed: 2 }), SHARES);
    expect(old).toContain('A gyűjtők 2 darabból hordtak haza.');
  });

  it('names only what the ants brought in', () => {
    const sentences = absenceSentences(
      absence({ sugarMg: 16.2, proteinMg: 3, waterMg: 0.2 }),
      SHARES,
    );
    expect(sentences).toContain('A fészekbe 16 mg cukor (+5%) és 3 mg fehérje (+12%) került.');
    const none = { protein: 0, sugar: 0, water: 0 };
    const water = absenceSentences(absence({ sugarMg: 0, proteinMg: 0, waterMg: 4 }), none);
    expect(water).toContain('A fészekbe 4 mg víz (+<0,1%) került.');
  });

  it('shows the colony before and now in numbers', () => {
    const rows = absenceNumbers(absence().before, absence().after);
    expect(rows.map((row) => [row.key, row.before, row.now])).toEqual([
      ['workers', '12', '13'],
      ['eggs', '3', '3'],
      ['larvae', '2', '2'],
      ['pupae', '1', '1'],
      ['sugar', '80%', '80%'],
      ['protein', '61%', '61%'],
      ['water', '90%', '90%'],
      ['aphids', '13', '13'],
      ['bodies', '0', '0'],
      ['nestWaste', '0 mg', '0 mg'],
      ['queen', '100%', '–'],
    ]);
    expect(rows.every((row) => row.label.length > 0)).toBe(true);
    // A colony with no ant left needs nothing: its stores show none.
    const gone = { ...absence().after, workers: 0, queenCondition: null, sugar: 100 };
    const after = absenceNumbers(absence().before, gone);
    expect(after.find((row) => row.key === 'sugar')?.now).toBe('–');
  });
});
