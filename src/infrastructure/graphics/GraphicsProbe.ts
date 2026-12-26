import type { GraphicsSpeed } from '@application/deviceTier';
import { DEVICE_SPEED } from '@content/balance/deviceSpeed';

/** Names of the drawing programs that stand in for a missing graphics card. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render|software/i;

const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

/** About as much work per pixel as the lit, scanned ground takes; its result is never seen. */
const FRAGMENT = `#version 300 es
precision highp float;
out vec4 color;
void main() {
  vec3 p = vec3(gl_FragCoord.xy * 0.01, 1.0);
  for (int i = 0; i < 48; i++) {
    p = fract(p * 1.37 + sin(p.yzx * 2.1 + float(i))) + 0.1;
  }
  color = vec4(p, 1.0);
}`;

export function isSoftwareRenderer(name: string): boolean {
  return SOFTWARE.test(name);
}

/**
 * Asks and times the machine's graphics (ADR-0150) with WebGL 2 on a canvas of its own, apart
 * from the game's renderer.
 */
export class GraphicsProbe {
  readonly #gl: WebGL2RenderingContext | null;

  constructor(canvas: HTMLCanvasElement = document.createElement('canvas')) {
    canvas.width = DEVICE_SPEED.testSidePx;
    canvas.height = DEVICE_SPEED.testSidePx;
    this.#gl = canvas.getContext('webgl2', {
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
    });
  }

  /** The graphics card's name; null where WebGL 2 is missing. */
  get name(): string | null {
    const gl = this.#gl;
    if (!gl) return null;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
  }

  /** Whether the processor does the drawing; so it is taken where WebGL 2 is missing too. */
  get software(): boolean {
    const { name } = this;
    return name === null || isSoftwareRenderer(name);
  }

  /** Takes up to about `DEVICE_SPEED.limitMs`; the page stands meanwhile. */
  readonly measure = (): GraphicsSpeed => {
    const { software } = this;
    const gl = this.#gl;
    const program = software || !gl ? null : testProgram(gl);
    const testMs = gl && program ? timeOfOne(gl, program) : Number.POSITIVE_INFINITY;
    return { software, testMs };
  };

  dispose(): void {
    this.#gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

/** The best time of one test picture (ms). */
function timeOfOne(gl: WebGL2RenderingContext, program: WebGLProgram): number {
  gl.useProgram(program);
  // Laid over each other: some cards leave out what an opaque picture would cover.
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  const from = performance.now();
  const spent = () => performance.now() - from;
  const pixel = new Uint8Array(4);
  const draw = (times: number): number => {
    const start = performance.now();
    for (let i = 0; i < times; i++) gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Reading a pixel back waits for the card to finish.
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return performance.now() - start;
  };
  // The first picture compiles the program; then the card gets up to speed.
  draw(1);
  let times = 1;
  const { wakeMs, sampleMs, samples, limitMs } = DEVICE_SPEED;
  while (spent() < wakeMs || draw(times) < sampleMs) {
    if (draw(times) < sampleMs) times *= 2;
    if (spent() > limitMs) break;
  }
  let best = Number.POSITIVE_INFINITY;
  for (let k = 0; k < samples && (k === 0 || spent() < limitMs); k++) {
    best = Math.min(best, draw(times) / times);
  }
  gl.deleteProgram(program);
  return best;
}

function testProgram(gl: WebGL2RenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}
