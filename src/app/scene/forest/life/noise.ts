/** An even number from 0 up to 1 for the pair (a, b), always the same. */
export function noise(a: number, b: number): number {
  const v = Math.sin((a % 65_521) * 12.9898 + b * 78.233) * 43_758.5453;
  return v - Math.floor(v);
}
