import type { DigPlan } from '@domain/nest/DigPlan';
import { type DigMarkData, inMark, type NestDigging } from '@domain/nest/NestDigging';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import type { DiggingInfo, DigMarkInfo } from '../diggingInfo';

/**
 * The `Digging` query's answers (M3-01): the same object while neither the marks nor the
 * nest's soil changed, so the list of marks does not re-render.
 */
export class DiggingAnswers {
  readonly #digging: NestDigging;
  readonly #plan: DigPlan;
  readonly #grid: VoxelGrid;
  readonly #depth: number;
  readonly #pelletMm3: number;
  #info: DiggingInfo | null = null;
  #marksAt = -1;
  #gridAt = -1;

  constructor(parts: {
    readonly digging: NestDigging;
    readonly plan: DigPlan;
    readonly grid: VoxelGrid;
    /** How far back the marks are dug (voxels). */
    readonly depthVoxels: number;
    /** The soil one pellet carries (mm³). */
    readonly pelletMm3: number;
  }) {
    this.#pelletMm3 = parts.pelletMm3;
    this.#digging = parts.digging;
    this.#plan = parts.plan;
    this.#grid = parts.grid;
    this.#depth = parts.depthVoxels;
  }

  info(): DiggingInfo {
    const digging = this.#digging;
    const grid = this.#grid;
    const info = this.#info;
    if (info && this.#marksAt === digging.version && this.#gridAt === grid.version) {
      return info.moundMm3 === digging.moundMm3 ? info : this.#keep(this.#withMound(info));
    }
    this.#marksAt = digging.version;
    this.#gridAt = grid.version;
    const marks = digging.marks.map(
      (mark): DigMarkInfo => ({
        ...mark,
        leftVoxels: this.#plan.leftIn(mark),
        totalVoxels: markArea(mark) * this.#depth,
      }),
    );
    return this.#keep(this.#withMound({ version: (info?.version ?? 0) + 1, marks }));
  }

  #withMound(info: Pick<DiggingInfo, 'version' | 'marks'>): DiggingInfo {
    const moundMm3 = this.#digging.moundMm3;
    return { ...info, moundMm3, pellets: Math.round(moundMm3 / this.#pelletMm3) };
  }

  #keep(info: DiggingInfo): DiggingInfo {
    this.#info = info;
    return info;
  }
}

/** The voxels of a mark's face: its rectangle, or a chamber's ellipse in it. */
function markArea(mark: DigMarkData): number {
  let area = 0;
  for (let y = mark.y0; y <= mark.y1; y++) {
    for (let x = mark.x0; x <= mark.x1; x++) if (inMark(mark, x, y)) area++;
  }
  return area;
}
