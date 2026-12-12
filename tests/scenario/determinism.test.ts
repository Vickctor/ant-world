import type { Command } from '@domain/sim/Command';
import type { SimSystem } from '@domain/sim/SimSystem';
import { ECONOMY_PERIOD_MS, NPC_PERIOD_MS } from '@domain/sim/timing';
import { describe, expect, it } from 'vitest';
import { createTestSimulation, wallAt } from '../support/testSimulation';

/**
 * Stand-ins for the real systems: they consume randomness the way NPCs and rules will
 * (the NPC one per run, the economy one in proportion to the biological time elapsed),
 * so the state hash depends on seed, timing and commands.
 */
function stubSystems(): SimSystem[] {
  return [
    {
      id: 'npc',
      periodMs: NPC_PERIOD_MS,
      update: (context) => {
        context.state.rng.stream('npc').float();
      },
    },
    {
      id: 'economy',
      periodMs: ECONOMY_PERIOD_MS,
      update: (context) => {
        const draws = Math.floor(context.dtBio / 60_000);
        const rng = context.state.rng.stream('economy');
        for (let i = 0; i < draws; i++) {
          rng.chance(0.5);
        }
      },
    },
  ];
}

type Script = ReadonlyMap<number, readonly Command[]>;

const SCRIPT: Script = new Map<number, readonly Command[]>([
  [120, [{ type: 'DebugSetBioScale', scale: 2_000 }]],
  [600, [{ type: 'DebugSetPhase', phase: 'relocation' }]],
  [
    900,
    [
      { type: 'DebugSetBioScale', scale: null },
      { type: 'DebugSetPhase', phase: 'established' },
    ],
  ],
]);

/** Plays `ticks` steps (20 ms each) and returns the state hash after every 100 steps. */
function play(seed: number, script: Script, ticks = 1_500): number[] {
  const { simulation } = createTestSimulation({ seed, phase: 'founding', systems: stubSystems() });
  const hashes: number[] = [];
  for (let tick = 1; tick <= ticks; tick++) {
    for (const command of script.get(tick) ?? []) {
      simulation.enqueue(command);
    }
    simulation.step(wallAt(tick));
    if (tick % 100 === 0) {
      hashes.push(simulation.stateHash());
    }
  }
  return hashes;
}

describe('determinism', () => {
  it('gives the same state hashes for the same seed and commands', () => {
    expect(play(2026, SCRIPT)).toEqual(play(2026, SCRIPT));
  });

  it('gives different hashes for a different seed', () => {
    expect(play(2026, SCRIPT).at(-1)).not.toBe(play(2027, SCRIPT).at(-1));
  });

  it('gives different hashes when a command arrives one step later', () => {
    const shifted: Script = new Map(
      [...SCRIPT].map(([tick, commands]) => [tick === 120 ? 121 : tick, commands]),
    );
    expect(play(2026, SCRIPT).at(-1)).not.toBe(play(2026, shifted).at(-1));
  });

  it('ignores rejected commands: they change no state', () => {
    const noisy: Script = new Map([
      ...SCRIPT,
      [
        300,
        [
          { type: 'DebugSetBioScale', scale: -5 },
          { type: 'DebugSetPhase', phase: 'founding' },
        ],
      ],
    ]);
    expect(play(2026, noisy)).toEqual(play(2026, SCRIPT));
  });
});
