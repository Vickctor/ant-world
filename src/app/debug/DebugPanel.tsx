import {
  type DebugController,
  TIME_OF_DAY_PRESETS,
  type TimeOfDayPreset,
} from '@application/controllers/DebugController';
import { LOOP_SPEEDS } from '@application/loop/loopTiming';
import type {
  DebugViewModel,
  DebugViewModel as View,
} from '@application/presenters/DebugPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { BROOD_BALANCE } from '@content/balance/brood';
import { DEBUG_COLONY } from '@content/balance/colony';
import { TIME_BALANCE } from '@content/balance/time';
import { WASTE_BALANCE } from '@content/balance/waste';
import { WEATHER_KINDS } from '@domain/climate/Weather';
import type { BroodStage } from '@domain/colony/Brood';
import { GAME_PHASES } from '@domain/time/GamePhase';
import { FOOD_KINDS } from '@domain/world/FoodItem';
import { useViewModel } from '@ui/hooks/useViewModel';
import {
  formatClockTime,
  formatDecimal,
  formatDuration,
  formatHash,
  formatInteger,
  formatMinuteOfDay,
  formatMs,
  formatPrecise,
} from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import { type ReactNode, useState } from 'react';
import styles from './DebugPanel.module.css';
import { runSaveBench, type SaveBenchResult } from './saveBench';

/** Biological accelerator presets, up to the allowed maximum. */
const BIO_PRESETS = [100, 1_000, TIME_BALANCE.debug.maxBioScale] as const;
/** World accelerator presets (M1-05): a food slot every 10 s, or every second. */
const WORLD_PRESETS = [60, TIME_BALANCE.debug.maxWorldScale] as const;

export interface DebugPanelProps {
  readonly controller: DebugController;
  readonly view: ViewModelSource<DebugViewModel>;
  /** Starts a new game with this many workers (M1-11). */
  readonly onNewColony?: (workers: number) => void;
}

