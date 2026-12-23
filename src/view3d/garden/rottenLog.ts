import type { WildInfo } from '@application/wildsInfo';
import { copyHash } from '../assets/bakeCopies';
import { CylinderGeometry, InstancedMesh, Mesh, Object3D } from '../gfx/three';
import { type Ground, solid } from './wildParts';

const BARK = 0x4b3423;
const SLABS = 9;

/** The log itself, sunk to half in the ground at the far edge, away from the passage. */
export function log({ x, z, radiusMm, passage }: WildInfo, heightAt: Ground): Mesh {
  const out = Math.atan2(z - passage.z, x - passage.x);
  const thick = 20;
  const at = radiusMm + thick * 0.6;
  const geometry = new CylinderGeometry(thick * 0.85, thick, radiusMm * 1.7, 9, 6);
  const spots = geometry.getAttribute('position');
  // Rotten: its round is eaten in here and there.
  for (let v = 0; v < spots.count; v++) {
    const eaten = 0.82 + 0.26 * copyHash(Math.round(spots.getX(v) * 7 + spots.getY(v) * 3), 5);
    spots.setX(v, spots.getX(v) * eaten);
    spots.setZ(v, spots.getZ(v) * eaten);
  }
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, solid(BARK));
  const lx = x + Math.cos(out) * at;
  const lz = z + Math.sin(out) * at;
  mesh.position.set(lx, heightAt(lx, lz) + thick * 0.25, lz);
  mesh.rotation.set(Math.PI / 2, 0, out, 'YXZ');
  mesh.rotation.y = -out;
  mesh.rotation.z = 0;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Curved plates of bark round the edge, off the way in. */
export function slabs({ x, z, radiusMm, passage }: WildInfo, heightAt: Ground): InstancedMesh {
  const geometry = new CylinderGeometry(9, 9, 24, 6, 1, true, 0, 1.7);
  const mesh = new InstancedMesh(geometry, solid(BARK), SLABS);
  const put = new Object3D();
  const out = Math.atan2(z - passage.z, x - passage.x);
  for (let k = 0; k < SLABS; k++) {
    const angle = out + (k / (SLABS - 1) - 0.5) * 4;
    const away = radiusMm * (0.86 + 0.16 * copyHash(k, 11));
    const px = x + Math.cos(angle) * away;
    const pz = z + Math.sin(angle) * away;
    put.position.set(px, heightAt(px, pz) - 5.5, pz);
    put.rotation.set(Math.PI / 2, copyHash(k, 13) * 6.3, Math.PI, 'YXZ');
    put.scale.setScalar(0.7 + 0.6 * copyHash(k, 17));
    put.updateMatrix();
    mesh.setMatrixAt(k, put.matrix);
  }
  mesh.castShadow = true;
  return mesh;
}
