import { Ground, INK, Mound } from './artParts';

/** Where the winged queens of the stamp are, how big and how turned. */
const FLYERS = [
  [14, 36, 0.55, -40],
  [22, 22, 0.8, -32],
  [33, 11, 1, -26],
] as const;

interface WingedAntProps {
  readonly x: number;
  readonly y: number;
  readonly size?: number;
  /** Degrees; 0 faces right. */
  readonly turn?: number;
  /** Flying, or with its wings along its back. */
  readonly flying?: boolean;
}

/** A winged queen or male (M6). */
export function WingedAnt({ x, y, size = 1, turn = 0, flying = true }: WingedAntProps) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <ellipse cx={-5} cy={0} rx={4.2} ry={2.2} fill={INK.ant} />
      <ellipse cx={0.6} cy={0} rx={2.6} ry={1.8} fill={INK.ant} />
      <circle cx={4.2} cy={0} r={1.5} fill={INK.ant} />
      {(flying ? [26, 54] : [6, 14]).map((turned) => (
        <ellipse
          key={turned}
          cx={-6}
          cy={0}
          rx={7.5}
          ry={2}
          transform={`rotate(${turned})`}
          fill={INK.paper}
          stroke={INK.soil}
          strokeWidth={0.5}
        />
      ))}
    </g>
  );
}

/** The nuptial flight: winged queens rising from the mound into the summer sky. */
export function FirstFlightArt() {
  return (
    <>
      <Ground fill={INK.sky} />
      <circle cx={10} cy={11} r={5} fill={INK.sun} />
      <Mound y={50} />
      {FLYERS.map(([x, y, size, turn]) => (
        <WingedAnt key={x} x={x} y={y} size={size} turn={turn} />
      ))}
    </>
  );
}
