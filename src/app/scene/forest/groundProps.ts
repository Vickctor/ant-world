/** Where grass must not grow: circles on the ground (x, z, radius), mm. */
export interface GroundCircle {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

/** The ground the stand-in props are placed on. */
export interface PropGround {
  readonly halfMm: number;
  readonly entranceMm: readonly [number, number];
  heightAt(x: number, z: number): number;
}
