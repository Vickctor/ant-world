import type { FlightInfo } from '@application/flightInfo';
import { FlightPresenter } from '@application/presenters/FlightPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { describe, expect, it, vi } from 'vitest';

const RESULT: FlightInfo['results'][number] = {
  ...{ year: 2, worldMs: 5, queens: 10, males: 14, queensAway: 6 },
  ...{ lostGround: 2, lostAir: 2, signs: 3, stars: 2 },
};

const INFO: FlightInfo = {
  ...{ wanted: true, rearingTime: true, flownThisYear: false, alates: null, swarm: null },
  needs: {
    winters: { met: true, count: 1, goal: 1 },
    workers: { met: false, count: 80, goal: 100 },
    queen: { met: false, grownUp: false, strong: true },
    plenty: { met: false, hours: 3.7, goal: 12 },
    nursery: { met: false, chambers: 1, goal: 2, missing: ['queenCare'] },
  },
  day: { signs: { warm: true, humid: true, calm: false }, count: 2, stop: 'none' },
  ...{ guardSize: 10, post: { x: 45, z: 0 } },
  ...{ hardYears: [], results: [], unseen: false },
};
const READY = {
  ...INFO,
  alates: { queens: 10, males: 14, grown: 1 },
  day: { ...INFO.day, stop: null },
};

function presenter(info: FlightInfo | null, free = 20) {
  const send = vi.fn();
  const clock = { worldMs: 1_000 };
  const shown = { info };
  const answers: Record<string, () => unknown> = {
    Flight: () => shown.info,
    Time: () => clock,
    Squads: () => ({ free, squads: [] }),
  };
  const port = {
    query: ({ type }: { type: string }) => answers[type]?.(),
    send,
    on: () => vi.fn(),
  };
  const rules = { toldMs: 1_000, awayMs: 60_000, mostSquads: 3, offerSigns: 2 };
  const quiet = { busy: false, notesOn: true };
  const flight = new FlightPresenter(port as unknown as SimulationPort, rules, quiet);
  flight.refresh();
  return { flight, send, clock, shown, quiet, model: () => flight.getSnapshot() };
}

describe('FlightPresenter', () => {
  it('lists what the colony still needs', () => {
    const { page, card } = presenter(INFO).model();
    expect(page?.stage).toBe('preparing');
    expect(card).toBeNull();
    expect(page?.needs).toMatchObject([
      { id: 'winters', count: 1, goal: 1 },
      { id: 'workers', count: 80, goal: 100 },
      { id: 'queen', lacks: 'age' },
      { id: 'plenty', count: 3, goal: 12 },
      { id: 'nursery', upgrades: ['queenCare'] },
    ]);
  });

  it('asks for no winter where none is needed', () => {
    const needs = { ...INFO.needs, winters: { met: true, count: 0, goal: 0 } };
    const { page } = presenter({ ...INFO, needs }).model();
    expect(page?.needs.map(({ id }) => id)).not.toContain('winters');
  });

  it('tells each stage of the year', () => {
    const stage = (info: Partial<FlightInfo>) =>
      presenter({ ...INFO, ...info }).model().page?.stage;
    expect(stage({ rearingTime: false })).toBe('resting');
    const winters = { met: false, count: 0, goal: 1 };
    expect(stage({ needs: { ...INFO.needs, winters } })).toBe('resting');
    expect(stage({ wanted: false })).toBe('off');
    expect(stage({ alates: { queens: 1, males: 1, grown: 0.4 } })).toBe('growing');
    expect(stage(READY)).toBe('waiting');
    expect(stage({ flownThisYear: true })).toBe('flown');
  });

  it('offers a good day, and stays away for a while when put off', () => {
    const { flight, model, clock, send } = presenter(READY);
    expect(model().card).toMatchObject({ kind: 'ready', answers: ['start', 'guard'] });
    flight.answer('guard');
    const squad = { type: 'FormSquad', x: 45, z: 0, count: 10, foodId: null, preyId: null };
    expect(send).toHaveBeenCalledWith(squad);
    flight.answer('start');
    expect(send).toHaveBeenCalledWith({ type: 'StartFlight' });
    flight.dismiss();
    expect(model().card).toBeNull();
    clock.worldMs += 60_000;
    flight.refresh();
    expect(model().card).not.toBeNull();
  });

  it('offers no bad day, nor guards where none are free', () => {
    const bad = { ...READY.day, count: 1 };
    expect(presenter({ ...READY, day: bad }).model().card).toBeNull();
    expect(presenter(READY, 0).model().card?.answers).toEqual(['start']);
  });

  it('accounts for every queen while they fly', () => {
    const swarm = {
      ...{ passedMs: 300_000, wholeMs: 600_000, guarded: 0.5 },
      ...{ ground: 0.45, away: 0.35, lost: 0.2 },
    };
    const { course } = presenter({ ...READY, swarm }).model().card ?? {};
    expect(course).toEqual({ percent: 50, away: 4, lost: 2, ground: 4, guarded: 50 });
  });

  it('shows the flight that is over once nothing else asks', () => {
    const { flight, model, quiet, send } = presenter({ ...INFO, results: [RESULT], unseen: true });
    expect(model().over).toEqual(RESULT);
    flight.read();
    expect(send).toHaveBeenCalledWith({ type: 'SeeFlight' });
    quiet.busy = true;
    flight.refresh();
    expect(model().over).toBeNull();
  });

  it('shows nothing without a colony', () => {
    expect(presenter(null).model().page).toBeNull();
  });
});
