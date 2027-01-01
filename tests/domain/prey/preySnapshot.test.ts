import { SnapshotBuffer } from '@application/SnapshotBuffer';
import { Prey, WHOLE } from '@domain/prey/Prey';
import type { PreyKind } from '@domain/prey/PreyBalance';
import type { PreyHerd } from '@domain/prey/PreyHerd';
import { writePreySnapshot } from '@domain/prey/preySnapshot';
import { ANT_CLIP_CURL, ANT_CLIP_IDLE, ANT_CLIP_STRUGGLE } from '@domain/sim/RenderSnapshot';
import { describe, expect, it } from 'vitest';

const VISIT = { id: 3, arrivesAt: 0, leavesAt: 1e9, entryCell: 0, exitCell: 0, plant: -1 } as const;

/** The clips an insect of `kind` shows over a minute, one in every 100 ms. */
function clips(kind: PreyKind, vigour: number, held: boolean): number[] {
  const prey = new Prey({ ...VISIT, kind }, undefined, { ...WHOLE, vigour });
  prey.held = held;
  prey.slot = 0;
  const herd = {
    moves: { capacity: 1, region: [0], writePose: () => {} },
    route: { generation: [0] },
    items: [prey],
  } as unknown as PreyHerd;
  const sink = new SnapshotBuffer(1);
  return Array.from({ length: 600 }, (_, k) => {
    writePreySnapshot(sink, herd, k, k * 100);
    return sink.current.antVisual[2] ?? -1;
  });
}

const share = (all: readonly number[], clip: number) =>
  all.filter((one) => one === clip).length / all.length;

describe('the insects as drawn', () => {
  it('struggle in bouts while the ants hold them, the seldomer the weaker they are (M8-26)', () => {
    const fresh = clips('beetle', 1, true);
    const spent = clips('beetle', 0.05, true);
    expect(share(fresh, ANT_CLIP_STRUGGLE)).toBeGreaterThan(0.8);
    expect(share(fresh, ANT_CLIP_STRUGGLE)).toBeLessThan(1);
    expect(share(spent, ANT_CLIP_STRUGGLE)).toBeGreaterThan(0.25);
    expect(share(spent, ANT_CLIP_STRUGGLE)).toBeLessThan(0.5);
    expect(share(spent, ANT_CLIP_IDLE)).toBeGreaterThan(0.5);
  });

  it('a held caterpillar stays rolled up between its bouts, and none struggles by itself', () => {
    const held = clips('caterpillar', 0.5, true);
    expect(share(held, ANT_CLIP_STRUGGLE) + share(held, ANT_CLIP_CURL)).toBe(1);
    expect(share(clips('caterpillar', 0.5, false), ANT_CLIP_STRUGGLE)).toBe(0);
  });
});
