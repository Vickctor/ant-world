import type { WebInfo } from '@application/webInfo';
import { copyHash } from '../assets/bakeCopies';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LineBasicNodeMaterial,
  LineSegments,
  Mesh,
  MeshStandardNodeMaterial,
  SphereGeometry,
} from '../gfx/three';

/** The tangle hangs this high over the ground (mm), and its sticky threads run down to it. */
const HANG_MM = 13;
const FRAME_THREADS = 70;
const GUM_THREADS = 34;
const FLOATS_PER_THREAD = 6;
const SILK = 0xf4f6fa;
const SILK_OPACITY = 0.6;
const BODY = 0x4a3626;
const LEG_COUNT = 8;

type Ground = (x: number, z: number) => number;

/**
 * The cobweb spider's web (M7-06, ADR-0130): a tangle of threads over the way, sticky ones down
 * to the ground all round, and the small round spider hanging in the middle. Two draw calls for
 * the threads and the legs, two for the body; built once a web, fewer threads as it is torn.
 */
export class WebView {
  readonly object = new Group();
  readonly #heightAt: Ground;
  readonly #silk = new LineBasicNodeMaterial({ transparent: true, depthWrite: false });
  readonly #threads: LineSegments;
  readonly #spider = new Group();
  readonly #dark = new LineBasicNodeMaterial();
  readonly #skin = new MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0 });
  #shown = 0;
  #torn = -1;

  constructor(heightAt: Ground) {
    this.#heightAt = heightAt;
    this.#silk.color = new Color(SILK);
    this.#silk.opacity = SILK_OPACITY;
    this.#dark.color = new Color(BODY);
    this.#skin.color = new Color(BODY);
    this.#threads = new LineSegments(new BufferGeometry(), this.#silk);
    this.object.name = 'SpiderWeb';
    this.object.visible = false;
    this.#spider.add(...spiderParts(this.#skin, this.#dark));
    this.object.add(this.#threads, this.#spider);
  }

  sync(web: WebInfo | null): void {
    this.object.visible = web !== null;
    if (!web) {
      this.#shown = 0;
      return;
    }
    if (web.id !== this.#shown) this.#spin(web);
    if (web.torn === this.#torn) return;
    this.#torn = web.torn;
    const threads = Math.ceil((FRAME_THREADS + GUM_THREADS) * (1 - 0.85 * web.torn));
    this.#threads.geometry.setDrawRange(0, threads * 2);
  }

  /** The spider is `share` of the way from its place to (x, z) from the web's middle (MV-06). */
  sendSpider(x: number, z: number, share: number): void {
    this.#spider.position.x = x * share;
    this.#spider.position.z = z * share;
    this.#spider.rotation.y = share > 0 ? Math.atan2(-z, x) : 0;
  }

  #spin(web: WebInfo): void {
    this.#shown = web.id;
    this.#torn = -1;
    const base = this.#heightAt(web.x, web.z);
    this.object.position.set(web.x, base, web.z);
    this.#spider.position.y = HANG_MM - 1.5;
    this.#threads.geometry.dispose();
    const ground: Ground = (x, z) => this.#heightAt(web.x + x, web.z + z) - base;
    this.#threads.geometry = new BufferGeometry().setAttribute(
      'position',
      new BufferAttribute(webThreads(web, ground), 3),
    );
  }

  dispose(): void {
    this.#threads.geometry.dispose();
    for (const child of this.#spider.children) (child as Mesh).geometry.dispose();
    this.#silk.dispose();
    this.#dark.dispose();
    this.#skin.dispose();
  }
}

/** The threads' ends (x, y, z twice each), mixed so a torn web thins out evenly. */
export function webThreads(web: Pick<WebInfo, 'id' | 'radiusMm'>, ground: Ground): Float32Array {
  const count = FRAME_THREADS + GUM_THREADS;
  const out = new Float32Array(count * FLOATS_PER_THREAD);
  const roll = (k: number, salt: number) => copyHash(web.id * 512 + k, salt);
  for (let k = 0; k < count; k++) {
    const angle = roll(k, 1) * 2 * Math.PI;
    const near = Math.sqrt(roll(k, 2)) * web.radiusMm * 0.8;
    const x = Math.cos(angle) * near;
    const z = Math.sin(angle) * near;
    const y = HANG_MM * (0.75 + 0.5 * roll(k, 3)) * (1 - (0.45 * near) / web.radiusMm);
    // Every third is a sticky one down to the ground, a little outwards; the rest cross the tangle.
    const gum = k % 3 === 0;
    const turn = angle + (gum ? 0.3 * (roll(k, 4) - 0.5) : 1.4 + 2.2 * roll(k, 4));
    const far = gum ? Math.min(web.radiusMm, near + 5) : web.radiusMm * (0.4 + 0.5 * roll(k, 5));
    const ex = Math.cos(turn) * far;
    const ez = Math.sin(turn) * far;
    const ey = gum ? ground(ex, ez) : HANG_MM * (0.5 + 0.7 * roll(k, 6));
    out.set([x, Math.max(y, ground(x, z) + 1), z, ex, ey, ez], k * FLOATS_PER_THREAD);
  }
  return out;
}

/** A round abdomen, a small front body and eight thin legs, hanging back down. */
function spiderParts(skin: MeshStandardNodeMaterial, dark: LineBasicNodeMaterial) {
  const abdomen = new Mesh(new SphereGeometry(1.7, 10, 8), skin);
  const front = new Mesh(new SphereGeometry(0.8, 8, 6).translate(2, -0.2, 0), skin);
  abdomen.castShadow = true;
  const legs = new Float32Array(LEG_COUNT * 2 * FLOATS_PER_THREAD);
  for (let k = 0; k < LEG_COUNT; k++) {
    const side = k % 2 === 0 ? 1 : -1;
    const ahead = 1.4 * (Math.floor(k / 2) - 1.5);
    const knee = [2 + ahead, 1.6, side * 2.2];
    const foot = [2 + ahead * 2.4, 0.6, side * 4];
    legs.set([2, 0, 0, ...knee, ...knee, ...foot], k * 2 * FLOATS_PER_THREAD);
  }
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(legs, 3));
  return [abdomen, front, new LineSegments(geometry, dark)];
}
