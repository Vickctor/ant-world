import type { Page } from '@playwright/test';

/** Luminance 0 (black) … 1 (white), in linear light: of what the ants walk on, and of the ants. */
export interface Readability {
  readonly wall: number;
  readonly ant: number;
  readonly walls: number;
  readonly ants: number;
}

/**
 * Measures the drawn picture (MR-01, docs/ASSETS.md "Olvashatóság"). It moves the pointer over
 * the still scene to learn what is where: under `behind` (a chamber in the nest, nothing in the
 * garden) it reads the ground, beside an ant the darkest pixel. Both are medians.
 */
export async function readability(page: Page, behind: 'chamber' | ''): Promise<Readability> {
  const places = await page.getByTestId('game-canvas').evaluate((element, wanted) => {
    const canvas = element as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const found = { wall: [] as [number, number][], ant: [] as [number, number][] };
    for (let y = rect.top + 70; y < rect.bottom - 260; y += 6) {
      for (let x = rect.left + 20; x < rect.right - 20; x += 6) {
        if (document.elementFromPoint(x, y) !== canvas) continue;
        const at = { clientX: x, clientY: y, bubbles: true, buttons: 0 };
        canvas.dispatchEvent(new PointerEvent('pointermove', at));
        if (canvas.dataset.over === 'ant') found.ant.push([x, y]);
        else if (canvas.dataset.over === wanted) found.wall.push([x, y]);
      }
    }
    return found;
  }, behind);
  const picture = (await page.screenshot({ scale: 'css' })).toString('base64');
  return page.evaluate(
    async ([url, { wall, ant }]) => {
      const bitmap = await createImageBitmap(await (await fetch(url)).blob());
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
      if (!context) throw new Error('no 2d context');
      context.drawImage(bitmap, 0, 0);
      const { data, width } = context.getImageData(0, 0, bitmap.width, bitmap.height);
      const linear = (byte: number) => {
        const c = byte / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      const luminance = (x: number, y: number) => {
        const i = (Math.round(y) * width + Math.round(x)) * 4;
        const [r, g, b] = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
        return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
      };
      const darkest = (x: number, y: number) => {
        let least = 1;
        for (let dy = -4; dy <= 4; dy++) {
          for (let dx = -4; dx <= 4; dx++) least = Math.min(least, luminance(x + dx, y + dy));
        }
        return least;
      };
      const median = (values: number[]) =>
        values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? Number.NaN;
      return {
        wall: median(wall.map(([x, y]) => luminance(x, y))),
        ant: median(ant.map(([x, y]) => darkest(x, y))),
        walls: wall.length,
        ants: ant.length,
      };
    },
    [`data:image/png;base64,${picture}`, places] as const,
  );
}
