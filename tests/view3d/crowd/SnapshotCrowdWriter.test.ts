import { SnapshotBuffer } from '@application/SnapshotBuffer';
import {
  ANT_CASTE_QUEEN,
  ANT_CLIP_CARRY_WALK,
  ANT_CLIP_IDLE,
  ANT_CLIP_LAY,
  ANT_CLIP_TEND,
  ANT_CLIP_WALK,
} from '@domain/sim/RenderSnapshot';
import { CROWD_FLOATS_PER_ANT, CROWD_LOOK_BYTES } from '@view3d/crowd/AntCrowdView';
import { crowdClips } from '@view3d/crowd/crowdClips';
import { SnapshotCrowdWriter } from '@view3d/crowd/SnapshotCrowdWriter';
import { describe, expect, it } from 'vitest';

const WALK = { start: 0, frames: 40 };
const IDLE = { start: 40, frames: 120 };
const CARRY_WALK = { start: 160, frames: 40 };
const FEED = { start: 200, frames: 48 };
const TEND = { start: 248, frames: 48 };
const ANIMATION = {
  clips: crowdClips({ walk: WALK, idle: IDLE }),
  strideMm: 4,
  fps: 60,
};

/** Two ants: 0 in region 0 walking along x, 1 in region 1 standing. */
function publish(buffer: SnapshotBuffer, simMs: number, x: number, regionOf0 = 0, gen0 = 0): void {
  const s = buffer.beginWrite();
  s.simMs = simMs;
  s.antCount = 2;
  for (let i = 0; i < 2; i++) {
    s.antId[i] = i + 1;
    s.antPose.set([i === 0 ? x : 50, 0, 0, 0, 0, 0, 1], i * 7);
  }
  s.antGen[0] = gen0;
  s.antVisual.set([regionOf0, 0, ANT_CLIP_WALK, 0, 1, 0, ANT_CLIP_IDLE, 0]);
  buffer.endWrite();
}

function setup() {
  const buffer = new SnapshotBuffer(2);
  const writer = new SnapshotCrowdWriter(ANIMATION, 1, 2);
  const instances = new Float32Array(2 * CROWD_FLOATS_PER_ANT);
  const looks = new Uint8Array(2 * CROWD_LOOK_BYTES);
  return { buffer, writer, instances, looks };
}