/** The `/?debug` panel: time controls, clocks, performance and state. */
export function DebugPanel({ controller, view, onNewColony }: DebugPanelProps) {
  const vm = useViewModel(view);
  return (
    <aside className={styles.panel} data-testid="debug-panel" aria-label={t('debug.title')}>
      <h2 className={styles.title}>{t('debug.title')}</h2>

      <Group title={t('debug.loop')}>
        <div className={styles.row}>
          <button
            type="button"
            data-testid="debug-pause"
            aria-pressed={vm.paused}
            onClick={() => controller.togglePause()}
          >
            {vm.paused ? t('debug.resume') : t('debug.pause')}
          </button>
          <button
            type="button"
            data-testid="debug-step"
            disabled={!vm.paused}
            onClick={() => controller.step()}
          >
            {t('debug.step')}
          </button>
        </div>
        <Choice label={t('debug.speed')}>
          {LOOP_SPEEDS.map((speed) => (
            <button
              key={speed}
              type="button"
              data-testid={`debug-speed-${speed}`}
              aria-pressed={vm.speed === speed}
              onClick={() => controller.setSpeed(speed)}
            >
              ×{speed}
            </button>
          ))}
        </Choice>
        <Choice label={t('debug.biology')}>
          <button
            type="button"
            data-testid="debug-bio-phase"
            aria-pressed={vm.bioScaleOverride === null}
            onClick={() => controller.setBioScale(null)}
          >
            {t('debug.phaseTempo')}
          </button>
          {BIO_PRESETS.map((scale) => (
            <button
              key={scale}
              type="button"
              data-testid={`debug-bio-${scale}`}
              aria-pressed={vm.bioScaleOverride === scale}
              onClick={() => controller.setBioScale(scale)}
            >
              ×{formatInteger(scale)}
            </button>
          ))}
        </Choice>
        <Choice label={t('debug.world')}>
          <button
            type="button"
            data-testid="debug-world-wall"
            aria-pressed={vm.worldScaleOverride === null}
            onClick={() => controller.setWorldScale(null)}
          >
            {t('debug.wallTempo')}
          </button>
          {WORLD_PRESETS.map((scale) => (
            <button
              key={scale}
              type="button"
              data-testid={`debug-world-${scale}`}
              aria-pressed={vm.worldScaleOverride === scale}
              onClick={() => controller.setWorldScale(scale)}
            >
              ×{formatInteger(scale)}
            </button>
          ))}
        </Choice>
        <Choice label={t('debug.phase')}>
          {GAME_PHASES.map((phase) => (
            <button
              key={phase}
              type="button"
              data-testid={`debug-phase-${phase}`}
              aria-pressed={vm.phase === phase}
              onClick={() => controller.setPhase(phase)}
            >
              {t(`phase.${phase}`)}
            </button>
          ))}
        </Choice>
      </Group>

      <Group title={t('debug.clocks')}>
        <Value label={t('debug.tick')} testId="debug-tick" raw={vm.tick}>
          {formatInteger(vm.tick)}
        </Value>
        <Value label={t('debug.simTime')} testId="debug-sim-ms" raw={vm.simMs}>
          {formatDuration(vm.simMs)}
        </Value>
        <Value label={t('debug.bioTime')} testId="debug-bio-ms" raw={vm.bioMs}>
          {formatDuration(vm.bioMs)} (×{formatInteger(vm.bioScale)})
        </Value>
        <Value label={t('debug.worldTime')} testId="debug-world-ms" raw={vm.worldMs}>
          {vm.worldAheadMs > 0
            ? t('debug.worldAhead', {
                time: formatClockTime(vm.worldMs),
                ahead: formatDuration(vm.worldAheadMs),
              })
            : formatClockTime(vm.worldMs)}
        </Value>
        {vm.food && (
          <Value label={t('debug.food')} testId="debug-food" raw={vm.food.count}>
            {t('debug.foodCount', {
              count: formatInteger(vm.food.count),
              spoiled: formatInteger(vm.food.spoiled),
            })}
          </Value>
        )}
      </Group>

      <Group title={t('debug.performance')}>
        <Value label={t('debug.fps')}>{formatDecimal(vm.fps)}</Value>
        <Value label={t('debug.frame')}>{formatMs(vm.frameMs)}</Value>
        <Value label={t('debug.simCost')}>{formatMs(vm.simCostMs)}</Value>
        <Value label={t('debug.simCostMax')}>{formatMs(vm.simCostMaxMs)}</Value>
        <Value label={t('debug.steps')}>{formatDecimal(vm.stepsPerFrame)}</Value>
      </Group>

      {vm.climate && (
        <ClimateGroup climate={vm.climate} onSet={(kind) => controller.setWeather(kind)} />
      )}
      {vm.day && <DayGroup day={vm.day} onSet={(preset) => controller.setTimeOfDay(preset)} />}
      {vm.colony && <ColonyGroup colony={vm.colony} onNewColony={onNewColony} />}
      {vm.brood && (
        <BroodGroup
          brood={vm.brood}
          onAdd={(stage) => controller.addBrood(stage, BROOD_BALANCE.debugAdd)}
        />
      )}
      {vm.labor && (
        <LaborGroup
          labor={vm.labor}
          aphids={vm.aphids}
          onDrop={(kind) => controller.dropFood(kind)}
          onAddWaste={() => controller.addWaste(WASTE_BALANCE.debugAddMg)}
        />
      )}
      <Group title={t('debug.state')}>
        <Value label={t('debug.seed')}>{vm.seed}</Value>
        <Value label={t('debug.hash')} testId="debug-hash">
          {formatHash(vm.stateHash)}
        </Value>
        <Value label={t('debug.gaps')} testId="debug-gaps" raw={vm.gapCount}>
          {vm.gapCount > 0
            ? `${formatInteger(vm.gapCount)} · ${formatDuration(vm.lastGapMs)}`
            : t('debug.none')}
        </Value>
        <Value label={t('debug.clockBack')} testId="debug-clock-back" raw={vm.clockBackCount}>
          {vm.clockBackCount > 0
            ? `${formatInteger(vm.clockBackCount)} · ${formatDuration(vm.lastClockBackMs)}`
            : t('debug.none')}
        </Value>
        <Value label={t('debug.clockAhead')} testId="debug-clock-ahead" raw={vm.clockOffsetMs}>
          {vm.clockOffsetMs > 0 ? formatDuration(vm.clockOffsetMs) : t('debug.none')}
        </Value>
        <Value label={t('debug.lastRejection')}>
          {vm.lastRejection ? t(`rejection.${vm.lastRejection}`) : t('debug.none')}
        </Value>
      </Group>

      {vm.save && <SaveGroup vm={vm} save={vm.save} onSave={() => controller.saveNow()} />}
    </aside>
  );
}

