import type { Document } from '@gltf-transform/core';
import { bakeBoneTable } from './bakeAnim.ts';
import { CONTRACT } from './contract.ts';
import type { SourceCreatureItem } from './sourceManifest.ts';

/** Plays every clip through the baked table and follows the manifest's foot points. */
export function checkFeet(document: Document, itemId: string, item: SourceCreatureItem): string[] {
  const table = bakeBoneTable(document, item.bones, item.clips);
  const feet = Object.entries(item.feet).map(([bone, point]) => ({
    row: item.bones.indexOf(bone),
    point,
  }));
  if (feet.length < CONTRACT.minFeetDown || feet.some((foot) => foot.row < 0)) {
    return [`${itemId}: a manifest talppontjai hiányosak`];
  }
  const problems: string[] = [];
  const texel = (row: number, x: number): Float32Array =>
    table.texels.subarray((row * table.width + x) * 4, (row * table.width + x) * 4 + 4);
  for (const [name, placed] of Object.entries(table.clips)) {
    const speed = name.endsWith('walk') ? item.strideLength / placed.frames : 0;
    let fewest = feet.length;
    let slip = 0;
    const start: ([number, number] | null)[] = feet.map(() => null);
    for (let step = 0; step < 2 * placed.frames; step++) {
      const x = placed.start + (step % placed.frames);
      let down = 0;
      feet.forEach((foot, f) => {
        const q = texel(foot.row * 2, x);
        const t = texel(foot.row * 2 + 1, x);
        const [px, py, pz] = rotate(q, foot.point);
        const height = py + (t[1] ?? 0);
        const ground: [number, number] = [px + (t[0] ?? 0), pz + (t[2] ?? 0) + speed * step];
        if (height > CONTRACT.footGroundMm) {
          start[f] = null;
          return;
        }
        down++;
        const from = start[f];
        if (from) {
          slip = Math.max(slip, Math.hypot(ground[0] - from[0], ground[1] - from[1]));
        } else {
          start[f] = ground;
        }
      });
      fewest = Math.min(fewest, down);
    }
    if (fewest < CONTRACT.minFeetDown) {
      problems.push(`${name}: van olyan képkocka, ahol csak ${fewest} láb van a földön`);
    }
    const share = slip / item.strideLength;
    if (share > CONTRACT.maxFootSlip) {
      problems.push(
        `${name}: a talp ${(share * 100).toFixed(1)}%-ot csúszik a lépéshosszhoz képest (legfeljebb ${CONTRACT.maxFootSlip * 100}%)`,
      );
    }
  }
  return problems;
}

/** v + 2·q.xyz × (q.xyz × v + w·v) */
function rotate(q: ArrayLike<number>, v: readonly number[]): [number, number, number] {
  const [x, y, z, w] = [q[0] ?? 0, q[1] ?? 0, q[2] ?? 0, q[3] ?? 1];
  const [vx, vy, vz] = [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0];
  const cx = y * vz - z * vy + w * vx;
  const cy = z * vx - x * vz + w * vy;
  const cz = x * vy - y * vx + w * vz;
  return [vx + 2 * (y * cz - z * cy), vy + 2 * (z * cx - x * cz), vz + 2 * (x * cy - y * cx)];
}
