import { StateHasher } from '@domain/core/StateHasher';
import { JobBoard } from '@domain/labor/JobBoard';
import { describe, expect, it } from 'vitest';

const hashOf = (board: JobBoard) => new StateHasher().add(board).digest();

describe('JobBoard', () => {
  it('posts jobs with growing ids and finds them by id and by target', () => {
    const board = new JobBoard();
    const a = board.post('haul', 101, 3);
    const b = board.post('haul', 102, 1);
    expect([a.id, b.id, board.nextId]).toEqual([1, 2, 3]);
    expect(board.byId(2)).toBe(b);
    expect(board.find('haul', 101)).toBe(a);
    expect(board.find('haul', 999)).toBeNull();
    board.cancel(1);
    expect(board.byId(1)).toBeNull();
    expect(board.jobs).toEqual([b]);
    // A cancelled id is never given out again.
    expect(board.post('haul', 103, 1).id).toBe(3);
  });

  it('never gives out more places than a job has', () => {
    const board = new JobBoard();
    const job = board.post('haul', 7, 2);
    expect(board.claim(job)).toBe(true);
    expect(board.claim(job)).toBe(true);
    expect(board.claim(job)).toBe(false);
    expect([job.taken, job.free]).toEqual([2, 0]);
    board.release(job);
    expect(job.free).toBe(1);
    // Fewer places send nobody away; nobody new gets in until enough have left.
    job.resize(1);
    expect([job.taken, job.free]).toEqual([1, 0]);
    expect(board.claim(job)).toBe(false);
    board.release(job);
    expect(() => board.release(job)).toThrow(RangeError);
  });

  it('counts the places from the ants after a load, and saves only the jobs', () => {
    const board = new JobBoard(
      [
        { id: 4, kind: 'haul', target: 40, slots: 3 },
        { id: 6, kind: 'haul', target: 60, slots: 1 },
      ],
      9,
    );
    board.recount(Int32Array.from([4, -1, 4, 6, 5]), 5);
    expect(board.byId(4)?.taken).toBe(2);
    expect(board.byId(6)?.taken).toBe(1);
    expect(board.jobs.map((job) => job.data())).toEqual([
      { id: 4, kind: 'haul', target: 40, slots: 3 },
      { id: 6, kind: 'haul', target: 60, slots: 1 },
    ]);
    const before = hashOf(board);
    board.release(board.byId(4) ?? board.post('haul', 0, 1));
    expect(hashOf(board)).not.toBe(before);
  });

  it('refuses a broken save', () => {
    expect(() => new JobBoard([{ id: 3, kind: 'haul', target: 1, slots: 1 }], 3)).toThrow(
      RangeError,
    );
    expect(
      () =>
        new JobBoard(
          [
            { id: 1, kind: 'haul', target: 1, slots: 1 },
            { id: 1, kind: 'haul', target: 2, slots: 1 },
          ],
          2,
        ),
    ).toThrow(RangeError);
    expect(() => new JobBoard([{ id: 1, kind: 'haul', target: 1, slots: -1 }], 2)).toThrow(
      RangeError,
    );
    expect(() => new JobBoard([], 0)).toThrow(RangeError);
  });
});
