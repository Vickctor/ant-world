import { vertexColor } from 'three/tsl';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh } from '../gfx/three';

/** Prototype: a soft strip of garden over the nest: light through leaves, and the grass's feet. */
export function skyAbove(width: number, height: number, z: number): Group {
  const reach = 460;
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const vertex = (x: number, y: number, at: number, c: readonly number[]) => {
    positions.push(x, y, at);
    colors.push(...c);
    return positions.length / 3 - 1;
  };
  const hash = (k: number) => {
    const s = Math.sin(k * 12.9898 + 4.1) * 43758.5453;
    return s - Math.floor(s);
  };
  const [nx, ny, high] = [150, 26, 120];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const [u, v] = [i / nx, j / ny];
      let glow = 0;
      for (let k = 0; k < 26; k++) {
        const d = Math.hypot((u - hash(k)) * 9, (v - 0.2 - hash(k + 50) * 0.9) * 1.6);
        glow += Math.exp(-((d / (0.16 + 0.22 * hash(k + 90))) ** 2)) * (0.4 + 0.6 * hash(k + 20));
      }
      const g = Math.min(1.3, glow);
      vertex(-reach + (width + 2 * reach) * u, height - 6 + high * v, z - 60, [
        0.075 + 0.5 * g,
        0.115 + 0.52 * g,
        0.045 + 0.2 * g,
      ]);
      if (i < nx && j < ny) {
        const a = j * (nx + 1) + i;
        index.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1);
      }
    }
  for (let k = 0; k < 900; k++) {
    const x = -reach + (width + 2 * reach) * hash(k * 1.7);
    if (Math.abs(x - width / 2) < 22) continue;
    const tall = 5 + 20 * hash(k * 3.1) ** 1.6;
    const lean = (hash(k * 5.3) - 0.5) * 14;
    const wide = 0.35 + 0.5 * hash(k * 7.7);
    const deep = z - 30 * hash(k * 9.1);
    const lit = 0.5 + 0.8 * hash(k * 11.3);
    const foot = [0.03 * lit, 0.042 * lit, 0.012 * lit];
    const tip = [0.17 * lit, 0.26 * lit, 0.05 * lit];
    const a = vertex(x - wide, height - 2, deep, foot);
    vertex(x + wide, height - 2, deep, foot);
    vertex(x + lean * 0.3 + wide * 0.7, height + tall * 0.55, deep, tip);
    vertex(x + lean * 0.3 - wide * 0.7, height + tall * 0.55, deep, tip);
    vertex(x + lean, height + tall, deep, tip);
    index.push(a, a + 1, a + 2, a, a + 2, a + 3, a + 3, a + 2, a + 4);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(index);
  const material = new MeshBasicNodeMaterial();
  material.colorNode = vertexColor();
  material.side = DoubleSide;
  material.fog = false;
  const group = new Group();
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  group.add(mesh);
  group.name = 'SkyAbove';
  return group;
}
