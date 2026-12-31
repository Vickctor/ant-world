import { BIRD_BALANCE } from '@content/balance/bird';
import { FOREST } from '@content/blueprints/forest';
import type { BirdAct, BirdDeed, BirdVisit } from '@domain/bird/BirdVisit';
import { BirdVisits } from '@domain/bird/BirdVisits';
import { GardenGround } from '@domain/world/GardenGround';
import { BirdMoves } from '@view3d/bird/BirdMoves';
import { type BirdPose, STANDING, standingPose } from '@view3d/bird/BirdPose';
import { birdMoments, HITS } from '@view3d/bird/birdMoments';
import { describe, expect, it } from 'vitest';

const ground = new GardenGround(FOREST);
const seen = { entrance: FOREST.entrance, obstacles: ground.obstacles };
const heightAt = (x: number, z: number) => ground.heightAt(x, z);
const visits = new BirdVisits(7, seen, () => 40, BIRD_BALANCE);
const visit = [0, 1, 2, 3, 4].map((slot) => visits.draw(slot)).find((v) => v) as BirdVisit;
const moves = (calm = false) => new BirdMoves(visit, heightAt, ground.forest?.trunks ?? [], calm);
const poseAt = (ms: number, of = moves()): BirdPose => {
  const pose = standingPose();
  of.poseAt(ms, pose);
  return pose;
};
const acts = (deed: BirdDeed) => visit.acts.filter((act) => act.deed === deed);
const during = ({ startMs, endMs }: BirdAct, share: number) => startMs + (endMs - startMs) * share;

describe('BirdMoves of a hungry bird (MV-02)', () => {
  const { omenMs } = BIRD_BALANCE.hungry;
  const hungry = { ...visit, hungry: true };
  const above = new BirdMoves(hungry, heightAt, ground.forest?.trunks ?? []);
  const circling = (ms: number): BirdPose => {
    const pose = standingPose();
    above.circleAt(ms, omenMs, pose);
    return pose;
  };

  it('flies over before it lands, high up, and its way in begins where that ends', () => {
    expect([above.isAbout(-omenMs, omenMs), moves().isAbout(-1, omenMs)]).toEqual([true, false]);
    for (let ms = -omenMs; ms < 0; ms += 500) {
      const { x, y, z } = circling(ms);
      expect(y - heightAt(x, z)).toBeGreaterThan(150);
    }
    const [last, first] = [circling(-0.01), poseAt(0, above)];
    expect(Math.hypot(last.x - first.x, last.y - first.y, last.z - first.z)).toBeLessThan(1);
  });

  it('pecks where the rules say its prey is', () => {
    const act = acts('peck')[0] as BirdAct;
    const ms = during(act, HITS.first);
    const aimed = moves();
    aimed.aim = {
      x: act.x + Math.sin(act.yaw + 1.1) * 40,
      z: act.z + Math.cos(act.yaw + 1.1) * 40,
    };
    const pose = poseAt(ms, aimed);
    const [c, s] = [Math.cos(pose.yaw), Math.sin(pose.yaw)];
    expect(pose.x + pose.tipX * c + pose.tipZ * s).toBeCloseTo(aimed.aim.x, 3);
    expect(pose.z - pose.tipX * s + pose.tipZ * c).toBeCloseTo(aimed.aim.z, 3);
  });
});

describe('BirdMoves (MV-01)', () => {
  it('stands on the ground between its flights, its hops above it', () => {
    for (const act of visit.acts) {
      if (act.deed === 'arrive' || act.deed === 'leave') continue;
      for (const share of [0, 0.25, 0.5, 0.75]) {
        const { x, y, z } = poseAt(during(act, share));
        if (act.deed === 'hop')
          expect(y).toBeGreaterThan(
            Math.min(heightAt(act.x, act.z), heightAt(act.toX, act.toZ)) - 1,
          );
        else expect(y).toBeCloseTo(heightAt(x, z), 5);
      }
    }
  });

  it('touches the ground with its beak where the model says it pecks', () => {
    for (const act of acts('peck')) {
      const pose = poseAt(during(act, HITS.first));
      const [c, s] = [Math.cos(pose.yaw), Math.sin(pose.yaw)];
      expect(pose.reach).toBeCloseTo(1, 3);
      expect(pose.x + pose.tipX * c + pose.tipZ * s).toBeCloseTo(act.toX, 3);
      expect(pose.z - pose.tipX * s + pose.tipZ * c).toBeCloseTo(act.toZ, 3);
      expect(Math.abs(pose.y + pose.tipY - heightAt(act.toX, act.toZ))).toBeLessThan(1);
    }
  });

  it('never jumps from one place to another, nor from one act to the next', () => {
    const [step, of] = [10, moves()];
    const [last, now] = [standingPose(), standingPose()];
    of.poseAt(0, last);
    for (let ms = step; ms < visit.lengthMs; ms += step) {
      of.poseAt(ms, now);
      expect(Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z)).toBeLessThan(30);
      expect(Math.abs(now.lift - last.lift)).toBeLessThan(6);
      expect(Math.abs(now.pitch - last.pitch)).toBeLessThan(0.3);
      Object.assign(last, now);
    }
  });

  it('comes from far off and leaves for far off, and stands at ease in between', () => {
    const [first, end] = [poseAt(0), poseAt(visit.lengthMs - 1)];
    expect(first.y).toBeGreaterThan(300);
    expect(end.y).toBeGreaterThan(300);
    const look = acts('look')[0] as BirdAct;
    expect(Math.abs(poseAt(during(look, 0.5)).lift - STANDING.lift)).toBeLessThan(6);
  });

  it('neither circles nor beats its wings when the player asked for calm', () => {
    const calm = moves(true);
    const arrive = acts('arrive')[0] as BirdAct;
    const flaps = [0.1, 0.13, 0.17, 0.2].map((share) => poseAt(during(arrive, share), calm).flap);
    expect(new Set(flaps).size).toBe(1);
  });
});

describe('birdMoments (MV-01)', () => {
  it('has the sounds in order, two for every peck, within the visit', () => {
    const moments = birdMoments(visit);
    expect(moments.map(({ ms }) => ms)).toEqual(moments.map(({ ms }) => ms).sort((a, b) => a - b));
    expect(moments.filter(({ kind }) => kind === 'peck')).toHaveLength(acts('peck').length * 2);
    expect(moments.at(-1)?.ms).toBeLessThan(visit.lengthMs);
  });
});
