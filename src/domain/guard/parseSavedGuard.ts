import {
  finite,
  list,
  nonNegative,
  nonNegativeInteger,
  positiveInteger,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import type { GuardData } from './Guards';
import type { PostData } from './Post';

const PATH = 'directives.guard';

/** The save's guard posts (schema 38, MS-10): each slot and each guard at most once. */
export function parseGuard(raw: unknown): GuardData {
  const guard = record(raw, PATH);
  const posts = list(guard.posts, `${PATH}.posts`).map((value, k) =>
    parsePost(value, `${PATH}.posts[${k}]`),
  );
  const called = list(guard.called, `${PATH}.called`).map((value, k) => {
    const path = `${PATH}.called[${k}]`;
    const one = record(value, path);
    return {
      ant: positiveInteger(one.ant, `${path}.ant`),
      post: nonNegativeInteger(one.post, `${path}.post`),
    };
  });
  unique(posts.map(({ slot }) => slot));
  unique([...posts.flatMap(({ watch }) => watch.ants), ...called.map(({ ant }) => ant)]);
  return { posts, called };
}

function parsePost(raw: unknown, path: string): PostData {
  const post = record(raw, path);
  const watch = record(post.watch, `${path}.watch`);
  if (typeof watch.attacking !== 'boolean') {
    throw new SaveFormatError(`${path}.watch.attacking`, 'must be true or false');
  }
  return {
    slot: nonNegativeInteger(post.slot, `${path}.slot`),
    x: finite(post.x, `${path}.x`),
    z: finite(post.z, `${path}.z`),
    told: idOrNull(post.told, `${path}.told`),
    gaveUp: idOrNull(post.gaveUp, `${path}.gaveUp`),
    watch: {
      x: finite(watch.x, `${path}.watch.x`),
      z: finite(watch.z, `${path}.watch.z`),
      prey: idOrNull(watch.prey, `${path}.watch.prey`),
      sent: nonNegativeInteger(watch.sent, `${path}.watch.sent`),
      attacking: watch.attacking,
      waitedMs: nonNegative(watch.waitedMs, `${path}.watch.waitedMs`),
      ants: list(watch.ants, `${path}.watch.ants`).map((ant, k) =>
        positiveInteger(ant, `${path}.watch.ants[${k}]`),
      ),
    },
  };
}

function idOrNull(raw: unknown, path: string): number | null {
  return raw === null ? null : nonNegativeInteger(raw, path);
}

function unique(ids: readonly number[]): void {
  if (new Set(ids).size !== ids.length) {
    throw new SaveFormatError(PATH, 'posts and guards must be unique');
  }
}
