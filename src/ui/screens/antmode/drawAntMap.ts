import type { AntMapNest, AntMapPlaces, LandmarkKind } from '@application/antMap';
import type { MinimapViewModel } from '@application/presenters/MinimapPresenter';

/** How far the map reaches from her (mm): on the ground, and in the nest. */
const REACH_MM = { ground: 260, nest: 75 } as const;
const LOOK = {
  ground: '#b39a6c',
  soil: '#4a3423',
  open: '#cdb488',
  ant: '#1c1712',
  food: '#ffd24a',
  insect: '#d9482b',
  nest: '#ffc56b',
  outline: '#2a1b12',
  her: '#fffaf0',
} as const;
const LANDMARKS: Readonly<Record<LandmarkKind, string>> = {
  water: '#4f86a6',
  bush: '#5f7f45',
  plant: '#7fa354',
  stone: '#85807a',
  wood: '#5b412c',
};
const SQUADS = ['#3f8cf2', '#d957d9', '#fa8c1f'] as const;

/** Where she is and looks, and what the map points to. */
export interface AntOnMap {
  readonly x: number;
  /** z on the ground; in the nest the height over its bottom. */
  readonly y: number;
  readonly heading: number;
}

/** The ground round her, turned so that what is ahead of her is up. */
export function drawGroundMap(
  ctx: CanvasRenderingContext2D,
  sizePx: number,
  her: AntOnMap,
  places: AntMapPlaces,
  vm: MinimapViewModel,
): void {
  const half = sizePx / 2;
  const scale = half / REACH_MM.ground;
  ctx.fillStyle = LOOK.ground;
  ctx.fillRect(0, 0, sizePx, sizePx);
  ctx.save();
  ctx.translate(half, half);
  ctx.rotate(-her.heading);
  const near = REACH_MM.ground;
  const circle = (x: number, z: number, radiusMm: number, leastPx: number, colour: string) => {
    const [dx, dz] = [x - her.x, z - her.y];
    if (Math.hypot(dx, dz) > near + radiusMm) return;
    disc(ctx, dx * scale, dz * scale, Math.max(leastPx, radiusMm * scale), colour);
  };
  for (const { kind, x, z, radiusMm } of places.landmarks) {
    circle(x, z, radiusMm, 1.5, LANDMARKS[kind]);
  }
  pairs(vm.ants, (x, z) => circle(x, z, 0, 1.4, LOOK.ant));
  pairs(vm.food, (x, z) => circle(x, z, 0, 3.5, LOOK.food));
  pairs(vm.insects, (x, z) => circle(x, z, 0, 3.5, LOOK.insect));
  if (vm.spider) circle(vm.spider.x, vm.spider.z, 0, 5.5, LOOK.insect);
  for (const { slot, x, z } of vm.squads) {
    circle(x, z, 0, 4, SQUADS[(slot - 1) % SQUADS.length] ?? LOOK.her);
  }
  const { entrance } = places;
  goal(ctx, (entrance.x - her.x) * scale, (entrance.z - her.y) * scale, half);
  ctx.restore();
  arrowhead(ctx, half, half, 0);
}

/** The nest's slice round her, upright, `soil` its picture (`nestPicture`). */
export function drawNestMap(
  ctx: CanvasRenderingContext2D,
  sizePx: number,
  her: AntOnMap,
  nest: AntMapNest,
  soil: HTMLCanvasElement,
  store: readonly [number, number, number] | null,
): void {
  const half = sizePx / 2;
  const scale = half / REACH_MM.nest;
  const topMm = nest.rows * nest.voxelMm;
  ctx.fillStyle = LOOK.soil;
  ctx.fillRect(0, 0, sizePx, sizePx);
  const [left, top] = [half - her.x * scale, half - (topMm - her.y) * scale];
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(soil, left, top, nest.columns * nest.voxelMm * scale, topMm * scale);
  ctx.fillStyle = '#9fb3a0';
  if (top > 0) ctx.fillRect(0, 0, sizePx, top);
  ctx.save();
  ctx.translate(half, half);
  if (store) disc(ctx, (store[0] - her.x) * scale, (her.y - store[1]) * scale, 5, LOOK.food);
  goal(ctx, (nest.exitMm - her.x) * scale, (her.y - topMm) * scale, half);
  ctx.restore();
  arrowhead(ctx, half, half, her.heading);
}

/** The slice's tunnels and chambers, a pixel a voxel, drawn onto `canvas`. */
export function drawNestPicture(canvas: HTMLCanvasElement, nest: AntMapNest): void {
  canvas.width = nest.columns;
  canvas.height = nest.rows;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = LOOK.soil;
  ctx.fillRect(0, 0, nest.columns, nest.rows);
  ctx.fillStyle = LOOK.open;
  for (let row = 0; row < nest.rows; row++) {
    for (let column = 0; column < nest.columns; column++) {
      if (nest.isOpen(column, row)) ctx.fillRect(column, row, 1, 1);
    }
  }
}

function pairs(xz: readonly number[], put: (x: number, z: number) => void): void {
  for (let k = 0; k + 1 < xz.length; k += 2) put(xz[k] ?? 0, xz[k + 1] ?? 0);
}

function disc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colour: string,
): void {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** The nest's mouth: a ring with its hole; beyond the map it waits at the rim, on its side. */
function goal(ctx: CanvasRenderingContext2D, x: number, y: number, half: number): void {
  const far = Math.hypot(x, y);
  const most = half - 11;
  const share = far > most ? most / far : 1;
  disc(ctx, x * share, y * share, 8, LOOK.outline);
  disc(ctx, x * share, y * share, 6.5, LOOK.nest);
  disc(ctx, x * share, y * share, 3, LOOK.outline);
}

/** Her: an arrowhead at (x, y), turned by `heading` from the map's top. */
function arrowhead(ctx: CanvasRenderingContext2D, x: number, y: number, heading: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(7, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fillStyle = LOOK.her;
  ctx.strokeStyle = LOOK.outline;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}
