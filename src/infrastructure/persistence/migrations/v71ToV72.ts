import type { Migration } from './Migration';
import { isObject, type Raw } from './raw';

/**
 * Schema 72 (M8-02, ADR-0146): a trail may have a roof of soil, built by the diggers. An older
 * one has none, and its colony has never built.
 */
export const V71_TO_V72: Migration = {
  from: 71,
  to: 72,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    return { ...raw, directives: roofless(raw.directives), world: withTrips(raw.world) };
  },
};

function roofless(directives: unknown): unknown {
  if (!isObject(directives) || !Array.isArray(directives.trails)) return directives;
  const trails = directives.trails.map((trail) =>
    isObject(trail) ? { ...trail, roof: null } : trail,
  );
  return { ...directives, trails };
}

function withTrips(world: unknown): unknown {
  if (!isObject(world) || !isObject(world.labor) || !isObject(world.labor.trips)) return world;
  const trips: Raw = { ...world.labor.trips, build: { meanMs: 0, count: 0 } };
  return { ...world, labor: { ...world.labor, trips } };
}
