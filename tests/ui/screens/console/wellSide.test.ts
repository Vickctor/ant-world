import { sideAfter } from '@ui/screens/console/wellSide';
import { describe, expect, it } from 'vitest';

describe('the panel two share on a touch screen (M8-16)', () => {
  it('turns to a new pick, and back to the work once it is let go of', () => {
    expect(sideAfter('work', '', 'ant 1')).toBe('selection');
    expect(sideAfter('work', 'ant 1', 'ant 2')).toBe('selection');
    expect(sideAfter('selection', 'ant 2', '')).toBe('work');
  });

  it('stays where the player turned it while the pick is the same', () => {
    expect(sideAfter('work', 'ant 1', 'ant 1')).toBe('work');
    expect(sideAfter('selection', '', '')).toBe('selection');
  });
});
