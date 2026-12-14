import type { Primitive } from '@gltf-transform/core';

/** Each vertex follows exactly one bone at full weight, and no socket bone has vertices. */
export function checkSkinning(
  primitive: Primitive,
  name: string,
  joints: readonly string[],
  sockets: readonly string[],
): string[] {
  const indices = primitive.getAttribute('JOINTS_0');
  const weights = primitive.getAttribute('WEIGHTS_0');
  if (!indices || !weights) {
    return [`${name}: hiányzik a JOINTS_0 vagy a WEIGHTS_0 attribútum`];
  }
  if (primitive.getAttribute('JOINTS_1')) {
    return [`${name}: csúcsonként legfeljebb egy csont lehet (JOINTS_1 van)`];
  }
  let loose = 0;
  const used = new Set<string>();
  const joint: number[] = [];
  const weight: number[] = [];
  for (let i = 0; i < weights.getCount(); i++) {
    weights.getElement(i, weight);
    indices.getElement(i, joint);
    const nonzero = weight.filter((w) => w > 1e-6);
    if (nonzero.length !== 1 || Math.abs((nonzero[0] ?? 0) - 1) > 1e-3) {
      loose++;
      continue;
    }
    used.add(joints[joint[weight.indexOf(nonzero[0] ?? 0)] ?? -1] ?? '?');
  }
  const problems: string[] = [];
  if (loose > 0) {
    problems.push(`${name}: ${loose} csúcs nem pontosan egy csonthoz kötött, 1,0 súllyal`);
  }
  for (const socket of sockets) {
    if (used.has(socket)) {
      problems.push(`${name}: a ${socket} foglalatnak nem lehetnek csúcsai`);
    }
  }
  return problems;
}
