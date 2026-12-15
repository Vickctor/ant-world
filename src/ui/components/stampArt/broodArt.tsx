import { Ant, Ground, INK } from './artParts';

/** A chamber's soft round wall in the dark soil. */
function Chamber() {
  return (
    <>
      <Ground fill={INK.soilDeep} />
      <ellipse cx={24} cy={30} rx={21} ry={17} fill={INK.chamber} />
      <path d="M5 40 Q24 50 43 40" stroke={INK.soil} strokeWidth={1.2} fill="none" opacity={0.6} />
    </>
  );
}

/** The first egg: one small pearl on the chamber's floor, the queen's antenna above it. */
export function FirstEggArt() {
  return (
    <>
      <Chamber />
      <ellipse cx={24} cy={34} rx={4.2} ry={5.6} fill={INK.egg} transform="rotate(-20 24 34)" />
      <ellipse
        cx={22.6}
        cy={31.8}
        rx={1.1}
        ry={1.8}
        fill="#fffdf4"
        transform="rotate(-20 22.6 31.8)"
      />
      <path
        d="M40 10 L33 17 L29 23"
        stroke={INK.callow}
        strokeWidth={1}
        strokeLinecap="round"
        fill="none"
        opacity={0.8}
      />
    </>
  );
}

/** The first pupa: a cocoon, Lasius spins one, with its dark spot at the end. */
export function FirstPupaArt() {
  return (
    <>
      <Chamber />
      <ellipse cx={24} cy={30} rx={6.5} ry={13} fill={INK.cocoon} transform="rotate(25 24 30)" />
      <path
        d="M19 22 Q24 30 21 39 M25 19 Q29 28 27 40"
        stroke="#c2a472"
        strokeWidth={0.6}
        fill="none"
        transform="rotate(25 24 30)"
      />
      <circle cx={18.6} cy={41} r={1.6} fill={INK.soilDeep} />
      <ellipse cx={36} cy={44} rx={3} ry={4} fill={INK.egg} opacity={0.8} />
    </>
  );
}

/** The first worker: a pale, newly hatched ant beside its opened cocoon. */
export function FirstWorkerArt() {
  return (
    <>
      <Chamber />
      <path d="M8 40 Q11 31 17 33 Q15 41 8 40 Z" fill={INK.cocoon} />
      <path d="M10 42 Q16 46 20 38" stroke="#c2a472" strokeWidth={0.6} fill="none" />
      <Ant x={29} y={28} turn={-30} size={1.5} fill={INK.callow} />
    </>
  );
}
