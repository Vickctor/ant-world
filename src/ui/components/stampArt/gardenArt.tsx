import { Ant, Grass, Ground, INK, Mound } from './artParts';

/** A green stem across the picture, with a leaf. */
function Stem() {
  return (
    <>
      <path d="M10 56 Q18 30 34 4" stroke={INK.leaf} strokeWidth={3} fill="none" />
      <path d="M22 26 Q36 20 42 28 Q32 34 22 26 Z" fill={INK.leafLight} />
    </>
  );
}

/** An aphid from the side: round body, small head, two short tubes on its back. */
function Aphid({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-1.5 1.8 l-1 1.6 M0 2 l0 1.8 M1.5 1.8 l1 1.6" stroke={INK.ant} strokeWidth={0.4} />
      <ellipse cx={0} cy={0} rx={3} ry={2.2} fill={INK.aphid} stroke={INK.leaf} strokeWidth={0.4} />
      <circle cx={3} cy={-0.4} r={1.1} fill={INK.aphid} stroke={INK.leaf} strokeWidth={0.4} />
      <path d="M-1 -1.8 L-2 -3.4 M0.6 -2 L0 -3.6" stroke={INK.ant} strokeWidth={0.6} />
    </g>
  );
}

/** An aphid colony on a stem. */
export function AphidsArt() {
  return (
    <>
      <Ground fill={INK.sky} />
      <Stem />
      <Aphid x={16} y={42} />
      <Aphid x={19} y={35} size={1.2} />
      <Aphid x={23} y={28} />
      <Aphid x={27} y={21} size={0.8} />
      <Aphid x={30} y={14} />
    </>
  );
}

/** Honeydew: an ant strokes an aphid, a golden drop between them. */
export function HoneydewArt() {
  return (
    <>
      <Ground fill={INK.sky} />
      <Stem />
      <Aphid x={20} y={33} size={1.6} />
      <circle cx={13} cy={37} r={2.2} fill={INK.honey} />
      <Ant x={8} y={44} turn={-50} size={1.2} />
    </>
  );
}

/** Insect prey: an ant drags a small beetle home. */
export function InsectArt() {
  const beetle = (
    <g>
      <ellipse cx={3} cy={0} rx={3.4} ry={2.6} fill={INK.beetle} />
      <path d="M3 -2.6 L3 2.6" stroke={INK.paper} strokeWidth={0.4} opacity={0.5} />
    </g>
  );
  return (
    <>
      <Ground fill={INK.soil} />
      <Grass x={6} base={56} height={18} />
      <Grass x={42} base={56} height={22} />
      <Ant x={18} y={30} turn={-10} size={1.6} holding={beetle} />
    </>
  );
}

/** Seeds: an ant carries a seed by its pale, oily elaiosome. */
export function SeedsArt() {
  const seed = (
    <g>
      <ellipse cx={1.2} cy={0} rx={1.4} ry={1.3} fill={INK.elaiosome} />
      <ellipse cx={4.4} cy={0} rx={2.6} ry={1.8} fill={INK.seed} />
    </g>
  );
  return (
    <>
      <Ground fill={INK.grass} />
      <path d="M0 40 Q24 34 48 40 L48 56 L0 56 Z" fill={INK.soil} />
      <Ant x={20} y={30} turn={10} size={1.6} holding={seed} />
      <ellipse cx={38} cy={48} rx={2.6} ry={1.8} fill={INK.seed} />
      <ellipse cx={10} cy={50} rx={2.2} ry={1.5} fill={INK.seed} />
    </>
  );
}

/** A biscuit's crumbs on the ground, an ant at the biggest. */
export function BiscuitArt() {
  return (
    <>
      <Ground fill={INK.soil} />
      <path d="M22 16 L38 14 L42 30 L26 34 Z" fill={INK.biscuit} />
      <circle cx={30} cy={22} r={0.9} fill={INK.soilDeep} />
      <circle cx={35} cy={26} r={0.9} fill={INK.soilDeep} />
      <rect x={10} y={40} width={4} height={3} fill={INK.biscuit} transform="rotate(20 12 41)" />
      <rect x={36} y={44} width={3} height={2.5} fill={INK.biscuit} />
      <Ant x={14} y={28} turn={-20} size={1.3} />
    </>
  );
}

/** An apple's slice, its flesh half eaten, an ant on the rind. */
export function AppleArt() {
  return (
    <>
      <Ground fill={INK.grass} />
      <path d="M8 40 Q24 6 42 36 Z" fill={INK.apple} />
      <path d="M12 38 Q24 12 38 35 Z" fill={INK.appleFlesh} />
      <ellipse cx={25} cy={28} rx={1} ry={2} fill={INK.soilDeep} />
      <Ant x={30} y={46} turn={-150} size={1.2} />
    </>
  );
}

/** A rain weathered: drops over the mound, the entrance shut tight. */
export function RainArt() {
  return (
    <>
      <Ground fill={INK.skyDeep} />
      <path
        d="M8 4 l-2 6 M18 2 l-2 6 M28 6 l-2 6 M38 2 l-2 6 M12 16 l-2 6 M24 18 l-2 6 M36 14 l-2 6"
        stroke={INK.rain}
        strokeWidth={1.3}
        strokeLinecap="round"
      />
      <Mound y={44} />
      <Grass x={6} base={46} height={10} />
      <Grass x={42} base={46} height={9} />
    </>
  );
}
