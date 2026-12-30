import { Vector3 } from '../gfx/three';
import { addFeather, type BirdMesh, carriedBy } from './BirdMesh';
import { UNTURNED } from './birdBody';
import {
  BIRD,
  BONE,
  type FlightFeather,
  PRIMARIES,
  pointing,
  SECONDARIES,
  TAIL_FEATHERS,
  WING_FEATHERS,
  wingFeathers,
} from './birdBones';
import { type Colour, mixed, PLUMAGE, shade, varied } from './plumage';

/**
 * The coverts over a flight feather's root, in rows: how far before the root each begins (mm),
 * its length as a share of the feather's, and how high it lies (mm). They hide the arm.
 */
const COVERTS = [
  { ahead: 1, share: 0.46, high: 0.5, tone: 0.35 },
  { ahead: 5, share: 0.3, high: 1, tone: 0.7 },
  { ahead: 9, share: 0.24, high: 1.4, tone: 1 },
] as const;
/** The tail's feathers. */
const TAIL = { lengthMm: 54, widthMm: 8.5 } as const;

/** Both wings and the tail: every flight feather in its own bone's space, with its coverts. */
export function addFlightFeathers(mesh: BirdMesh): void {
  const feathers = wingFeathers();
  for (const side of [0, 1] as const) {
    feathers.forEach((feather, k) => {
      addWingFeather(mesh, feather, k, side);
    });
  }
  for (let k = 0; k < TAIL_FEATHERS; k++) {
    const own = 900 + k;
    // The outer vane is the one away from the tail's middle.
    const outer = k < TAIL_FEATHERS / 2 ? 1 : -1;
    addFeather(
      mesh,
      {
        ...IN_PLACE,
        lengthMm: TAIL.lengthMm - 0.5 * Math.abs(k - (TAIL_FEATHERS - 1) / 2),
        vanes: vanes(TAIL.widthMm, outer),
        bend: 1.5,
        droop: 0.3,
        colourAt: (across, along) => vaneColour(across * outer, along, own),
      },
      carriedBy(BONE.tail + k),
    );
  }
}

const IN_PLACE = { at: new Vector3(), turn: UNTURNED } as const;

function addWingFeather(mesh: BirdMesh, feather: FlightFeather, k: number, side: 0 | 1): void {
  const skin = carriedBy(BONE.wing + side * WING_FEATHERS + k);
  // Spread, the narrow vane leads: on the left wing that is +x.
  const outer = side === 0 ? 1 : -1;
  const { lengthMm, widthMm } = feather;
  const own = side * WING_FEATHERS + k;
  addFeather(
    mesh,
    {
      ...IN_PLACE,
      lengthMm,
      vanes: vanes(widthMm, outer),
      bend: k < PRIMARIES ? 3.4 : 2.4,
      droop: 0.35,
      colourAt: (across, along) => vaneColour(across * outer, along, own),
    },
    skin,
  );
  // Next to the back the body's own feathers lie over the arm.
  const rows = k < PRIMARIES + SECONDARIES ? COVERTS : COVERTS.slice(0, 1);
  rows.forEach(({ ahead, share, high, tone }, row) => {
    const long = lengthMm * share + ahead * 0.35;
    const base = varied(mixed(PLUMAGE.flight, PLUMAGE.back, tone), own * 7 + row);
    // The big coverts of the arm have a pale spot at the tip.
    const spotted = row === 0 && k >= PRIMARIES - 2 && k < PRIMARIES + SECONDARIES;
    addFeather(
      mesh,
      {
        at: new Vector3(0, high, ahead),
        turn: UNTURNED,
        lengthMm: long,
        vanes: [3.6, 3.6],
        bend: 1 + high * 0.4,
        droop: 0.3,
        colourAt: (_, along) => {
          const colour = shade(base, 0.8 + 0.35 * along);
          return spotted && along > 0.85 ? mixed(colour, PLUMAGE.buff, 0.7) : colour;
        },
      },
      skin,
    );
  });
}

/** Half widths on the −x and the +x side: the `outer` vane is the narrow one. */
function vanes(widthMm: number, outer: 1 | -1): readonly [number, number] {
  const [narrow, broad] = [widthMm * 0.32, widthMm * 0.68];
  return outer > 0 ? [broad, narrow] : [narrow, broad];
}

/** Dark brown with an olive fringe along the outer vane (`across` 1). */
function vaneColour(across: number, along: number, feather: number): Colour {
  const base = varied(PLUMAGE.flight, feather, 0.15);
  const edge = across > 0 ? 0.85 : 0.12;
  return shade(mixed(base, PLUMAGE.fringe, edge), 0.85 + 0.25 * along);
}

/** The feathered thighs, the thin shanks and the toes, each in its own bone's space. */
export function addLegs(mesh: BirdMesh): void {
  const skinned = { colour: PLUMAGE.leg, roughness: 0.55 } as const;
  const claw = { colour: PLUMAGE.claw, roughness: 0.4 } as const;
  for (const side of [0, 1] as const) {
    const tibia = BONE.tibia + side;
    const down = new Vector3(0, -BIRD.tibiaMm, 0);
    mesh.rod(new Vector3(0, 3, 0), down, [2.4, 1.4], skinned, tibia);
    addThigh(mesh, tibia, side);
    const shank = new Vector3(0, -BIRD.tarsusMm, 0);
    mesh.rod(new Vector3(), shank, [1.25, 0.95], skinned, BONE.tarsus + side);
    for (const [angle, long] of TOES) {
      const out = new Vector3(Math.sin(angle), 0, Math.cos(angle));
      const knuckle = out
        .clone()
        .multiplyScalar(long * 0.5)
        .setY(1.5);
      const tip = out.clone().multiplyScalar(long).setY(0.7);
      const bone = BONE.foot + side;
      mesh.rod(new Vector3(0, 1, 0), knuckle, [1, 0.85], skinned, bone);
      mesh.rod(knuckle, tip, [0.85, 0.6], skinned, bone);
      mesh.rod(tip, out.multiplyScalar(long + 3).setY(-0.3), [0.5, 0.12], claw, bone);
    }
  }
}

/** Three toes ahead and one behind: their angles and lengths (mm). */
const TOES = [
  [0.42, 10.5],
  [0, 13],
  [-0.42, 10.5],
  [Math.PI, 8],
] as const;
const THIGH = { rows: 5, round: 9 } as const;

/** Small feathers round the thigh, thinning out towards the shank. */
function addThigh(mesh: BirdMesh, bone: number, side: number): void {
  const skin = carriedBy(bone);
  for (let row = 0; row < THIGH.rows; row++) {
    const down = 1 - (row / THIGH.rows) * (BIRD.tibiaMm - 5);
    const radius = 5.4 - 0.75 * row;
    for (let k = 0; k < THIGH.round; k++) {
      const angle = ((k + (row % 2) / 2) / THIGH.round) * Math.PI * 2;
      const out = new Vector3(Math.sin(angle), 0, Math.cos(angle));
      const along = new Vector3(-out.x * 0.28, -1, -out.z * 0.28);
      const base = varied(PLUMAGE.flank, 700 + side * 60 + row * THIGH.round + k);
      addFeather(
        mesh,
        {
          at: out.clone().multiplyScalar(radius).setY(down),
          turn: pointing(along, out),
          lengthMm: 7.5,
          vanes: [2.3, 2.3],
          bend: 0.6,
          droop: 0.3,
          colourAt: (_, v) => shade(base, 0.55 + 0.4 * v),
          normal: out,
        },
        skin,
      );
    }
  }
}