describe('SnapshotCrowdWriter', () => {
  it('packs only the ants of the asked region, interpolated', () => {
    const { buffer, writer, instances, looks } = setup();
    publish(buffer, 0, 0);
    publish(buffer, 100, 10);
    expect(writer.write(buffer.previous, buffer.current, 0.25, 0, 0.016, instances, looks)).toBe(1);
    expect(instances[0]).toBeCloseTo(2.5, 5);
    expect(instances[7]).toBeCloseTo(1, 5);
    expect(writer.write(buffer.previous, buffer.current, 0.25, 1, 0.016, instances, looks)).toBe(1);
    expect(instances[0]).toBe(50);
  });

  it('sorts the ants into their levels of detail, leaving out the unseen (M1-11)', () => {
    const buffer = new SnapshotBuffer(2);
    const writer = new SnapshotCrowdWriter(ANIMATION, 1, 2);
    const targets = [0, 1].map(() => ({
      instances: new Float32Array(2 * CROWD_FLOATS_PER_ANT),
      looks: new Uint8Array(2 * CROWD_LOOK_BYTES),
    }));
    // Both ants in region 0: ant 1 (slot 0) near, ant 2 (slot 1) far.
    for (const simMs of [0, 100]) {
      const s = buffer.beginWrite();
      s.simMs = simMs;
      s.antCount = 2;
      for (let i = 0; i < 2; i++) {
        s.antId[i] = i + 1;
        s.antPose.set([i * 100, 0, 0, 0, 0, 0, 1], i * 7);
      }
      s.antVisual.set([0, 0, ANT_CLIP_IDLE, 0, 0, 0, ANT_CLIP_IDLE, 0]);
      buffer.endWrite();
    }
    let seen = true;
    const sorter = { levelOf: (_slot: number, x: number) => (!seen ? -1 : x < 50 ? 0 : 1) };
    const { previous, current } = buffer;
    expect(writer.writeLevels(previous, current, 1, 0, 0.016, targets, sorter)).toBe(2);
    expect([writer.writtenAt(0), writer.writtenAt(1)]).toEqual([1, 1]);
    expect(targets[1]?.instances[0]).toBe(100);
    expect(writer.idAt(0, 1)).toBe(2);
    // Found on its level: level × capacity + instance.
    expect(writer.instanceOf(2)).toBe(2);
    expect(writer.instanceOf(1)).toBe(0);
    seen = false;
    expect(writer.writeLevels(previous, current, 1, 0, 0.016, targets, sorter)).toBe(0);
    expect(writer.instanceOf(2)).toBe(-1);
  });

  it('does not interpolate an ant that changed region or generation', () => {
    const { buffer, writer, instances, looks } = setup();
    publish(buffer, 0, 0, 1);
    publish(buffer, 100, 10, 0, 1);
    writer.write(buffer.previous, buffer.current, 0.25, 0, 0.016, instances, looks);
    expect(instances[0]).toBe(10);
  });

  it('advances the walk cycle by the distance covered, the idle cycle by time', () => {
    const { buffer, writer, instances, looks } = setup();
    publish(buffer, 0, 0);
    publish(buffer, 100, 4);
    writer.write(buffer.previous, buffer.current, 0, 0, 0.016, instances, looks);
    const first = instances[9] ?? 0;
    writer.write(buffer.previous, buffer.current, 0.5, 0, 0.016, instances, looks);
    // 2 mm of a 4 mm stride (scale ≈ 1): about half a cycle, 20 frames on.
    const advanced = ((instances[9] ?? 0) - first + 40) % 40;
    expect(advanced).toBeGreaterThanOrEqual(17);
    expect(advanced).toBeLessThanOrEqual(23);
    expect(instances[10]).toBe(1);
  });

  it('gives each ant a stable look from its id', () => {
    const { buffer, writer, instances, looks } = setup();
    publish(buffer, 0, 0);
    publish(buffer, 100, 1);
    writer.write(buffer.previous, buffer.current, 0, 0, 0.016, instances, looks);
    const first = Array.from(looks.slice(0, 4));
    const scale = instances[3];
    writer.write(buffer.previous, buffer.current, 1, 0, 0.016, instances, looks);
    expect(Array.from(looks.slice(0, 4))).toEqual(first);
    expect(instances[3]).toBe(scale);
  });

  it('passes on what an ant carries: the crop fill and the bite', () => {
    const { buffer, writer, instances, looks } = setup();
    publish(buffer, 0, 0);
    publish(buffer, 100, 1);
    buffer.current.antCrop[0] = 255;
    buffer.current.antVisual[3] = 4;
    writer.write(buffer.previous, buffer.current, 1, 0, 0.016, instances, looks);
    expect(instances[11]).toBe(1);
    expect(looks[2]).toBe(4);
    buffer.current.antCrop[0] = 51;
    buffer.current.antVisual[3] = 0;
    writer.write(buffer.previous, buffer.current, 1, 0, 0.016, instances, looks);
    expect(instances[11]).toBeCloseTo(0.2, 6);
    expect(looks[2]).toBe(0);
  });

  it('remembers which ant each instance is, for picking', () => {
    const { buffer, writer, instances, looks } = setup();
    publish(buffer, 0, 0);
    publish(buffer, 100, 10);
    writer.write(buffer.previous, buffer.current, 1, 1, 0.016, instances, looks);
    expect(writer.written).toBe(1);
    expect(writer.idAt(0)).toBe(2);
    expect(writer.instanceOf(2)).toBe(0);
    expect(writer.instanceOf(1)).toBe(-1); // drawn in the other region
  });

  it('fades into the clip the model asks for, walking ones by distance, the others by time', () => {
    const buffer = new SnapshotBuffer(2);
    const writer = new SnapshotCrowdWriter(
      {
        clips: crowdClips({
          walk: WALK,
          idle: IDLE,
          carry_walk: CARRY_WALK,
          feed: FEED,
          tend: TEND,
        }),
        strideMm: 4,
        fps: 60,
      },
      1,
      2,
    );
    const instances = new Float32Array(2 * CROWD_FLOATS_PER_ANT);
    const looks = new Uint8Array(2 * CROWD_LOOK_BYTES);
    publish(buffer, 0, 0);
    publish(buffer, 100, 1);
    buffer.current.antVisual[2] = ANT_CLIP_CARRY_WALK;
    writer.write(buffer.previous, buffer.current, 1, 0, 0.016, instances, looks);
    // The first frame shows the clip at once, from the carry walk's own frames.
    expect(instances[9]).toBeGreaterThanOrEqual(CARRY_WALK.start);
    expect(instances[9]).toBeLessThan(CARRY_WALK.start + CARRY_WALK.frames);
    expect(instances[10]).toBe(1);
    // It stops to tend: from the carry walk into the tend clip, which runs with time.
    buffer.current.antVisual[2] = ANT_CLIP_TEND;
    writer.write(buffer.previous, buffer.current, 1, 0, 0.016, instances, looks);
    expect(instances[8]).toBeGreaterThanOrEqual(CARRY_WALK.start);
    expect(instances[8]).toBeLessThan(CARRY_WALK.start + CARRY_WALK.frames);
    expect(instances[9]).toBeGreaterThanOrEqual(TEND.start);
    expect(instances[9]).toBeLessThan(TEND.start + TEND.frames);
    expect(instances[10]).toBe(0);
    const before = instances[9] ?? 0;
    for (let k = 0; k < 10; k++) {
      writer.write(buffer.previous, buffer.current, 1, 0, 0.1, instances, looks);
    }
    expect(instances[10]).toBe(1);
    // A second at 60 frames a second: 60 frames on, round a 48-frame clip.
    expect(((instances[9] ?? 0) - before + TEND.frames) % TEND.frames).toBe(60 % TEND.frames);
  });

  it('draws a clip a model lacks as its stand-in', () => {
    const clips = crowdClips({ walk: WALK, idle: IDLE });
    expect(clips[ANT_CLIP_CARRY_WALK]).toEqual(WALK);
    expect(clips[ANT_CLIP_TEND]).toEqual(IDLE);
    expect(clips[ANT_CLIP_IDLE]).toEqual(IDLE);
    // Only the queen's model lays (M2-01).
    expect(clips[ANT_CLIP_LAY]).toEqual(IDLE);
    expect(() => crowdClips({ walk: WALK })).toThrow(/idle/);
  });

  it('draws a caste at its own size', () => {
    const { buffer, instances, looks } = setup();
    publish(buffer, 0, 0);
    publish(buffer, 100, 1);
    const plain = new SnapshotCrowdWriter(ANIMATION, 1, 2);
    plain.write(buffer.previous, buffer.current, 1, 1, 0.016, instances, looks);
    const worker = instances[3] ?? 0;
    buffer.current.antVisual[5] = ANT_CASTE_QUEEN;
    const bySize = new SnapshotCrowdWriter(ANIMATION, 1, 2, 0, [1, 1.6]);
    bySize.write(buffer.previous, buffer.current, 1, 1, 0.016, instances, looks);
    expect(instances[3]).toBeCloseTo(worker * 1.6, 5);
  });

  it('leaves a caste sized 0 to another crowd: the queen has her own model (M2-01)', () => {
    const { buffer, instances, looks } = setup();
    publish(buffer, 0, 0);
    publish(buffer, 100, 1);
    buffer.current.antVisual[5] = ANT_CASTE_QUEEN;
    const workers = new SnapshotCrowdWriter(ANIMATION, 1, 2, 0, [1, 0]);
    workers.write(buffer.previous, buffer.current, 1, 1, 0.016, instances, looks);
    expect(workers.written).toBe(0);
    const queen = new SnapshotCrowdWriter(ANIMATION, 1, 2, 0, [0, 1]);
    queen.write(buffer.previous, buffer.current, 1, 1, 0.016, instances, looks);
    expect(queen.written).toBe(1);
    expect(queen.idAt(0, 0)).toBe(2);
  });
});
