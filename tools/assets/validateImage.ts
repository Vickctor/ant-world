import { readFileSync } from 'node:fs';
import { CONTRACT } from './contract.ts';
import { pngSize, webpSize } from './imageSize.ts';

/** A texture's file is the image its extension says, and the palette has the contract's size. */
export function validateImage(file: string, itemId: string): string[] {
  const bytes = readFileSync(file);
  const size = file.endsWith('.webp') ? webpSize(bytes) : pngSize(bytes);
  if (!size) {
    return [`${itemId}: nem ${file.endsWith('.webp') ? 'WebP' : 'PNG'} fájl`];
  }
  const [width, height] = size;
  const expected = CONTRACT.paletteSizePx;
  if (itemId === 'palette' && (width !== expected || height !== expected)) {
    return [`${itemId}: ${width} × ${height} px, ${expected} × ${expected} várható`];
  }
  return [];
}
