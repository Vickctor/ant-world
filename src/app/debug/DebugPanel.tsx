import type { AwayDebugController } from '@application/controllers/AwayDebugController';
import type { DebugController } from '@application/controllers/DebugController';
import type { SightingController } from '@application/controllers/SightingController';
import type { AwayDebugViewModel } from '@application/presenters/AwayDebugPresenter';
import type { DebugViewModel } from '@application/presenters/DebugPresenter';
import type { LossesDebugViewModel } from '@application/presenters/LossesDebugPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { BROOD_BALANCE } from '@content/balance/brood';
import { LABOR_BALANCE } from '@content/balance/labor';
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { WASTE_BALANCE } from '@content/balance/waste';
import { useViewModel } from '@ui/hooks/useViewModel';
import { t } from '@ui/i18n/t';
import type { AntEye } from '../scene/AntEye';
import type { FrameCost } from '../scene/GamePicture';
import { AntEyeGroup } from './AntEyeGroup';
import { AwayGroup } from './AwayGroup';
import { type BeastDebug, BeastGroup } from './BeastGroup';
import { BroodGroup } from './BroodGroup';
import { ColonyGroup, LaborGroup } from './ColonyGroups';
import styles from './DebugPanel.module.css';
import { FlightGroup } from './FlightGroup';
import { LoopGroup } from './LoopGroup';
import { LossesGroup } from './LossesGroup';
import { PictureGroup } from './PictureGroup';
import { SaveGroup } from './SaveGroup';
import { SeasonGroup } from './SeasonGroup';
import { SmallLifeGroup } from './SmallLifeGroup';
import { ClocksGroup, PerformanceGroup, StateGroup } from './StateGroups';
import { WinterGroup } from './WinterGroup';
import { ClimateGroup, DayGroup } from './WorldGroups';

export interface DebugPanelProps {
  readonly controller: DebugController;
  readonly view: ViewModelSource<DebugViewModel>;
  /** Hunger, thirst and the dead (M2-03). */
  readonly losses?: ViewModelSource<LossesDebugViewModel>;
  /** Starts a new game with this many workers (M1-11). */
  readonly onNewColony?: (workers: number) => void;
  /** The absences (M2-05). */
  readonly away?: {
    readonly presenter: ViewModelSource<AwayDebugViewModel>;
    readonly controller: AwayDebugController;
  };
  /** What drawing a frame costs (MR-01). */
  readonly frameCost?: () => FrameCost;
  /** The ant's-eye camera (M9-01). */
  readonly antEye?: () => AntEye | null;
  /** The small animals (MV-03). */
  readonly sighting?: SightingController;
  /** The beasts the ants have to do with (MV-04). */
  readonly beasts?: BeastDebug;
}

/** The `/?debug` panel: time controls, clocks, performance and state. */
export function DebugPanel(props: DebugPanelProps) {
  const { controller, view, losses, onNewColony, away, frameCost, antEye, sighting, beasts } =
    props;
  const vm = useViewModel(view);
  return (
    <aside className={styles.panel} data-testid="debug-panel" aria-label={t('debug.title')}>
      <h2 className={styles.title}>{t('debug.title')}</h2>
      <LoopGroup controller={controller} vm={vm} />
      <ClocksGroup vm={vm} />
      {away && <AwayGroup view={away.presenter} controller={away.controller} />}
      <PerformanceGroup vm={vm} />
      {frameCost && <PictureGroup read={frameCost} />}
      {antEye && <AntEyeGroup eye={antEye} />}
      {sighting && <SmallLifeGroup sighting={sighting} />}
      {beasts && <BeastGroup beasts={beasts} controller={controller} />}
      {vm.climate && (
        <ClimateGroup
          climate={vm.climate}
          onSet={(kind) => controller.setWeather(kind)}
          onStorm={() => controller.callCloudburst()}
          onFeast={() => controller.callFeast()}
          onWeb={() => controller.spinWeb()}
          onBird={(hungry) => controller.callBird(hungry)}
          onWilds={() => controller.findWilds()}
        />
      )}
      {vm.day && <DayGroup day={vm.day} onSet={(preset) => controller.setTimeOfDay(preset)} />}
      {vm.season && (
        <SeasonGroup season={vm.season} onSet={(season) => controller.setDate(season)} />
      )}
      <FlightGroup controller={controller} />
      {vm.colony && <ColonyGroup colony={vm.colony} onNewColony={onNewColony} />}
      {vm.brood && (
        <BroodGroup
          brood={vm.brood}
          onAdd={(stage) => controller.addBrood(stage, BROOD_BALANCE.debugAdd)}
        />
      )}
      {losses && (
        <LossesGroup
          view={losses}
          onEmptyStores={() => controller.emptyStores()}
          onLoseQueen={() => controller.loseQueen()}
          onAge={(antId, days) => controller.ageAnt(antId, days)}
        />
      )}
      {vm.labor && (
        <LaborGroup
          labor={vm.labor}
          aphids={vm.aphids}
          onDrop={(kind) => controller.dropFood(kind)}
          onCallPrey={(kind) => controller.callPrey(kind)}
          onSeeGarden={() => controller.seeGarden()}
          onAddWaste={() => controller.addWaste(WASTE_BALANCE.debugAddMg)}
          onAddSoil={() => controller.addSoil(LABOR_BALANCE.dig.mound.debugPellets)}
          onAddPoints={() => controller.addPoints(UPGRADE_BALANCE.debugPoints)}
          onGrowUp={() => controller.growUp()}
        />
      )}
      {vm.labor && (
        <WinterGroup
          onSpell={(kind) => controller.winterSpell(kind)}
          onMould={(mg) => controller.addMould(mg)}
        />
      )}
      <StateGroup vm={vm} />
      {vm.save && <SaveGroup vm={vm} save={vm.save} onSave={() => controller.saveNow()} />}
    </aside>
  );
}