function ColonyGroup(props: {
  colony: NonNullable<View['colony']>;
  onNewColony: ((workers: number) => void) | undefined;
}) {
  const { queen, workers, outside } = props.colony;
  const onNewColony = props.onNewColony;
  return (
    <Group title={t('debug.colony')}>
      <Value label={t('debug.queen')} testId="debug-queen">
        {queen ?? t('debug.none')}
      </Value>
      <Value label={t('debug.workers')} testId="debug-workers" raw={workers.length}>
        {t('debug.workersOutside', {
          count: formatInteger(workers.length),
          outside: formatInteger(outside),
        })}
      </Value>
      <Value label={t('debug.names')}>
        <span className={styles.names} data-testid="debug-names">
          {workers.join(', ')}
        </span>
      </Value>
      {onNewColony && (
        <Choice label={t('debug.newColony')}>
          {DEBUG_COLONY.workerChoices.map((count) => (
            <button
              key={count}
              type="button"
              data-testid={`debug-new-colony-${count}`}
              onClick={() => onNewColony(count)}
            >
              {t('debug.newColonyButton', { count: formatInteger(count) })}
            </button>
          ))}
        </Choice>
      )}
    </Group>
  );
}

/** "12", or "12, átlag 1 p 4 mp" once the trips have an average. */
function tripsText(count: number, meanMs: number | null): string {
  return meanMs === null
    ? formatInteger(count)
    : t('debug.tripsMean', { count: formatInteger(count), mean: formatDuration(meanMs) });
}

function LaborGroup(props: {
  labor: NonNullable<View['labor']>;
  aphids: View['aphids'];
  onDrop: (kind: (typeof FOOD_KINDS)[number]) => void;
  onAddWaste: () => void;
}) {
  const { scouts, haulers, tenders, carrying, jobs, trips, meanTripMs } = props.labor;
  const { tendTrips, meanTendTripMs, cleaners, cleanTrips, meanCleanTripMs } = props.labor;
  const { wasteNestMg, wasteMiddenMg } = props.labor;
  const aphids = props.aphids;
  return (
    <Group title={t('debug.labor')}>
      <Value label={t('debug.laborOut')} testId="debug-labor" raw={haulers}>
        {t('debug.laborCounts', {
          scouts: formatInteger(scouts),
          haulers: formatInteger(haulers),
          tenders: formatInteger(tenders),
          cleaners: formatInteger(cleaners),
          carrying: formatInteger(carrying),
        })}
      </Value>
      <Value label={t('debug.jobs')} testId="debug-jobs" raw={jobs}>
        {formatInteger(jobs)}
      </Value>
      <Value label={t('debug.trips')} testId="debug-trips" raw={trips}>
        {tripsText(trips, meanTripMs)}
      </Value>
      <Value label={t('debug.tendTrips')} testId="debug-tend-trips" raw={tendTrips}>
        {tripsText(tendTrips, meanTendTripMs)}
      </Value>
      <Value label={t('debug.cleanTrips')} testId="debug-clean-trips" raw={cleanTrips}>
        {tripsText(cleanTrips, meanCleanTripMs)}
      </Value>
      <Value label={t('debug.waste')} testId="debug-waste" raw={wasteNestMg}>
        {t('debug.wasteAmounts', {
          nest: formatPrecise(wasteNestMg),
          midden: formatPrecise(wasteMiddenMg),
        })}
      </Value>
      {aphids && (
        <Value label={t('debug.aphids')} testId="debug-aphids" raw={aphids.count}>
          {t(aphids.known > 0 ? 'debug.aphidsKnown' : 'debug.aphidsUnknown', {
            count: formatInteger(aphids.count),
            honeydew: formatPrecise(aphids.honeydewMg),
          })}
        </Value>
      )}
      <Choice label={t('debug.dropFood')}>
        {FOOD_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            data-testid={`debug-drop-${kind}`}
            onClick={() => props.onDrop(kind)}
          >
            {t(`debug.foodKind.${kind}`)}
          </button>
        ))}
      </Choice>
      <Choice label={t('debug.addWaste')}>
        <button type="button" data-testid="debug-add-waste" onClick={props.onAddWaste}>
          {t('debug.addWasteButton', { mg: formatInteger(WASTE_BALANCE.debugAddMg) })}
        </button>
      </Choice>
    </Group>
  );
}

