import { FlightAnswers } from '@application/queries/FlightAnswers';
import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { FLIGHT_BALANCE } from '@content/balance/flight';
import { PREY_BALANCE } from '@content/balance/prey';
import { WEATHER_BALANCE } from '@content/balance/weather';
import type { EventSink } from '@domain/core/DomainEvent';
import { EntranceWatch } from '@domain/entrance/EntranceWatch';
import { AlateSystem } from '@domain/flight/AlateSystem';
import { flightCommandHandlers } from '@domain/flight/flightCommandHandlers';
import { FlightSky } from '@domain/flight/flightDay';
import { SwarmSystem } from '@domain/flight/SwarmSystem';
import { PREY_IDS_PER_SLOT } from '@domain/prey/PreyVisits';
import type { BroodDevelopment } from '@domain/rules/BroodDevelopment';
import type { SimState } from '@domain/sim/SimState';
import type { SimSystem } from '@domain/sim/SimSystem';
import type { Spot } from '@domain/squad/AntsAt';
import type { Calendar } from '@domain/time/Calendar';
import { CalendarDays } from '@domain/time/CalendarDays';
import type { PreyParts } from './preyParts';
import type { RestoredWorld } from './restoreWorld';

/** The squad that guards them stands this far from the way out (mm). */
const POST_MM = 45;
/** The spider starts this far off. */
const SPIDER_FROM_MM = 420;

export interface FlightParts {
  readonly systems: readonly SimSystem[];
  readonly commands: ReturnType<typeof flightCommandHandlers>;
  readonly answers: FlightAnswers;
}

/** The nuptial flight (M6): the winged ants' raising, their day, their flight, and the answers. */
export function flightParts(
  world: RestoredWorld,
  prey: PreyParts,
  calendar: Calendar,
  development: Pick<BroodDevelopment, 'report'>,
): FlightParts {
  const balance = FLIGHT_BALANCE;
  const watch = new EntranceWatch({
    chain: world.chain,
    awayMm: (x, z) => world.works.doors.awayMm(x, z),
    spiderNearMm: ENTRANCE_BALANCE.auto.spiderNearMm,
    gone: (one, now) => prey.motion.gone(one, now),
  });
  const sky = new FlightSky(balance, watch, WEATHER_BALANCE.slotMs);
  const { x, z } = world.ground.blueprint.entrance;
  const swarm = new SwarmSystem({
    ...{ balance, sky, watch },
    door: { x, z },
    callSpider: spiderCall(prey, new CalendarDays(calendar)),
    awayStepMs: PREY_BALANCE.awayStepMs,
  });
  const alates = new AlateSystem({
    ...{ needs: world.needs, balance },
    paceOf: () => development.report.warmth,
  });
  const post = { x: x + POST_MM, z };
  return {
    systems: [alates, swarm],
    commands: flightCommandHandlers(swarm, sky, balance),
    answers: new FlightAnswers({ ...{ balance, sky, swarm, post } }),
  };
}

/** The spider smells the crowd on the mound, as it does at a feast (M5-03b). */
function spiderCall({ visits }: PreyParts, days: CalendarDays) {
  return ({ prey: herd, clock }: SimState, door: Spot, events: EventSink): void => {
    const now = clock.worldMs;
    const today = days.dayOf(now);
    // One driven off or killed lately leaves the colony alone for a while (MS-11).
    if (!herd || (herd.spiderDay ?? 0) > today || herd.full) return;
    if (herd.items.some(({ kind }) => kind === 'spider')) return;
    const id = visits.slotOf(now) * PREY_IDS_PER_SLOT + PREY_IDS_PER_SLOT - 1;
    if (herd.byId(id)) return;
    herd.add(visits.callNear(id, 'spider', now, door, SPIDER_FROM_MM));
    herd.spiderDay = today;
    events.emit({ type: 'SpiderCame', id });
  };
}
