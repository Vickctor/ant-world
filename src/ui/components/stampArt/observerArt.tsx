import { Ant, Grass, Ground, INK } from './artParts';

/** A hand lens: its rim, glass and handle. */
function Lens({ x, y, r }: { readonly x: number; readonly y: number; readonly r: number }) {
  return (
    <>
      <line
        x1={x + r * 0.7}
        y1={y + r * 0.7}
        x2={x + r * 1.6}
        y2={y + r * 1.6}
        stroke={INK.soilDeep}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <circle cx={x} cy={y} r={r} fill={INK.sky} opacity={0.45} />
      <circle cx={x} cy={y} r={r} fill="none" stroke={INK.chamber} strokeWidth={2} />
    </>
  );
}

/** The first observation: an ant under the lens. */
export function Observed1Art() {
  return (
    <>
      <Ground fill={INK.leafLight} />
      <Grass x={6} base={56} height={14} />
      <Grass x={42} base={56} height={12} />
      <Ant x={20} y={26} turn={-25} size={1.4} />
      <Lens x={20} y={25} r={12} />
    </>
  );
}

/** Five observations: the journal open, a drawn ant and lines of notes. */
export function Observed5Art() {
  return (
    <>
      <Ground fill={INK.soil} />
      <rect x={5} y={10} width={38} height={38} rx={2} fill={INK.paper} />
      <line x1={24} y1={10} x2={24} y2={48} stroke={INK.chamberLight} strokeWidth={1} />
      <Ant x={14} y={24} turn={-10} size={0.9} />
      {[18, 24, 30, 36, 42].map((y) => (
        <line key={y} x1={28} y1={y} x2={40} y2={y} stroke={INK.chamberLight} strokeWidth={1.2} />
      ))}
      <line x1={9} y1={38} x2={20} y2={38} stroke={INK.chamberLight} strokeWidth={1.2} />
    </>
  );
}

/** Fifteen observations: the lens over the nest's chambers, with young and their nurses. */
export function Observed15Art() {
  return (
    <>
      <Ground fill={INK.soil} />
      <ellipse cx={14} cy={42} rx={10} ry={6} fill={INK.chamber} />
      <ellipse cx={36} cy={46} rx={9} ry={5} fill={INK.chamber} />
      <circle cx={11} cy={43} r={1.6} fill={INK.egg} />
      <circle cx={15} cy={44} r={1.6} fill={INK.egg} />
      <ellipse cx={36} cy={47} rx={3} ry={1.6} fill={INK.cocoon} />
      <Ant
        x={26}
        y={20}
        turn={20}
        size={1.2}
        holding={<ellipse cx={0} cy={0} rx={2.4} ry={1.3} fill={INK.cocoon} />}
      />
      <Lens x={24} y={20} r={13} />
    </>
  );
}
