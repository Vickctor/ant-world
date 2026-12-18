import type { ReactNode } from 'react';

/** The drawing's box: a portrait stamp's picture, in its own units. */
export const ART_W = 48;
export const ART_H = 56;

/** The stamps' printing inks: few and muted, as on old postage stamps. */
export const INK = {
  soil: '#7a5a3c',
  soilDeep: '#5b4129',
  chamber: '#3c2b1c',
  chamberLight: '#b08d63',
  ant: '#2a1f17',
  callow: '#b88d62',
  egg: '#f3ead2',
  cocoon: '#d7bc8a',
  leaf: '#5f7f43',
  leafLight: '#9bb86a',
  aphid: '#cfe06a',
  sky: '#b9d3dc',
  skyDeep: '#7fa6b8',
  sun: '#e6b13c',
  honey: '#d9a23a',
  apple: '#c8553d',
  appleFlesh: '#f1e1b0',
  biscuit: '#c99652',
  // The forest's fruit (M5-02f).
  nut: '#8c5a2c',
  nutCup: '#b0915e',
  wildApple: '#b9c46a',
  berry: '#c8324f',
  berryDark: '#3b3f6b',
  seed: '#8a6a3a',
  elaiosome: '#efe2b8',
  beetle: '#4b5d3a',
  rain: '#4f7f9c',
  moon: '#efe6c8',
  night: '#2e3f5c',
  grass: '#7d9a4f',
  paper: '#f6efdc',
  snow: '#f4f6f4',
  winterSky: '#c9d2d8',
} as const;

/** A full-bleed background in one ink. */
export function Ground({ fill }: { readonly fill: string }) {
  return <rect x={0} y={0} width={ART_W} height={ART_H} fill={fill} />;
}

export interface AntProps {
  readonly x: number;
  readonly y: number;
  /** Degrees; 0 faces right. */
  readonly turn?: number;
  readonly size?: number;
  readonly fill?: string;
  /** What the ant holds in its mandibles, drawn in front of its head (unscaled units). */
  readonly holding?: ReactNode;
}

/**
 * A worker from above, about 14 units long at size 1, facing right: gaster, petiole node,
 * thorax and head, six legs and two elbowed antennae, as a Lasius worker reads at a glance.
 */
export function Ant({ x, y, turn = 0, size = 1, fill = INK.ant, holding }: AntProps) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <g stroke={fill} strokeWidth={0.7} strokeLinecap="round" fill="none">
        <path d="M-1 -1 L-3 -4.5 L-5 -5.5 M-1 1 L-3 4.5 L-5 5.5" />
        <path d="M0.5 -1 L0.5 -4.5 L-0.5 -6 M0.5 1 L0.5 4.5 L-0.5 6" />
        <path d="M1.8 -1 L3.5 -4 L5 -5 M1.8 1 L3.5 4 L5 5" />
        <path d="M5.6 -0.8 L7.2 -2.6 L9.6 -2.2 M5.6 0.8 L7.2 2.6 L9.6 2.2" />
      </g>
      <ellipse cx={-4.4} cy={0} rx={3.6} ry={2.7} fill={fill} />
      <circle cx={-0.6} cy={0} r={0.8} fill={fill} />
      <ellipse cx={1.4} cy={0} rx={2} ry={1.1} fill={fill} />
      <ellipse cx={5} cy={0} rx={1.7} ry={1.6} fill={fill} />
      {holding && <g transform={`translate(7.4 0) scale(${1 / size})`}>{holding}</g>}
    </g>
  );
}

/** Two grass blades rising from the ground at `x`. */
export function Grass({ x, base, height }: { x: number; base: number; height: number }) {
  return (
    <path
      d={`M${x} ${base} q-1 ${-height / 2} -3 ${-height} M${x + 1} ${base} q1 ${-height / 2} 2 ${-height * 0.8}`}
      stroke={INK.grass}
      strokeWidth={1.2}
      strokeLinecap="round"
      fill="none"
    />
  );
}

/** The nest's mound against the sky, with its entrance. */
export function Mound({ y = 40 }: { readonly y?: number }) {
  return (
    <g>
      <path d={`M0 ${y} Q24 ${y - 14} 48 ${y} L48 ${ART_H} L0 ${ART_H} Z`} fill={INK.soil} />
      <ellipse cx={24} cy={y - 6} rx={3} ry={1.4} fill={INK.chamber} />
    </g>
  );
}
