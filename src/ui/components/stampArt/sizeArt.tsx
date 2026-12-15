import { Ant, Grass, Ground, INK, Mound } from './artParts';

/** 25 workers: one forager out on the warm soil. */
export function Workers25Art() {
  return (
    <>
      <Ground fill={INK.sky} />
      <path d="M0 30 L48 26 L48 56 L0 56 Z" fill={INK.soil} />
      <Grass x={8} base={31} height={10} />
      <Grass x={40} base={27} height={12} />
      <Ant x={25} y={42} turn={-15} size={1.6} />
    </>
  );
}

/** 50 workers: two ants share food mouth to mouth. */
export function Workers50Art() {
  return (
    <>
      <Ground fill={INK.soil} />
      <ellipse cx={24} cy={34} rx={22} ry={16} fill={INK.chamberLight} />
      <Ant x={14} y={34} turn={0} size={1.3} />
      <Ant x={34} y={34} turn={180} size={1.3} />
      <circle cx={24} cy={34} r={1.3} fill={INK.honey} />
    </>
  );
}

/** 100 workers: a trail of them over the ground, one after another. */
export function Workers100Art() {
  return (
    <>
      <Ground fill={INK.sky} />
      <path d="M0 22 L48 20 L48 56 L0 56 Z" fill={INK.soil} />
      <path
        d="M2 52 Q16 44 22 36 T46 26"
        stroke={INK.soilDeep}
        strokeWidth={4}
        fill="none"
        opacity={0.5}
      />
      <Ant x={7} y={49} turn={-30} size={0.8} />
      <Ant x={16} y={44} turn={-40} size={0.8} />
      <Ant x={23} y={36} turn={-50} size={0.8} />
      <Ant x={31} y={31} turn={-20} size={0.8} />
      <Ant x={41} y={27} turn={-15} size={0.8} />
    </>
  );
}

/** 200 workers: the nest's mound, busy with ants coming and going. */
export function Workers200Art() {
  return (
    <>
      <Ground fill={INK.sky} />
      <Mound y={40} />
      <Grass x={4} base={40} height={14} />
      <Grass x={44} base={40} height={12} />
      <Ant x={12} y={44} turn={-20} size={0.75} />
      <Ant x={20} y={38} turn={-60} size={0.75} />
      <Ant x={31} y={38} turn={40} size={0.75} />
      <Ant x={37} y={46} turn={170} size={0.75} />
      <Ant x={24} y={50} turn={90} size={0.75} />
      <Ant x={8} y={52} turn={10} size={0.75} />
      <Ant x={42} y={53} turn={200} size={0.75} />
    </>
  );
}
