/** What a camera looks at (world mm) and from how far; a rig keeps one and changes it in place. */
export interface ViewFocus {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly distance: number;
}

export type MutableViewFocus = { -readonly [K in keyof ViewFocus]: ViewFocus[K] };
