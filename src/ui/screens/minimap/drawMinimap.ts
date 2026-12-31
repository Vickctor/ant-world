import type { GroundsInfo } from '@application/groundsInfo';
import type { MinimapViewModel } from '@application/presenters/MinimapPresenter';

/** The map's colours: the forest by how well it is known, and what moves on it. */
const LOOK = {
  unseen: '#2b3127',
  past: '#5b5a40',
  now: '#a09a62',
  edge: 'rgb(244 236 216 / 0.55)',
  nest: '#7a4a24',
  ant: '#1c1712',
  food: '#f2c94c',
  insect: '#d9482b',
  post: '#f2e04a',
  camera: '#fffaf0',
  passage: '#8fd08a',
  rich: '#6f9f35',
  poor: '#5a2f1b',
  squads: ['#3f8cf2', '#d957d9', '#fa8c1f'],
} as const;
const LEVEL_COLOURS = [LOOK.unseen, LOOK.past, LOOK.now] as const;

/** Map pixels per mm, and the map point of forest point (x, z): x to the right, z down. */
function frame(vm: MinimapViewModel, sizePx: number) {
  const scale = sizePx / (2 * vm.halfMm);
  return {
    scale,
    u: (x: number) => (x + vm.halfMm) * scale,
    v: (z: number) => (z + vm.halfMm) * scale,
  };
}

/** Draws the minimap on `ctx`, `sizePx` across (M7-02d). */
export function drawMinimap(
  ctx: CanvasRenderingContext2D,
  vm: MinimapViewModel,
  sizePx: number,
): void {
  const { u, v, scale } = frame(vm, sizePx);
  drawRegions(ctx, vm, sizePx);
  if (vm.grounds) drawGrounds(ctx, vm.grounds, { u, v, scale });
  ctx.strokeStyle = LOOK.edge;
  ctx.lineWidth = 1;
  const inner = vm.innerHalfMm * 2 * scale;
  ctx.strokeRect(u(-vm.innerHalfMm), v(-vm.innerHalfMm), inner, inner);
  dots(ctx, vm.food, u, v, 1.5, LOOK.food);
  dots(ctx, vm.ants, u, v, 0.8, LOOK.ant);
  dots(ctx, vm.insects, u, v, 1.6, LOOK.insect);
  if (vm.spider) dot(ctx, u(vm.spider.x), v(vm.spider.z), 3, LOOK.insect);
  for (const { x, z } of vm.passages) ring(ctx, u(x), v(z), 2.5, LOOK.passage);
  if (vm.web) cross(ctx, u(vm.web.x), v(vm.web.z), 3, LOOK.insect);
  for (const { x, z } of vm.ambushes) ring(ctx, u(x), v(z), 2.5, LOOK.insect);
  for (const post of vm.posts) square(ctx, u(post.x), v(post.z), 4, LOOK.post);
  for (const squad of vm.squads) {
    const colour = LOOK.squads[(squad.slot - 1) % LOOK.squads.length] ?? LOOK.camera;
    ring(ctx, u(squad.x), v(squad.z), 3.5, colour);
  }
  dot(ctx, u(vm.entranceX), v(vm.entranceZ), 3, LOOK.nest);
  if (vm.camera) cross(ctx, u(vm.camera.x), v(vm.camera.z), 5, LOOK.camera);
}

/** The regions, coloured by how well they are known. */
function drawRegions(ctx: CanvasRenderingContext2D, vm: MinimapViewModel, sizePx: number): void {
  ctx.fillStyle = LOOK.unseen;
  ctx.fillRect(0, 0, sizePx, sizePx);
  const cell = sizePx / Math.max(1, vm.side);
  for (let row = 0; row < vm.side; row++) {
    for (let col = 0; col < vm.side; col++) {
      const level = vm.levels[row * vm.side + col] ?? 0;
      if (level === 0) continue;
      ctx.fillStyle = LEVEL_COLOURS[level] ?? LOOK.now;
      // A little over, so no seam shows between them.
      ctx.fillRect(col * cell, row * cell, cell + 0.5, cell + 0.5);
    }
  }
}

/** The known foraging areas (MJ-01): greener where rich, brown where exhausted; the chosen framed. */
function drawGrounds(
  ctx: CanvasRenderingContext2D,
  { areas, areaMm, chosen, home }: GroundsInfo,
  { u, v, scale }: ReturnType<typeof frame>,
): void {
  const size = areaMm * scale;
  for (const { area, x, z, known, richness } of areas) {
    if (!known) continue;
    ctx.fillStyle = richness < 0.5 ? LOOK.poor : LOOK.rich;
    ctx.globalAlpha = Math.min(0.6, Math.abs(richness - 0.5));
    ctx.fillRect(u(x) - size / 2, v(z) - size / 2, size, size);
    ctx.globalAlpha = 1;
    if (area !== chosen || area === home) continue;
    ctx.strokeStyle = LOOK.food;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(u(x) - size / 2, v(z) - size / 2, size, size);
  }
}

type Place = (mm: number) => number;

function dots(
  ctx: CanvasRenderingContext2D,
  xz: readonly number[],
  u: Place,
  v: Place,
  r: number,
  colour: string,
): void {
  ctx.fillStyle = colour;
  for (let k = 0; k + 1 < xz.length; k += 2) {
    ctx.fillRect(u(xz[k] ?? 0) - r, v(xz[k + 1] ?? 0) - r, 2 * r, 2 * r);
  }
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string): void {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ring(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  colour: string,
): void {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

function square(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  colour: string,
): void {
  ctx.fillStyle = colour;
  ctx.fillRect(x - size / 2, y - size / 2, size, size);
}

function cross(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  colour: string,
): void {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.lineTo(x + r, y);
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y + r);
  ctx.stroke();
}

/** The forest point (mm) under map point (`fx`, `fy`), each 0 … 1 across the map. */
export function minimapPoint(vm: MinimapViewModel, fx: number, fy: number): [number, number] {
  return [(fx * 2 - 1) * vm.halfMm, (fy * 2 - 1) * vm.halfMm];
}