/** The young and the queen's laying (M2-01); eggs or pupae can be added to watch them hatch. */
function BroodGroup(props: {
  brood: NonNullable<View['brood']>;
  onAdd: (stage: BroodStage) => void;
}) {
  const { brood } = props;
  return (
    <Group title={t('debug.brood')}>
      <Value
        label={t('debug.broodNow')}
        testId="debug-brood"
        raw={brood.eggs + brood.larvae + brood.pupae}
      >
        {t('debug.broodValue', {
          eggs: formatInteger(brood.eggs),
          larvae: formatInteger(brood.larvae),
          pupae: formatInteger(brood.pupae),
        })}
      </Value>
      <Value label={t('debug.broodAnts')} testId="debug-brood-ants" raw={brood.ants}>
        {t('debug.broodAntsValue', {
          ants: formatInteger(brood.ants),
          max: formatInteger(brood.maxAnts),
        })}
      </Value>
      <Value label={t('debug.laying')} testId="debug-laying" raw={brood.perDay}>
        {t('debug.layingValue', { perDay: formatDecimal(brood.perDay) })}
      </Value>
      <Value label={t('debug.layingFactors')} testId="debug-laying-factors">
        {brood.factors
          .map((f) =>
            t('debug.layingFactor', {
              name: t(`debug.layingFactorName.${f.key}`),
              value: f.key === 'size' ? formatDecimal(f.value) : formatPrecise(f.value),
            }),
          )
          .join(' · ')}
      </Value>
      <Value label={t('debug.broodGrowth')} testId="debug-brood-growth">
        {t('debug.broodGrowthValue', {
          warmth: formatPrecise(brood.warmth),
          fed: formatInteger(brood.fed * 100),
        })}
      </Value>
      <Value label={t('debug.nurses')} testId="debug-nurses" raw={brood.nurses}>
        {t('debug.nursesValue', {
          nurses: formatInteger(brood.nurses),
          wanted: formatInteger(brood.nursesWanted),
          care: formatInteger(brood.care * 100),
        })}
      </Value>
      <Value label={t('debug.broodChambers')} testId="debug-brood-chambers">
        {brood.chambers
          .map((chamber) =>
            t('debug.broodChamber', {
              depth: formatInteger(chamber.depthMm),
              moisture: chamber.moisture === null ? '–' : formatPrecise(chamber.moisture),
              sites:
                chamber.sites.length > 0
                  ? chamber.sites.map((stage) => t(`debug.broodSite.${stage}`)).join(', ')
                  : t('debug.broodSiteNone'),
              young: formatInteger(chamber.young),
            }),
          )
          .join(' | ')}
      </Value>
      <Choice label={t('debug.addBrood')}>
        {(['egg', 'larva', 'pupa'] as const).map((stage) => (
          <button
            key={stage}
            type="button"
            data-testid={`debug-add-${stage}`}
            onClick={() => props.onAdd(stage)}
          >
            {t(`debug.addBroodStage.${stage}`, { count: formatInteger(BROOD_BALANCE.debugAdd) })}
          </button>
        ))}
      </Choice>
    </Group>
  );
}

