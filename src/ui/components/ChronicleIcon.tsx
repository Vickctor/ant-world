import type { ChronicleKind } from '@domain/journal/ChronicleEntry';
import type { ReactNode } from 'react';
import { Ant, INK } from './stampArt/artParts';
import { WingedAnt } from './stampArt/flightArt';

/** A star of a stamp, a sun, a drop, snowflakes: small drawings, 48 × 48, in the stamps' inks. */
const DRAWINGS: Readonly<Record<ChronicleKind, () => ReactNode>> = {
  stamp: () => (
    <>
      <rect x={10} y={8} width={28} height={32} rx={2} fill={INK.paper} stroke={INK.soil} />
      <path d="M24 14 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z" fill={INK.sun} />
    </>
  ),
  flight: () => (
    <>
      <circle cx={10} cy={10} r={5} fill={INK.sun} />
      <WingedAnt x={20} y={35} size={1.2} turn={-35} />
      <WingedAnt x={36} y={18} size={1.2} turn={-28} />
    </>
  ),
  alatesGrown: () => (
    <>
      <path d="M8 40 h32" stroke={INK.soil} strokeWidth={3} strokeLinecap="round" />
      <WingedAnt x={25} y={33} size={2} flying={false} />
    </>
  ),
  alatesGone: () => (
    <>
      <path d="M8 40 h32" stroke={INK.soil} strokeWidth={3} strokeLinecap="round" />
      <WingedAnt x={25} y={33} size={2} turn={180} flying={false} />
    </>
  ),
  favourite: () => (
    <>
      <path d="M8 40 h32" stroke={INK.soil} strokeWidth={3} strokeLinecap="round" />
      <Ant x={20} y={30} turn={90} size={1.1} />
      <path
        d="M34 8 l2.5 5.5 6 .6 -4.5 4 1.3 6 -5.3 -3 -5.3 3 1.3 -6 -4.5 -4 6 -.6z"
        fill={INK.sun}
      />
    </>
  ),
  leaderLost: () => (
    <>
      <path d="M8 40 h32" stroke={INK.soil} strokeWidth={3} strokeLinecap="round" />
      <Ant x={22} y={30} turn={90} size={1.2} />
      <path d="M32 24 v-18 l12 5 -12 5" fill={INK.apple} stroke={INK.soil} strokeWidth={2} />
    </>
  ),
  queenWeakened: () => <Queen fill={INK.callow} mark={INK.apple} />,
  queenRecovered: () => <Queen fill={INK.ant} mark={INK.leaf} />,
  queenRaised: () => <Queen fill={INK.ant} mark={INK.leaf} />,
  queenAgeing: () => <Queen fill={INK.ant} mark={INK.chamberLight} />,
  farewell: () => (
    <>
      <path d="M8 40 h32" stroke={INK.soil} strokeWidth={3} strokeLinecap="round" />
      <Ant x={24} y={28} turn={90} size={1.2} />
      <path d="M33 12 q4 6 0 10 q-4 -4 0 -10z" fill={INK.leafLight} />
    </>
  ),
  famineBegan: () => (
    <>
      <path d="M10 22 h28 l-4 16 h-20z" fill="none" stroke={INK.soilDeep} strokeWidth={3} />
      <path d="M16 14 l16 0" stroke={INK.apple} strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  famineEnded: () => (
    <>
      <path d="M10 22 h28 l-4 16 h-20z" fill={INK.honey} stroke={INK.soilDeep} strokeWidth={3} />
      <path d="M17 14 l5 5 9 -10" fill="none" stroke={INK.leaf} strokeWidth={3} />
    </>
  ),
  feast: () => (
    <>
      <circle cx={24} cy={26} r={13} fill={INK.biscuit} />
      <circle cx={19} cy={22} r={1.6} fill={INK.soilDeep} />
      <circle cx={28} cy={29} r={1.6} fill={INK.soilDeep} />
      <Ant x={10} y={38} turn={20} size={0.9} />
    </>
  ),
  bounty: () => (
    <>
      <circle cx={24} cy={24} r={15} fill={INK.wildApple} />
      <path d="M24 10 q1 -5 5 -6" fill="none" stroke={INK.soilDeep} strokeWidth={2.4} />
      <Ant x={9} y={39} turn={30} size={0.8} />
      <Ant x={24} y={42} turn={0} size={0.8} />
      <Ant x={39} y={39} turn={-30} size={0.8} />
    </>
  ),
  huntLoss: () => (
    <>
      <ellipse cx={24} cy={18} rx={12} ry={8} fill={INK.soilDeep} />
      <path d="M24 10 v16" stroke={INK.leafLight} strokeWidth={2} />
      <Ant x={14} y={37} turn={90} size={0.9} fill={INK.callow} />
      <Ant x={34} y={37} turn={90} size={0.9} fill={INK.callow} />
    </>
  ),
  wildFound: () => (
    <>
      <path d="M6 38 H42" stroke={INK.soil} strokeWidth={3} />
      <path d="M13 38 V24 a11 11 0 0 1 22 0 V38z" fill={INK.soil} />
      <path d="M18 38 V26 a6 6 0 0 1 12 0 V38z" fill={INK.soilDeep} />
    </>
  ),
  wildOpened: () => (
    <>
      <path d="M6 38 H42" stroke={INK.soil} strokeWidth={3} />
      <path d="M13 38 V24 a11 11 0 0 1 22 0 V38z" fill={INK.soil} />
      <path d="M18 38 V26 a6 6 0 0 1 12 0 V38z" fill={INK.leaf} />
    </>
  ),
  wildLoss: () => (
    <>
      <path d="M6 38 H42" stroke={INK.soil} strokeWidth={3} />
      <path d="M13 38 V24 a11 11 0 0 1 22 0 V38z" fill={INK.soilDeep} />
      <path d="M18 38 V26 a6 6 0 0 1 12 0 V38z" fill={INK.berry} />
    </>
  ),
  web: () => (
    <>
      <path
        d="M24 6 V42 M6 24 H42 M11 11 L37 37 M37 11 L11 37"
        stroke={INK.soil}
        strokeWidth={1.6}
      />
      <path
        d="M24 14 L31 17 L34 24 L31 31 L24 34 L17 31 L14 24 L17 17z M24 8 L35 13 L40 24 L35 35 L24 40 L13 35 L8 24 L13 13z"
        fill="none"
        stroke={INK.soil}
        strokeWidth={1.4}
      />
      <circle cx={24} cy={24} r={4.5} fill={INK.soilDeep} />
    </>
  ),
  antlion: () => (
    <>
      <ellipse cx={24} cy={16} rx={19} ry={8} fill={INK.biscuit} />
      <path d="M8 17 C14 21 34 21 40 17 L27 37 C25 40 23 40 21 37z" fill={INK.soil} />
      <path
        d="M22 34 C15 31 15 25 20 23 M26 34 C33 31 33 25 28 23"
        fill="none"
        stroke={INK.soilDeep}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <ellipse cx={24} cy={36} rx={4.5} ry={4} fill={INK.soilDeep} />
    </>
  ),
  toad: () => (
    <>
      <path
        d="M7 36 C5 24 13 14 25 14 C37 14 43 22 42 30 C42 36 36 39 24 39 S8 40 7 36z"
        fill={INK.soil}
      />
      <circle cx={33} cy={15} r={5} fill={INK.biscuit} />
      <path d="M30 15 h6" stroke={INK.soilDeep} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M25 27 C32 30 38 29 42 26" fill="none" stroke={INK.soilDeep} strokeWidth={2} />
      <path
        d="M12 38 C8 34 9 28 15 27 M34 38 v-5"
        stroke={INK.soilDeep}
        strokeWidth={2.6}
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  lizard: () => (
    <>
      <path
        d="M5 38 C13 40 18 35 19 28 C20 20 27 13 37 9 C42 8 44 12 41 15 C34 19 29 23 27 30 C24 40 12 45 5 38z"
        fill={INK.leaf}
      />
      <path
        d="M22 24 L14 20 M30 28 L37 31 M29 17 L24 10 M34 19 L41 23"
        stroke={INK.soil}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <circle cx={38} cy={12} r={1.4} fill={INK.soilDeep} />
    </>
  ),
  ladybirdDriven: () => (
    <>
      <path d="M12 30 C12 18 36 18 36 30z" fill={INK.berry} />
      <path d="M24 21 V30" stroke={INK.soilDeep} strokeWidth={1.6} />
      <path d="M36 30 C36 24 42 24 42 30z" fill={INK.soilDeep} />
      <circle cx={18} cy={26} r={2} fill={INK.soilDeep} />
      <circle cx={30} cy={26} r={2} fill={INK.soilDeep} />
      <path
        d="M10 14 C16 8 24 8 28 12 M8 37 H40"
        fill="none"
        stroke={INK.leafLight}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
    </>
  ),
  bird: () => (
    <>
      <path d="M32 28 L44 38 L40 41 L27 34z" fill={INK.soil} />
      <path d="M10 20 C10 9 26 6 32 17 C37 27 32 38 23 38 C15 38 10 30 10 20z" fill={INK.soil} />
      <path d="M10 20 C10 14 15 10 20 12 C25 15 24 30 18 34 C12 31 10 26 10 20z" fill={INK.berry} />
      <path d="M10 17 L3 20 L10 22z" fill={INK.soilDeep} />
      <circle cx={16} cy={17} r={2} fill={INK.soilDeep} />
    </>
  ),
  spider: () => (
    <>
      <path
        d="M20 22 L8 14 M19 25 L5 24 M19 28 L6 34 M21 30 L12 41 M28 22 L40 14 M29 25 L43 24 M29 28 L42 34 M27 30 L36 41"
        stroke={INK.soilDeep}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <ellipse cx={24} cy={20} rx={5} ry={5.5} fill={INK.soil} />
      <ellipse cx={24} cy={31} rx={7} ry={8.5} fill={INK.soilDeep} />
      <path d="M24 25 v10" stroke={INK.biscuit} strokeWidth={2} strokeLinecap="round" />
    </>
  ),
  hunt: () => (
    <>
      <ellipse cx={24} cy={25} rx={12} ry={8} fill={INK.soilDeep} />
      <path d="M24 17 v16" stroke={INK.leafLight} strokeWidth={2} />
      <Ant x={10} y={36} turn={40} size={0.9} />
      <Ant x={38} y={36} turn={-40} size={0.9} />
    </>
  ),
  peak: () => (
    <>
      <Ant x={14} y={30} size={0.9} />
      <Ant x={24} y={24} size={0.9} />
      <Ant x={34} y={30} size={0.9} />
      <path d="M12 12 h24" stroke={INK.sun} strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  cloudburst: () => (
    <>
      <ellipse cx={24} cy={12} rx={18} ry={8} fill={INK.skyDeep} />
      {[9, 17, 25, 33].map((x) => (
        <path
          key={x}
          d={`M${x + 3} 20 l-4 12`}
          stroke={INK.rain}
          strokeWidth={3}
          strokeLinecap="round"
        />
      ))}
      <path d="M6 41 q6 -5 12 0 t12 0 t12 0" stroke={INK.rain} strokeWidth={3} fill="none" />
    </>
  ),
  rain: () => (
    <>
      <ellipse cx={24} cy={16} rx={14} ry={7} fill={INK.skyDeep} />
      {[14, 22, 30].map((x) => (
        <path key={x} d={`M${x} 28 q-2 5 0 7 q2 -2 0 -7z`} fill={INK.rain} />
      ))}
    </>
  ),
  winterBegan: () => (
    <>
      <ellipse cx={24} cy={32} rx={17} ry={9} fill={INK.chamber} />
      <Ant x={19} y={33} turn={80} size={0.8} />
      <Ant x={24} y={31} turn={100} size={0.8} />
      <Ant x={29} y={33} turn={70} size={0.8} />
      <g stroke={INK.skyDeep} strokeWidth={2} strokeLinecap="round">
        <line x1={24} y1={4} x2={24} y2={18} />
        <line x1={17} y1={11} x2={31} y2={11} />
        <line x1={19} y1={6} x2={29} y2={16} />
        <line x1={29} y1={6} x2={19} y2={16} />
      </g>
    </>
  ),
  winterEnded: () => (
    <>
      <ellipse cx={24} cy={34} rx={18} ry={8} fill={INK.chamber} />
      <Ant x={12} y={35} turn={60} size={0.8} />
      <Ant x={36} y={34} turn={120} size={0.8} />
      <path d="M24 22 v-12" stroke={INK.leaf} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M24 14 q-7 -2 -8 -8 q7 1 8 8z" fill={INK.leafLight} />
      <path d="M24 12 q6 -3 7 -9 q-6 2 -7 9z" fill={INK.leaf} />
    </>
  ),
  snow: () => (
    <>
      <ellipse cx={24} cy={16} rx={14} ry={7} fill={INK.skyDeep} />
      {[14, 24, 34].map((x, k) => (
        <g key={x} stroke={INK.paper} strokeWidth={1.6} strokeLinecap="round">
          <line x1={x} y1={28 + 3 * k} x2={x} y2={36 + 3 * k} />
          <line x1={x - 4} y1={32 + 3 * k} x2={x + 4} y2={32 + 3 * k} />
        </g>
      ))}
    </>
  ),
  drought: () => (
    <>
      <circle cx={24} cy={18} r={8} fill={INK.sun} />
      <path d="M8 38 l8 -4 6 5 8 -6 10 5" fill="none" stroke={INK.soil} strokeWidth={2} />
    </>
  ),
  heat: () => (
    <>
      <circle cx={24} cy={22} r={9} fill={INK.sun} />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <line
          key={a}
          x1={24 + 12 * Math.cos((a * Math.PI) / 180)}
          y1={22 + 12 * Math.sin((a * Math.PI) / 180)}
          x2={24 + 17 * Math.cos((a * Math.PI) / 180)}
          y2={22 + 17 * Math.sin((a * Math.PI) / 180)}
          stroke={INK.apple}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      ))}
    </>
  ),
  aphidsEaten: () => (
    <BareTwig>
      <ellipse cx={16} cy={32} rx={8} ry={4.5} fill={INK.soilDeep} />
      <circle cx={13} cy={31} r={1.6} fill={INK.sun} />
      <circle cx={18} cy={33} r={1.6} fill={INK.sun} />
    </BareTwig>
  ),
  aphidsGone: () => (
    <BareTwig>
      {[28, 33, 38].map((y) => (
        <ellipse key={y} cx={20} cy={y} rx={2.4} ry={1.5} fill={INK.soilDeep} />
      ))}
      <path d="M8 10 v10 M3 15 h10" stroke={INK.skyDeep} strokeWidth={2} strokeLinecap="round" />
    </BareTwig>
  ),
  aphids: () => (
    <>
      <path d="M24 42 v-28" stroke={INK.leaf} strokeWidth={3} />
      <path d="M24 22 q10 -8 14 -2 q-6 6 -14 2z" fill={INK.leafLight} />
      <ellipse cx={20} cy={30} rx={3} ry={2} fill={INK.aphid} />
      <ellipse cx={28} cy={34} rx={3} ry={2} fill={INK.aphid} />
    </>
  ),
};

/** A twig with no aphids left, and a mark of what took them. */
function BareTwig({ children }: { readonly children: ReactNode }) {
  return (
    <>
      <path d="M24 42 v-28" stroke={INK.leaf} strokeWidth={3} />
      <path d="M24 22 q10 -8 14 -2 q-6 6 -14 2z" fill={INK.leafLight} />
      {children}
    </>
  );
}

/** The queen: a long body in her chamber, with a mark of how she is. */
function Queen({ fill, mark }: { readonly fill: string; readonly mark: string }) {
  return (
    <>
      <ellipse cx={24} cy={28} rx={18} ry={13} fill={INK.chamberLight} />
      <Ant x={24} y={28} size={1.8} fill={fill} />
      <circle cx={38} cy={12} r={5} fill={mark} />
    </>
  );
}

/** The chronicle line's icon (M2-07c): so a child who cannot read yet sees what happened. */
export function ChronicleIcon({ kind }: { readonly kind: ChronicleKind }) {
  return (
    <svg viewBox="0 0 48 48" width={36} height={36} aria-hidden="true" focusable="false">
      {DRAWINGS[kind]()}
    </svg>
  );
}
