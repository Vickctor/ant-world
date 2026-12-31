import type { GardenGround } from '@domain/world/GardenGround';
import { stoneTopMm } from '../gardenDecor';
import type { Seat } from './SitterGuest';

/** The lizard's hips are so far behind the stone's middle, its breast on it (mm). */
const HIPS_BACK_MM = 27;
/** A lizard lies so on a stone it does not know the size of (mm). */
const FLAT_MM = 8;

/** The toad sits on the ground, facing any way. */
export function toadSeat(ground: GardenGround) {
  return (x: number, z: number, id: number): Seat => ({
    ...{ x, y: ground.heightAt(x, z), z, yaw: (id * 2.4) % (2 * Math.PI), slope: 0 },
  });
}

/** The lizard lies over its stone, its tail down behind it. */
export function lizardSeat(ground: GardenGround) {
  const { stones } = ground.blueprint;
  return (x: number, z: number, id: number): Seat => {
    const stone = stones.find((one) => one.x === x && one.z === z);
    const yaw = (id * 2.4 + 1) % (2 * Math.PI);
    const [hx, hz] = [x - Math.sin(yaw) * HIPS_BACK_MM, z - Math.cos(yaw) * HIPS_BACK_MM];
    const under = ground.heightAt(hx, hz);
    const top = (stone ? stoneTopMm(ground, stone) : ground.heightAt(x, z) + FLAT_MM) - under;
    return {
      x: hx,
      y: under + top * 0.28,
      z: hz,
      yaw,
      slope: Math.atan2(top * 0.78, HIPS_BACK_MM),
    };
  };
}