/** The time of day (M1-12): it can be held at dawn, morning, noon, dusk or midnight. */
function DayGroup(props: {
  day: NonNullable<View['day']>;
  onSet: (preset: TimeOfDayPreset | null) => void;
}) {
  const { day } = props;
  const time = formatMinuteOfDay(day.minute);
  const phase = t(`debug.dayPhase.${day.phase}`);
  const dew = formatPrecise(day.dew);
  const share = formatInteger(day.outsideShare * 100);
  return (
    <Group title={t('debug.day')}>
      <Value label={t('debug.dayNow')} testId="debug-day" raw={day.minute}>
        <span data-phase={day.phase}>
          {t(day.held ? 'debug.dayHeld' : 'debug.dayValue', { time, phase })}
        </span>
      </Value>
      <Value label={t('debug.dayEffects')} testId="debug-day-effects">
        {day.follow
          ? t(day.middayRest ? 'debug.dayEffectsRest' : 'debug.dayEffectsValue', { dew, share })
          : t('debug.dayFollowOff', { dew })}
      </Value>
      <Choice label={t('debug.setTimeOfDay')}>
        <button
          type="button"
          data-testid="debug-time-real"
          aria-pressed={!day.held}
          onClick={() => props.onSet(null)}
        >
          {t('debug.timeOfDay.real')}
        </button>
        {TIME_OF_DAY_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            data-testid={`debug-time-${preset}`}
            onClick={() => props.onSet(preset)}
          >
            {t(`debug.timeOfDay.${preset}`)}
          </button>
        ))}
      </Choice>
    </Group>
  );
}

/** The weather and the soil (M1-09); the weather can be held at any kind. */
function ClimateGroup(props: {
  climate: NonNullable<View['climate']>;
  onSet: (kind: (typeof WEATHER_KINDS)[number] | null) => void;
}) {
  const { climate } = props;
  const name = t(`weather.kind.${climate.kind}`);
  return (
    <Group title={t('debug.weather')}>
      <Value label={t('debug.weatherNow')} testId="debug-weather">
        <span data-kind={climate.kind}>
          {climate.forced ? t('debug.weatherForced', { kind: name }) : name}
        </span>
      </Value>
      <Value label={t('debug.groundMoisture')} testId="debug-ground-moisture" raw={climate.ground}>
        {formatPrecise(climate.ground)}
      </Value>
      <Value label={t('debug.chamberMoisture')} testId="debug-chamber-moisture" raw={climate.brood}>
        {t('debug.moistureValue', {
          brood: formatPrecise(climate.brood),
          store: formatPrecise(climate.store),
        })}
      </Value>
      <Choice label={t('debug.setWeather')}>
        <button
          type="button"
          data-testid="debug-weather-auto"
          aria-pressed={climate.forced === null}
          onClick={() => props.onSet(null)}
        >
          {t('debug.weatherAuto')}
        </button>
        {WEATHER_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            data-testid={`debug-weather-${kind}`}
            aria-pressed={climate.forced === kind}
            onClick={() => props.onSet(kind)}
          >
            {t(`weather.kind.${kind}`)}
          </button>
        ))}
      </Choice>
    </Group>
  );
}

