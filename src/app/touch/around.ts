import { ANT_TOUCH } from '@content/balance/antTouch';

/** The ground the small things lie on. */
export interface TouchGround {
  /** The height of what one stands on at (x, z): the ground, or what lies on it. */
  floorAt(x: number, z: number): number;
  /** The same for those who go under the fallen leaves. */
  underAt(x: number, z: number): number;
  /** A fallen leaf lies over (x, z). */
  sheltered(x: number, z: number): boolean;
  /** Something big stands at (x, z), or water. */
  blocked(x: number, z: number): boolean;
}

const TRIES = 12;

/**
 * Writes a free place about (x, z) into `out`: anywhere about her when she has just come, else
 * at the rim, where nobody sees it come. False where there is none.
 */
export function placeAbout(
  out: { x: number; z: number },
  x: number,
  z: number,
  first: boolean,
  ground: TouchGround,
): boolean {
  const { nearMm, farMm, firstMm } = ANT_TOUCH.about;
  const from = first ? firstMm : nearMm;
  for (let k = 0; k < TRIES; k++) {
    const far = Math.sqrt(from ** 2 + Math.random() * (farMm ** 2 - from ** 2));
    const angle = Math.random() * Math.PI * 2;
    out.x = x + Math.cos(angle) * far;
    out.z = z + Math.sin(angle) * far;
    if (!ground.blocked(out.x, out.z)) return true;
  }
  return false;
}

export function isGone(at: { x: number; z: number }, x: number, z: number): boolean {
  return Math.hypot(at.x - x, at.z - z) > ANT_TOUCH.about.farMm + 5;
}
