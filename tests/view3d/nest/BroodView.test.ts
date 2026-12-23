import type { SoldiersInfo } from '@application/broodInfo';
import type { BroodCohortInfo, BroodInfo } from '@application/SimulationPort';
import type { BroodStage } from '@domain/colony/Brood';
import { emptyLayingFactors } from '@domain/rules/QueenLaying';
import { type InstancedMesh, Matrix4, Vector3 } from '@view3d/gfx/three';
import { type BroodLayout, BroodView } from '@view3d/nest/BroodView';
import { describe, expect, it } from 'vitest';

const pile = (x: number, spacing: number) => ({
  x,
  z: 8,
  spreadX: 4,
  spreadZ: 1.8,
  spacing,
  layer: 0.5,
});
/** A floor that rises to the right, as a chamber's does towards its end. */
const floorAt = (x: number) => 100 + 0.1 * (x - 100);
/** Two brood chambers (M2-02): the deep one (zone 1) and a shallow one (zone 2) higher up. */
const DEEP = {
  zone: 1,
  floorAt,
  piles: { egg: pile(92, 0.45), larva: pile(100, 1.6), pupa: pile(108, 2.4) },
};
const SHALLOW = {
  zone: 2,
  floorAt: (x: number) => 160 + 0 * x,
  piles: { egg: pile(42, 0.45), larva: pile(50, 1.6), pupa: pile(58, 2.4) },
};
const NO_SOLDIERS: SoldiersInfo = {
  ...{ direction: 'workers', level: 0, grown: 0, raising: 0 },
  ...{ firstBioDays: null, protein: 1, care: 1 },
};
const LAYOUT: BroodLayout = { chambers: [DEEP, SHALLOW] };

function brood(cohorts: readonly BroodCohortInfo[], version = 1): BroodInfo {
  const total = (stage: BroodStage) =>
    cohorts.filter((c) => c.stage === stage).reduce((sum, c) => sum + c.count, 0);
  return {
    version,
    eggs: total('egg'),
    larvae: total('larva'),
    pupae: total('pupa'),
    cohorts,
    laying: emptyLayingFactors(),
    pace: 'usual',
    soldiers: NO_SOLDIERS,
    warmth: 1,
    fed: 1,
    ants: 30,
    room: 500,
    nurses: 4,
    nursesWanted: 4,
    care: 1,
    sites: { egg: 1, larva: 1, pupa: 2 },
    chambers: [],
  };
}

function mesh(view: BroodView, stage: BroodStage, zone = 1): InstancedMesh {
  const found = view.object.getObjectByName(`brood_${stage}_${zone}`);
  if (!found) throw new Error(`no ${stage} mesh`);
  return found as InstancedMesh;
}

/** Where each young one of a pile lies, and how large it is drawn. */
function lying(pile: InstancedMesh): { readonly at: Vector3; readonly size: number }[] {
  const matrix = new Matrix4();
  return Array.from({ length: pile.count }, (_, k) => {
    pile.getMatrixAt(k, matrix);
    return { at: new Vector3().setFromMatrixPosition(matrix), size: matrix.getMaxScaleOnAxis() };
  });
}

describe('BroodView', () => {
  it('shows every young one in its stage’s pile, and nothing without a colony', () => {
    const view = new BroodView(LAYOUT);
    view.sync(null);
    expect(view.object.children.every((child) => !child.visible)).toBe(true);
    view.sync(
      brood([
        { stage: 'pupa', count: 3, progress: 0.4, zone: 1, soldier: false },
        { stage: 'larva', count: 2, progress: 0.1, zone: 1, soldier: false },
        { stage: 'larva', count: 4, progress: 0.9, zone: 1, soldier: false },
        { stage: 'egg', count: 12, progress: 0.2, zone: 1, soldier: false },
      ]),
    );
    expect([view.count('egg'), view.count('larva'), view.count('pupa')]).toEqual([12, 6, 3]);
    expect(mesh(view, 'pupa').visible).toBe(true);
    view.sync(brood([]));
    expect(view.count('egg')).toBe(0);
    view.dispose();
  });

  it('lays each pile on the chamber floor around its place, heaping up when it is full', () => {
    const view = new BroodView(LAYOUT);
    view.sync(brood([{ stage: 'egg', count: 200, progress: 0, zone: 1, soldier: false }]));
    let top = 0;
    const eggs = lying(mesh(view, 'egg'));
    expect(eggs).toHaveLength(200);
    for (const { at } of eggs) {
      expect(Math.abs(at.x - DEEP.piles.egg.x)).toBeLessThanOrEqual(DEEP.piles.egg.spreadX);
      expect(Math.abs(at.z - 8)).toBeLessThanOrEqual(DEEP.piles.egg.spreadZ);
      expect(at.y).toBeGreaterThanOrEqual(floorAt(at.x) - 1e-3);
      top = Math.max(top, at.y - floorAt(at.x));
    }
    // Two hundred eggs do not fit in one layer.
    expect(top).toBeGreaterThan(DEEP.piles.egg.layer);
    view.dispose();
  });

  it('draws larvae bigger as they grow, and lays a pile again only when it looks different', () => {
    const view = new BroodView(LAYOUT);
    const larva = () => lying(mesh(view, 'larva'))[0]?.size ?? 0;
    view.sync(brood([{ stage: 'larva', count: 1, progress: 0, zone: 1, soldier: false }]));
    const small = larva();
    const version = mesh(view, 'larva').instanceMatrix.version;
    view.sync(brood([{ stage: 'larva', count: 1, progress: 0.05, zone: 1, soldier: false }], 2));
    expect(mesh(view, 'larva').instanceMatrix.version).toBe(version);
    view.sync(brood([{ stage: 'larva', count: 1, progress: 0.95, zone: 1, soldier: false }], 3));
    expect(larva()).toBeGreaterThan(small * 1.6);
    view.dispose();
  });

  it('shows the young in the chamber they lie in, and moves them when carried (M2-02)', () => {
    const view = new BroodView(LAYOUT);
    view.sync(
      brood([
        { stage: 'larva', count: 2, progress: 0.3, zone: 1, soldier: false },
        { stage: 'pupa', count: 3, progress: 0.2, zone: 1, soldier: false },
        { stage: 'pupa', count: 1, progress: 0.2, zone: 2, soldier: false },
      ]),
    );
    expect([view.count('pupa', 1), view.count('pupa', 2), view.count('pupa')]).toEqual([3, 1, 4]);
    expect(mesh(view, 'larva', 2).visible).toBe(false);
    for (const { at } of lying(mesh(view, 'pupa', 2))) {
      expect(Math.abs(at.x - SHALLOW.piles.pupa.x)).toBeLessThanOrEqual(SHALLOW.piles.pupa.spreadX);
      expect(at.y).toBeGreaterThanOrEqual(160 - 1e-3);
    }
    // One more pupa carried up: the same total, but a different place, so it is laid again.
    view.sync(
      brood([
        { stage: 'larva', count: 2, progress: 0.3, zone: 1, soldier: false },
        { stage: 'pupa', count: 2, progress: 0.2, zone: 1, soldier: false },
        { stage: 'pupa', count: 2, progress: 0.2, zone: 2, soldier: false },
      ]),
    );
    expect([view.count('pupa', 1), view.count('pupa', 2)]).toEqual([2, 2]);
    // A zone the layout does not know falls to the first chamber.
    view.sync(brood([{ stage: 'egg', count: 5, progress: 0, zone: 7, soldier: false }]));
    expect(view.count('egg', 1)).toBe(5);
    view.dispose();
  });
});