function SaveGroup(props: { vm: View; save: NonNullable<View['save']>; onSave: () => void }) {
  const { vm, save } = props;
  const start = vm.start;
  const loadMs = formatMs(start.loadMs);
  return (
    <Group title={t('debug.save')}>
      <Value label={t('debug.started')} testId="debug-started" raw={start.copy}>
        {start.source === 'new'
          ? t('debug.startedNew')
          : start.copy === 0
            ? t('debug.startedSave', { ms: loadMs })
            : t('debug.startedCopy', { copy: start.copy, ms: loadMs })}
      </Value>
      <Value label={t('debug.loadedState')} testId="debug-loaded-tick" raw={start.tick}>
        <span data-testid="debug-loaded-hash" data-value={start.hash}>
          {t('debug.tickAndHash', {
            tick: formatInteger(start.tick),
            hash: formatHash(start.hash),
          })}
        </span>
      </Value>
      <Value label={t('debug.lastSave')} testId="debug-save-tick" raw={save.tick}>
        <span data-testid="debug-save-hash" data-value={save.hash}>
          {save.count > 0
            ? t('debug.tickAndHash', {
                tick: formatInteger(save.tick),
                hash: formatHash(save.hash),
              })
            : t('debug.notYet')}
        </span>
      </Value>
      <Value label={t('debug.saveCost')}>
        {save.count > 0
          ? `${formatMs(save.snapshotMs)} / ${formatMs(save.writeMs)}`
          : t('debug.none')}
      </Value>
      <Value label={t('debug.saveSize')}>
        {save.count > 0
          ? t('debug.kilobytes', { value: formatDecimal(save.bytes / 1024) })
          : t('debug.none')}
      </Value>
      <Value label={t('debug.saveFailures')} testId="debug-save-failures" raw={save.failures}>
        {formatInteger(save.failures)}
      </Value>
      <div className={styles.row}>
        <button type="button" data-testid="debug-save-now" onClick={props.onSave}>
          {t('debug.saveNow')}
        </button>
      </div>
      <SaveBench />
    </Group>
  );
}

type BenchState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'running' }
  | { readonly kind: 'done'; readonly result: SaveBenchResult }
  | { readonly kind: 'failed'; readonly message: string };

/** The full-size save measurement (M0-11), on demand. */
function SaveBench() {
  const [state, setState] = useState<BenchState>({ kind: 'idle' });
  const run = () => {
    setState({ kind: 'running' });
    runSaveBench().then(
      (result) => setState({ kind: 'done', result }),
      (error: unknown) => setState({ kind: 'failed', message: String(error) }),
    );
  };
  const kb = (bytes: number) => t('debug.kilobytes', { value: formatInteger(bytes / 1024) });
  return (
    <div className={styles.bench} data-testid="debug-bench">
      <div className={styles.row}>
        <span className={styles.label}>{t('debug.bench')}</span>
        <button
          type="button"
          data-testid="debug-bench-run"
          disabled={state.kind === 'running'}
          onClick={run}
        >
          {state.kind === 'running' ? t('debug.benchRunning') : t('debug.benchRun')}
        </button>
      </div>
      {state.kind === 'failed' && <p>{t('debug.benchFailed', { message: state.message })}</p>}
      {state.kind === 'done' && (
        <>
          <Value
            label={t('debug.benchPayload')}
            testId="debug-bench-bytes"
            raw={state.result.rawBytes}
          >
            {kb(state.result.rawBytes)} / {kb(state.result.fileBytes)}
          </Value>
          <Value
            label={t('debug.benchSnapshot')}
            testId="debug-bench-snapshot"
            raw={state.result.snapshotMs}
          >
            {formatMs(state.result.snapshotMs)}
          </Value>
          <Value label={t('debug.benchChecksum')}>{formatMs(state.result.checksumMs)}</Value>
          <Value
            label={t('debug.benchWrite')}
            testId="debug-bench-write"
            raw={state.result.writeMs}
          >
            {formatMs(state.result.writeMs)}
          </Value>
          <Value label={t('debug.benchRead')}>{formatMs(state.result.readMs)}</Value>
          <Value label={t('debug.benchFile')}>
            {formatMs(state.result.fileWriteMs)} / {formatMs(state.result.fileReadMs)}
          </Value>
          <p className={styles.note}>{t('debug.medianOf', { runs: state.result.runs })}</p>
        </>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.group}>
      <h3 className={styles.groupTitle}>{title}</h3>
      {children}
    </section>
  );
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className={styles.choice}>
      <legend>{label}</legend>
      <div className={styles.row}>{children}</div>
    </fieldset>
  );
}

function Value(props: { label: string; testId?: string; raw?: number; children: ReactNode }) {
  return (
    <div className={styles.value}>
      <span className={styles.label}>{props.label}</span>
      <span data-testid={props.testId} data-value={props.raw}>
        {props.children}
      </span>
    </div>
  );
}
