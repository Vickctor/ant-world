export interface EdgePoint {
  readonly x: number;
  readonly y: number;
  /** The way it points, clockwise from straight up (degrees). */
  readonly turnDeg: number;
}

/**
 * Where the mark of something out of sight stands on the edge of a `width` × `height` frame (px),
 * in its direction from the middle: `right` and `down`, 1 at the view's edge.
 */
export function edgePoint(right: number, down: number, width: number, height: number): EdgePoint {
  const [halfW, halfH] = [width / 2, height / 2];
  const [dx, dy] = [right * halfW, down * halfH];
  const over = Math.max(Math.abs(right), Math.abs(down), 1e-6);
  return {
    x: halfW + dx / over,
    y: halfH + dy / over,
    turnDeg: (Math.atan2(dx, -dy) * 180) / Math.PI,
  };
}
