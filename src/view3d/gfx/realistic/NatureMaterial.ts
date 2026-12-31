import {
  abs,
  cameraViewMatrix,
  cross,
  dFdx,
  dFdy,
  dot,
  faceDirection,
  float,
  floor,
  fract,
  max,
  mix,
  mx_noise_float,
  normalize,
  normalWorldGeometry,
  positionLocal,
  positionView,
  positionWorld,
  screenCoordinate,
  sign,
  smoothstep,
  step,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import {
  type Color,
  DoubleSide,
  type Material,
  MeshSSSNodeMaterial,
  MeshStandardNodeMaterial,
  type Node,
  type Object3D,
} from 'three/webgpu';
import { FILM } from '../filmLook';
import { fromAbove } from '../fromAbove';
import type { GroundVeil } from '../GardenVeil';
import type { GrassParting } from '../GrassParting';
import type { PlantLife } from '../PlantLife';
import type { SeasonLook } from '../SeasonLook';
import { type FilmLeaf, filmLeafColour, filmLeafNormal } from './filmLeaf';
import type { NatureMaps } from './NatureMaps';
import { project } from './project';
import { PALETTE_CELLS } from './surfaceTable';

type Num = Node<'float'>;
type Vec2 = Node<'vec2'>;
type Vec3 = Node<'vec3'>;

export interface NatureOptions {
  /** The season's greens, frost and snow; none in the nest. */
  readonly look?: SeasonLook | null;
  /** Pales it where no ant is. */
  readonly veil?: GroundVeil | null;
  /** With bark and moss, and tall trunks thin out: whatever is not only leaves. */
  readonly wood?: boolean;
  /** Moves its plants, sheds their leaves; the geometry carries `leaf` (`leafMarks`). */
  readonly leaves?: PlantLife | null;
  /** Bends the undergrowth and lets it go with the seasons; the geometry carries `sprout`. */
  readonly undergrowth?: PlantLife | null;
  /** Opens it where it hides the place looked at. */
  readonly opens?: PlantLife | null;
  /** Its low leaves give way to an ant under them (M7-05). */
  readonly parting?: GrassParting | null;
  /** The light shines through leaves, petals and drops. */
  readonly fine?: boolean;
}

/** A plain face points at its cell's middle this closely (primitives.py keeps leaves off it). */
const MIDDLE = 0.002;
/** Bark: the tiles in a cell, and the margin it keeps from the cell's edge (primitives.py). */
const BARK_TILES = [2, 3] as const;
const BARK_INSET = 0.02;
/** The furrows' slopes, and how dark they are. */
const BARK_BUMP = 1.1;
const FURROW = { dark: 0.42, light: 1.22 } as const;
/** The scanned grain repeats after this much of a surface (mm). */
const GRAIN_MM = 24;
/** A leaf's outline is cut here close by, and lower far away, where its mipmaps thin it out. */
const CUT = { near: 0.5, far: 0.22, fromMm: 250, toMm: 1_800 } as const;
/** How much a leaf is lit as part of the plant, from above, rather than by its own slope. */
const LEAF_UP = FILM ? 0.12 : 0.4;
/** The light a leaf lets through turns yellower. */
const GLOW = FILM ? ([1.7, 1.6, 0.45] as const) : ([1.25, 1.35, 0.7] as const);
const MOSS = { dark: [0.045, 0.075, 0.014], light: [0.14, 0.19, 0.05] } as const;
/** Moss climbs this high on a trunk (mm). */
const MOSS_TOP_MM = 420;
/** Between these heights (mm) a big trunk fades out: its crown is far above the picture. */
const FADE_FROM_MM = 1_050;
const FADE_TO_MM = 1_700;
/** At an ant's eye it does not fade: above this it is drawn out, this many times, into the crowns. */
const DRAWN_OUT = { fromMm: 1_100, times: 14 } as const;

const mapsOf = new WeakMap<Material, NatureMaps>();

/** What `material` is drawn from, or null for one that is none of `createNatureMaterial`'s. */
export function natureMapsOf(material: Material): NatureMaps | null {
  return mapsOf.get(material) ?? null;
}

/**
 * The material of all that grew or lies in the garden (MR-04, ADR-0116). A face's UV names a cell
 * of the palette, its colour, and `surfaceTable` says what that is made of. In the middle of the
 * cell the face is plain, with a scanned grain; beside it the UV is a place on the atlas of
 * leaves, or, on wood, on the bark's tile. `material.color` tints the whole
 * (`tintedCopy`).
 */
export function createNatureMaterial(
  maps: NatureMaps,
  options: NatureOptions = {},
): MeshStandardNodeMaterial {
  const { wood = false, fine = false, leaves = null, undergrowth = null } = options;
  const material = fine ? new MeshSSSNodeMaterial() : new MeshStandardNodeMaterial();
  const at = placeInCell();
  const skin = maps.skin.sample(uv());
  const bark = wood ? barkOf(maps, at.local, at.plain) : null;
  const card = bark ? at.plain.oneMinus().mul(bark.is.oneMinus()) : at.plain.oneMinus();
  const leaf = maps.foliage.sample(vec2(at.local.x, at.local.y.oneMinus()));
  const { normal, tone } = facingOf(maps, card as Num, skin.g as Num);
  const film: FilmLeaf = { atlas: leaf, card: card as Num, skin, place: at.local };
  const smooth = normal.transformDirection(cameraViewMatrix) as Vec3;
  const seenNormal = FILM ? filmLeafNormal(smooth, film) : smooth;
  material.normalNode = bark ? furrowed(seenNormal, bark) : seenNormal;

  // The material's own colour object: setting it needs no new shader; a clone would share it.
  const tint = uniform(material.color) as unknown as Vec3;
  const flat = maps.palette.sample(uv()).rgb.mul(tint) as Vec3;
  const own = FILM ? filmLeafColour(flat, film) : flat.mul(mix(float(1), leaf.r.mul(2), card));
  const toned = own.mul(mix(vec3(1), tone, skin.g)) as Vec3;
  const worn = bark ? overgrown(toned, bark, normal, maps.plain ? null : tone) : toned;
  const falls = maps.wood.sample(uv()).g as Num;
  const colour = seasoned(worn, { falls, plant: skin.a as Num, up: normal.y as Num }, options);
  material.colorNode = colour;
  material.roughnessNode = FILM ? mix(skin.r, skin.r.mul(0.62), card) : skin.r;
  material.metalness = 0;
  material.side = DoubleSide;
  const outline = mix(float(1), leaf.g, card) as Num;
  const there = leaves?.kept(falls) ?? undergrowth?.sprouted();
  cutOut(material, there ? (outline.mul(there) as Num) : outline, card as Num, options);
  material.positionNode = placed(options, card as Num);
  if (material instanceof MeshSSSNodeMaterial) shineThrough(material, glowing(colour, film));
  material.name = wood ? 'nature wood' : 'nature';
  mapsOf.set(material, maps);
  return material;
}

/** The light `colour` lets through; a petal keeps its own colour against the light. */
function glowing(colour: Vec3, { atlas, card, skin }: FilmLeaf): Vec3 {
  const share = skin.b.mul(mix(float(1), atlas.b.mul(1.6), card));
  const glow = FILM ? mix(vec3(1.4), vec3(...GLOW), smoothstep(0, 0.3, skin.a)) : vec3(...GLOW);
  return colour.mul(share).mul(glow) as Vec3;
}

/** Which way it faces for the light (world space), and the scanned grain's tone there. */
function facingOf(maps: NatureMaps, card: Num, gritty: Num): { normal: Vec3; tone: Vec3 } {
  // A leaf is lit from above on both its sides; a plain surface by the side that is seen.
  const facing = normalWorldGeometry.mul(mix(float(faceDirection), float(1), card));
  const grain = grainOf(maps, facing as Vec3);
  const up = normalize(mix(facing, vec3(0, 1, 0), card.mul(LEAF_UP)));
  return { normal: normalize(mix(up, grain.normal, gritty.mul(0.8))) as Vec3, tone: grain.tone };
}

/** `colour` in the season's greens, withered, under frost and snow, and paled where no ant is. */
function seasoned(
  colour: Vec3,
  { falls, plant, up }: { readonly falls: Num; readonly plant: Num; readonly up: Num },
  { look = null, veil = null, leaves = null, undergrowth = null }: NatureOptions,
): Vec3 {
  const green = look ? look.plants(colour, plant) : colour;
  const old = undergrowth ? undergrowth.withering(green) : aged(green, falls, leaves);
  const seasonal = look ? look.cover(old, up.clamp(0, 1) as Num) : colour;
  return veil ? veil.over(seasonal, positionWorld.x, positionWorld.z) : seasonal;
}

/** Where a vertex is: `standing`, sunk where an antlion dug its pit (MV-04). */
function placed(options: NatureOptions, card: Num): Vec3 | null {
  const at = standing(options, card);
  return options.parting ? options.parting.overPits(at ?? positionLocal) : at;
}

/** What the wind sways, low leaves under an ant's feet, and the big trunks' tops rise high over an ant's eye. */
function standing(options: NatureOptions, card: Num): Vec3 | null {
  const { wood = false, leaves, undergrowth, parting } = options;
  const moves = leaves ?? undergrowth;
  if (moves) return moves.swaying();
  const here = parting?.underFoot(card) ?? null;
  if (!wood) return here;
  const above = positionLocal.y.sub(DRAWN_OUT.fromMm).max(0).mul(DRAWN_OUT.times);
  return (here ?? positionLocal).add(vec3(0, above.mul(fromAbove.oneMinus()), 0)) as Vec3;
}

/** The scanned grain of what is not a leaf; the plain look has none. */
function grainOf(maps: NatureMaps, facing: Vec3): { readonly normal: Vec3; readonly tone: Vec3 } {
  if (maps.plain) return { normal: facing, tone: vec3(1) as Vec3 };
  return project(maps.grain, GRAIN_MM, positionWorld, facing);
}

function aged(colour: Vec3, falls: Num, leaves: PlantLife | null): Vec3 {
  return leaves ? leaves.autumn(colour, falls) : colour;
}

/** A copy of the loader's `material` in `tint`, on top of what it is drawn from. */
export function tintedCopy(material: Material, tint: Color): Material {
  const maps = natureMapsOf(material);
  const copy = maps ? createNatureMaterial(maps) : material.clone();
  const { color } = copy as Material & { color?: Color };
  if (color) color.multiply(tint);
  return copy;
}

/** Where a UV points inside its palette cell, and whether that is the plain middle (1). */
function placeInCell(): { readonly local: Vec2; readonly plain: Num } {
  const scaled = uv().mul(PALETTE_CELLS);
  const local = scaled.sub(floor(scaled)) as Vec2;
  const off = abs(local.sub(0.5));
  return { local, plain: step(max(off.x, off.y), MIDDLE) as Num };
}

interface Bark {
  /** 1 where the face is laid with bark. */
  readonly is: Num;
  /** On the bark's tile. */
  readonly place: Vec2;
  readonly slope: Vec2;
  readonly height: Num;
  readonly depth: Num;
  readonly moss: Num;
  /** A birch's black marks, 0 … 1. */
  readonly scars: Num;
}

function barkOf(maps: NatureMaps, local: Vec2, plain: Num): Bark {
  const table = maps.wood.sample(uv());
  const place = local
    .sub(BARK_INSET)
    .div(1 - 2 * BARK_INSET)
    .mul(vec2(...BARK_TILES)) as Vec2;
  const tile = maps.bark.sample(place);
  // The same plates, stretched level: a birch's lenticels.
  const level = maps.bark.sample(place.mul(vec2(1, 5)).add(vec2(0.3, 0.1))).b;
  const is = step(0.01, table.r).mul(plain.oneMinus()) as Num;
  return {
    is,
    place,
    slope: tile.rg.sub(0.5).mul(2) as Vec2,
    height: tile.b as Num,
    depth: table.r.mul(is) as Num,
    moss: table.b as Num,
    scars: smoothstep(0.34, 0.16, level).mul(table.a).mul(is) as Num,
  };
}

/**
 * `normal` (view space) bent by the bark's slopes. The size of a tile comes from the picture:
 * how much surface a pixel covers against how much of the tile.
 */
function furrowed(normal: Vec3, { place, slope, depth }: Bark): Vec3 {
  const [px, py] = [dFdx(positionView), dFdy(positionView)];
  const [ux, uy] = [dFdx(place), dFdy(place)];
  const surface = cross(px, py).length();
  const tile = abs(ux.x.mul(uy.y).sub(ux.y.mul(uy.x))).max(1e-9);
  const strength = surface.div(tile).sqrt().min(400).mul(depth).mul(BARK_BUMP);
  const riseX = dot(slope, ux).mul(strength);
  const riseY = dot(slope, uy).mul(strength);
  const [r1, r2] = [cross(py, normal), cross(normal, px)];
  const det = dot(px, r1);
  const bend = r1.mul(riseX).add(r2.mul(riseY)).mul(sign(det));
  return normalize(normal.mul(abs(det).max(1e-9)).sub(bend)) as Vec3;
}

/**
 * Bark's dark furrows and black marks, and the moss on it: low, level and shady places. Without
 * a `grain` it has no moss.
 */
function overgrown(colour: Vec3, bark: Bark, normal: Vec3, grain: Vec3 | null): Vec3 {
  const furrows = mix(float(FURROW.dark), float(FURROW.light), bark.height);
  const wood = colour
    .mul(mix(float(1), furrows, bark.depth))
    .mul(mix(float(1), float(0.14), bark.scars));
  if (!grain) return wood as Vec3;
  const patches = mx_noise_float(positionWorld.mul(0.022)).add(
    mx_noise_float(positionWorld.mul(0.11)).mul(0.45),
  );
  const low = smoothstep(MOSS_TOP_MM, 0, positionWorld.y);
  const likes = patches.add(normal.y.mul(0.75)).add(low.mul(0.55)).add(bark.height.mul(0.25));
  const share = smoothstep(0.86, 1.2, likes).mul(bark.moss);
  const green = mix(vec3(...MOSS.dark), vec3(...MOSS.light), grain.g.mul(0.5).clamp(0, 1));
  return mix(wood, green, share) as Vec3;
}

/**
 * Cuts the leaves out. Dot by dot it dissolves a tall stem's top, what hides the place looked at,
 * and a mesh that takes over from another level of detail (`shown`).
 */
function cutOut(
  material: MeshStandardNodeMaterial,
  outline: Num,
  card: Num,
  { wood = false, opens = null, parting = null }: NatureOptions,
): void {
  const far = smoothstep(CUT.fromMm, CUT.toMm, positionView.z.negate());
  material.maskShadowNode = outline.greaterThan(CUT.near);
  material.alphaTestNode = mix(float(CUT.near), float(CUT.far), far);
  if (!wood && !opens) {
    material.opacityNode = outline;
    return;
  }
  const high = smoothstep(FADE_FROM_MM, FADE_TO_MM, positionWorld.y).mul(fromAbove);
  const hides = opens ? max(high, opens.inTheWay()) : high;
  const gone = parting ? max(hides, parting.bare().mul(card)) : hides;
  // Interleaved gradient noise: an even pattern of dots over the screen.
  const dots = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189));
  const dot01 = dots.mul(0.998).add(0.001);
  material.opacityNode = outline.mul(step(gone, dot01)).mul(taking(dot01 as Num));
}

/**
 * 1 on the dots a mesh shows while it takes over from another level of detail: `userData.shown`
 * grows from 0 to 1 as it comes; the one that goes counts from −1 to 0 and keeps the other dots.
 */
function taking(dots: Num): Num {
  const shown = uniform(1).onObjectUpdate(({ object }) => shownOf(object));
  const coming = step(dots, shown);
  const going = step(shown.add(1), dots);
  return mix(going, coming, step(0, shown)) as Num;
}

function shownOf(object: Object3D | null): number {
  const shown: unknown = object?.userData.shown;
  return typeof shown === 'number' ? shown : 1;
}

function shineThrough(material: MeshSSSNodeMaterial, glow: Vec3): void {
  material.thicknessColorNode = glow;
  material.thicknessDistortionNode = float(0.25);
  material.thicknessAmbientNode = float(0.12);
  material.thicknessAttenuationNode = float(1);
  material.thicknessPowerNode = float(3);
  material.thicknessScaleNode = float(FILM ? 2 : 1.2);
  // The sky's gloss washed the leaves pale.
  if (FILM) material.specularIntensity = 0.55;
}
