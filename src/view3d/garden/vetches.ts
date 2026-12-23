import type { WildInfo } from '@application/wildsInfo';
import { copyHash } from '../assets/bakeCopies';
import { ConeGeometry, CylinderGeometry, type Mesh, SphereGeometry } from '../gfx/three';
import { type Copy, copies, type Ground } from './wildParts';

const PLANTS = 11;
/** Pairs of leaflets up a stem, and its height at scale 1 (mm). */
const PAIRS = 6;
const STEM_MM = 46;
const FLOWERS = 3;

/** Vetches round the slope's far edge: a stem, leaflets in pairs, purple flowers at the top. */
export function vetches(place: WildInfo, heightAt: Ground): readonly Mesh[] {
  const plants = Array.from({ length: PLANTS }, (_, k) => plantAt(place, heightAt, k));
  const plantOf = (k: number, each: number) => plants[Math.floor(k / each)] as Copy;
  const stem = new CylinderGeometry(0.35, 0.6, STEM_MM, 5);
  stem.translate(0, STEM_MM / 2, 0);
  const leaflet = new SphereGeometry(1, 6, 4);
  leaflet.scale(4.2, 0.35, 1.7);
  leaflet.translate(4.4, 0, 0);
  const flower = new ConeGeometry(1.7, 4.6, 6);
  flower.rotateZ(1.9);
  flower.translate(2.6, 0, 0);
  return [
    copies(stem, 0x5d7a35, PLANTS, (k) => plantOf(k, 1)),
    copies(leaflet, 0x6f9440, PLANTS * PAIRS * 2, (k) => {
      const plant = plantOf(k, PAIRS * 2);
      const step = k % (PAIRS * 2);
      const pair = Math.floor(step / 2);
      const up = STEM_MM * (0.15 + 0.12 * pair) * plant.scale;
      return { ...plant, y: plant.y + up, turn: plant.turn + pair * 0.5 + (step % 2) * Math.PI };
    }),
    copies(flower, 0x8a5bb0, PLANTS * FLOWERS, (k) => {
      const plant = plantOf(k, FLOWERS);
      const up = STEM_MM * (0.86 + 0.06 * (k % FLOWERS)) * plant.scale;
      return { ...plant, y: plant.y + up, turn: plant.turn + (k % FLOWERS) * 2.1 };
    }),
  ];
}

function plantAt({ x, z, radiusMm, passage }: WildInfo, heightAt: Ground, k: number): Copy {
  const out = Math.atan2(z - passage.z, x - passage.x);
  const angle = out + (k / (PLANTS - 1) - 0.5) * 4.2;
  const away = radiusMm * (0.86 + 0.2 * copyHash(k, 67));
  const px = x + Math.cos(angle) * away;
  const pz = z + Math.sin(angle) * away;
  const scale = 0.75 + 0.5 * copyHash(k, 71);
  return { x: px, y: heightAt(px, pz) - 0.5, z: pz, turn: copyHash(k, 73) * 6.3, scale };
}
