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

/** An acorn in its cup and a cracked hazelnut on the forest floor, an ant at the crack (M5-02f). */
export function NutArt() {
  return (
    <>
      <Ground fill={INK.soil} />
      <ellipse cx={22} cy={24} rx={9} ry={13} fill={INK.nut} transform="rotate(-25 22 24)" />
      <path d="M12 14 Q20 4 30 10 L28 15 Q20 10 14 18 Z" fill={INK.nutCup} />
      <circle cx={34} cy={40} r={7} fill={INK.nut} />
      <path d="M31 36 L36 41 L33 44" stroke={INK.appleFlesh} strokeWidth={1.4} fill="none" />
      <Ant x={14} y={44} turn={-30} size={1.2} />
    </>
  );
}

/** A wild apple fallen in the grass and a few berries by it, an ant at the apple's split. */
export function FruitArt() {
  return (
    <>
      <Ground fill={INK.grass} />
      <circle cx={24} cy={24} r={13} fill={INK.wildApple} />
      <path d="M24 11 Q34 14 36 26 Q28 20 24 11 Z" fill={INK.apple} />
      <path d="M24 11 L26 6" stroke={INK.soilDeep} strokeWidth={1.2} />
      <ellipse cx={16} cy={30} rx={3} ry={1.6} fill={INK.appleFlesh} />
      <circle cx={38} cy={42} r={3} fill={INK.berry} />
      <circle cx={33} cy={45} r={2.6} fill={INK.berryDark} />
      <Ant x={12} y={42} turn={-40} size={1.2} />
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
