import type { SquadInfo } from '@application/squadsInfo';
import { DoorView } from '@view3d/garden/DoorView';
import { MarkerView, type ShownKind } from '@view3d/garden/MarkerView';
import { RoofView } from '@view3d/garden/RoofView';
import { type FlagAt, farScale, SquadFlags, type ViewportPx } from '@view3d/garden/SquadFlags';
import { PLAN_COLORS, POST_COLORS, SQUAD_COLORS } from '@view3d/garden/squadColors';
import { TrailView } from '@view3d/garden/TrailView';
import { WorksView } from '@view3d/garden/WorksView';
import { type Camera, Group, Vector3 } from '@view3d/gfx/three';
import type { GardenSources } from './GardenLayer';

/** How far beside a fight the squad's flag stands (mm), so it hides neither side (MS-09). */
const FLAG_ASIDE_MM = 14;

/** Not in a fight: its place is drawn, and its ants have their rings. A fight stays clear. */
export const isCalm = ({ attacking }: SquadInfo): boolean => !attacking;

const flagOf = (squad: SquadInfo): FlagAt =>
  squad.attacking ? { slot: squad.slot, x: squad.x + FLAG_ASIDE_MM, z: squad.z } : squad;

/**
 * The player's own signs on the ground (apart from `GardenLayer` since M7-06): the marks, the
 * squads' and the guard posts' flags, and the pheromone trails with their roofs (M8-02), the other
 * earthworks (M8-03), the second way out (M8-04).
 */
export class GardenSigns {
  readonly object = new Group();
  readonly #marks: MarkerView;
  readonly #flags: SquadFlags;
  readonly #posts: SquadFlags;
  /** Where the squad being planned would go (M8-28). */
  readonly #plan: SquadFlags;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #eye = new Vector3();
  readonly #at = new Vector3();
  readonly #trails: TrailView;
  readonly #roofs: RoofView;
  readonly #works: WorksView;
  readonly #door: DoorView;

  constructor(
    heightAt: (x: number, z: number) => number,
    entrance: { readonly x: number; readonly z: number },
  ) {
    this.#marks = new MarkerView(heightAt);
    this.#flags = new SquadFlags(heightAt, SQUAD_COLORS, true);
    this.#posts = new SquadFlags(heightAt, POST_COLORS);
    this.#plan = new SquadFlags(heightAt, PLAN_COLORS);
    this.#heightAt = heightAt;
    this.#trails = new TrailView(heightAt);
    this.#roofs = new RoofView(heightAt);
    this.#works = new WorksView(heightAt, entrance);
    this.#door = new DoorView(heightAt);
    this.object.name = 'Signs';
    this.object.add(
      this.#marks.object,
      this.#flags.object,
      this.#posts.object,
      this.#plan.object,
      this.#trails.object,
      this.#roofs.object,
      this.#works.object,
      this.#door.object,
    );
  }

  /**
   * The camera is at an ant's eye: the player's signs from above are not there for her, and the
   * trails lie on the ground (M9-05).
   */
  set atEye(atEye: boolean) {
    this.#trails.atFeet = atEye;
    for (const signs of [this.#marks, this.#flags, this.#posts, this.#plan])
      signs.object.visible = !atEye;
  }

  sync(sources: GardenSources): void {
    this.#marks.sync(sources.marks());
    const { plan, squads, selected } = sources.squads();
    this.#marks.syncSquads(plan, squads.filter(isCalm));
    this.#flags.sync(squads.map(flagOf), selected);
    this.#plan.sync(plan ? [{ slot: 1, x: plan.x, z: plan.z }] : [], null);
    const posts = (sources.posts?.() ?? []).filter(({ slot }) => slot > 0);
    this.#marks.syncPosts(posts);
    this.#posts.sync(posts, null);
    const trails = sources.trails();
    this.#trails.sync(trails);
    this.#roofs.sync(trails);
    const works = sources.works?.() ?? null;
    this.#works.sync(works);
    this.#door.sync(works?.secondEntrance ?? null);
  }

  /** Once per frame: what is far from `eye` is drawn bigger. */
  lookFrom(eye: Vector3): void {
    this.#eye.copy(eye);
    for (const flags of [this.#flags, this.#posts, this.#plan]) flags.lookFrom(eye);
  }

  /** The slot of the squad whose flag is at (ndcX, ndcY), or null (MS-05b). */
  pickFlag(camera: Camera, ndcX: number, ndcY: number, view: ViewportPx): number | null {
    return this.#flags.pick(camera, ndcX, ndcY, view);
  }

  /** Shows where a `kind` mark of `radiusMm` would go at (x, z); null hides it. */
  aimMark(kind: ShownKind | null, x = 0, z = 0, radiusMm = 0): void {
    if (!kind) {
      this.#marks.aim(null);
      return;
    }
    const away = this.#at.set(x, this.#heightAt(x, z), z).distanceTo(this.#eye);
    this.#marks.aim(kind, x, z, radiusMm * farScale(away));
  }

  /** The pheromone trail being drawn (MS-06), `laid` of it there already; null hides it. */
  aimTrail(points: readonly number[] | null, laid = 0): void {
    this.#trails.aim(points, laid);
  }

  dispose(): void {
    for (const view of [
      this.#marks,
      this.#flags,
      this.#posts,
      this.#plan,
      this.#trails,
      this.#roofs,
      this.#works,
      this.#door,
    ])
      view.dispose();
  }
}
