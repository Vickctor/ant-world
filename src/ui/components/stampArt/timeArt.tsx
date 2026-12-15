import { Grass, Ground, INK, Mound } from './artParts';

/** A day: the sun over the garden and the mound. */
export function DayArt() {
  return (
    <>
      <Ground fill={INK.sky} />
      <circle cx={34} cy={16} r={7} fill={INK.sun} />
      <path
        d="M34 4 v3 M34 25 v3 M22 16 h3 M43 16 h3 M26 8 l2 2 M40 22 l2 2 M26 24 l2 -2 M40 10 l2 -2"
        stroke={INK.sun}
        strokeWidth={1.2}
        strokeLinecap="round"
      />
      <Mound y={46} />
      <Grass x={8} base={48} height={12} />
    </>
  );
}

/** A week: seven days ticked off, the sun going round them. */
export function WeekArt() {
  const ticks = [8, 13, 18, 23, 28, 33, 38];
  return (
    <>
      <Ground fill={INK.sky} />
      <path
        d="M6 30 Q24 2 42 30"
        stroke={INK.sun}
        strokeWidth={1}
        fill="none"
        strokeDasharray="2 2"
      />
      <circle cx={33} cy={14} r={4} fill={INK.sun} />
      <Mound y={50} />
      {ticks.map((x) => (
        <path
          key={x}
          d={`M${x + 1} 36 v8`}
          stroke={INK.ant}
          strokeWidth={1.4}
          strokeLinecap="round"
        />
      ))}
    </>
  );
}

/** A month: the moon in its four phases over the night garden. */
export function MonthArt() {
  return (
    <>
      <Ground fill={INK.night} />
      <circle cx={10} cy={14} r={4} fill="none" stroke={INK.moon} strokeWidth={0.8} />
      <path d="M24 10 a4 4 0 0 1 0 8 a2 4 0 0 0 0 -8 Z" fill={INK.moon} />
      <path d="M38 10 a4 4 0 0 1 0 8 Z" fill={INK.moon} />
      <circle cx={24} cy={28} r={5} fill={INK.moon} />
      <circle cx={8} cy={30} r={0.6} fill={INK.moon} />
      <circle cx={41} cy={27} r={0.6} fill={INK.moon} />
      <Mound y={50} />
      <Grass x={6} base={50} height={10} />
    </>
  );
}

/** A year: the garden under snow, the colony wintering below the mound. */
export function YearArt() {
  return (
    <>
      <Ground fill={INK.winterSky} />
      <path d="M8 46 L12 30 M12 36 l-4 -4 M12 33 l4 -5" stroke={INK.soilDeep} strokeWidth={1} />
      <Mound y={48} />
      <path d="M2 48 Q24 33 46 48 Q24 39 2 48 Z" fill={INK.snow} />
      <ellipse cx={24} cy={52} rx={5} ry={2} fill={INK.chamber} />
      <ellipse cx={22.5} cy={52} rx={1.2} ry={0.7} fill={INK.egg} />
      <ellipse cx={25.5} cy={52.2} rx={1.2} ry={0.7} fill={INK.egg} />
      {[
        [8, 8],
        [20, 5],
        [33, 10],
        [42, 4],
        [27, 18],
        [14, 20],
        [39, 24],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={0.9} fill={INK.snow} />
      ))}
    </>
  );
}
