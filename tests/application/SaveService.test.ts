import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import { SaveService, type SaveSource } from '@application/SaveService';
import type { EpochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it, vi } from 'vitest';
import { FakeClock } from '../support/fakePlatform';
import { sampleSave } from '../support/saveFixtures';

const SAVE = sampleSave(10);

class FakeSource implements SaveSource {
  tick = 0;
  save = vi.fn((_pendingMs: number): SaveGame => SAVE);
  stateHash = vi.fn(() => 1_000 + this.tick);
}

/** Holds every write until the test lets it finish. */
class FakeRepository implements SaveRepository {
  readonly writes: { savedAt: EpochMs; finish: () => void; fail: (error: Error) => void }[] = [];

  load(): Promise<LoadResult> {
    return Promise.resolve({ kind: 'empty' });
  }

  save(_game: SaveGame, savedAt: EpochMs): Promise<SaveWriteReport> {
    return new Promise((resolve, reject) => {
      this.writes.push({ savedAt, finish: () => resolve({ bytes: 123 }), fail: reject });
    });
  }
}

function setup() {
  const clock = new FakeClock();
  const source = new FakeSource();
  const repository = new FakeRepository();
  const onError = vi.fn();
  const service = new SaveService({ source, repository, clock, intervalMs: 60_000, onError });
  return { clock, source, repository, service, onError };
}

/** Lets the promise callbacks run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('SaveService', () => {
  it('saves once a period has passed and the game has moved', async () => {
    const { source, repository, service } = setup();
    service.onFrame(0);
    source.tick = 10;
    service.onFrame(59_999);
    expect(repository.writes).toHaveLength(0);
    service.onFrame(60_000);
    expect(repository.writes).toHaveLength(1);
    repository.writes[0]?.finish();
    await settle();
    expect(service.stats).toMatchObject({ count: 1, tick: 10, hash: 1_010, bytes: 123 });

    service.onFrame(120_000); // the game stood still: nothing to write
    expect(repository.writes).toHaveLength(1);
  });

  it('copies the model at once, before the write', () => {
    const { source, service } = setup();
    source.tick = 3;
    void service.saveNow();
    expect(source.save).toHaveBeenCalledTimes(1);
    expect(source.stateHash).toHaveBeenCalledTimes(1);
  });

  it('saves the loop’s time not stepped yet with the model (M2-02b), or none without a loop', () => {
    const { clock, source, repository } = setup();
    const onError = vi.fn();
    const pendingMs = vi.fn(() => 13);
    source.tick = 4;
    void new SaveService({
      source,
      pendingMs,
      repository,
      clock,
      intervalMs: 1,
      onError,
    }).saveNow();
    expect(source.save).toHaveBeenLastCalledWith(13);
    source.tick = 5;
    void new SaveService({ source, repository, clock, intervalMs: 1, onError }).saveNow();
    expect(source.save).toHaveBeenLastCalledWith(0);
  });

  it('never overlaps writes, and follows a busy write with the newest state', async () => {
    const { source, repository, service } = setup();
    source.tick = 1;
    const first = service.saveNow();
    source.tick = 2;
    const second = service.saveNow();
    const third = service.saveNow();
    expect(repository.writes).toHaveLength(1);
    repository.writes[0]?.finish();
    await settle();
    expect(repository.writes).toHaveLength(2); // one follow-up for both requests
    repository.writes[1]?.finish();
    await Promise.all([first, second, third]);
    expect(service.stats).toMatchObject({ count: 2, tick: 2 });
  });

  it('does not write the same state twice', async () => {
    const { source, repository, service } = setup();
    source.tick = 5;
    const saved = service.saveNow();
    repository.writes[0]?.finish();
    await saved;
    await service.saveNow(); // hidden, then closed: both ask
    expect(repository.writes).toHaveLength(1);
  });

  it('counts a failed write and tries again next time', async () => {
    const { source, repository, service, onError } = setup();
    source.tick = 5;
    const failed = service.saveNow();
    repository.writes[0]?.fail(new Error('quota'));
    await failed;
    expect(onError).toHaveBeenCalledTimes(1);
    expect(service.stats).toMatchObject({ count: 0, failures: 1, tick: -1 });
    const retried = service.saveNow();
    repository.writes[1]?.finish();
    await retried;
    expect(service.stats).toMatchObject({ count: 1, tick: 5 });
  });

  it('writes nothing once stopped, and writes again when resumed', async () => {
    const { source, repository, service } = setup();
    service.stop();
    expect(service.running).toBe(false);
    source.tick = 5;
    await service.saveNow();
    expect(repository.writes).toHaveLength(0);
    service.resume();
    void service.saveNow();
    expect(repository.writes).toHaveLength(1);
  });

  it("saves a second after the player's last command (M2-04)", () => {
    const clock = new FakeClock();
    const source = new FakeSource();
    const repository = new FakeRepository();
    const service = new SaveService({
      source,
      repository,
      clock,
      intervalMs: 60_000,
      commandDelayMs: 1_000,
      onError: vi.fn(),
    });
    service.onFrame(clock.monotonic);
    source.tick = 3;
    clock.advance(500);
    service.commandSent();
    clock.advance(800);
    service.commandSent(); // a slider still moving: the save waits for the last one
    clock.advance(900);
    service.onFrame(clock.monotonic);
    expect(repository.writes).toHaveLength(0);
    clock.advance(100);
    service.onFrame(clock.monotonic);
    expect(repository.writes).toHaveLength(1);
    // Asked once: the next frames do not save again.
    clock.advance(1_000);
    service.onFrame(clock.monotonic);
    expect(repository.writes).toHaveLength(1);
  });

  it('gives a copy of the game as it is now, at the wall time', () => {
    const { clock, source, service } = setup();
    expect(service.current()).toEqual({ game: SAVE, savedAt: clock.wall });
    expect(source.save).toHaveBeenLastCalledWith(0);
  });

  it('waits while an absence is being caught up (M2-05)', () => {
    const clock = new FakeClock();
    const source = new FakeSource();
    const repository = new FakeRepository();
    let busy = false;
    const service = new SaveService({
      source,
      repository,
      clock,
      intervalMs: 60_000,
      onError: vi.fn(),
      busy: () => busy,
    });
    service.onFrame(0);
    busy = true;
    source.tick = 10;
    service.onFrame(60_000);
    void service.saveNow();
    expect(repository.writes).toHaveLength(0);
    busy = false;
    service.onFrame(60_016);
    expect(repository.writes).toHaveLength(1);
  });
});
