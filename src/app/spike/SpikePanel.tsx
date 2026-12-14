import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '@ui/hooks/useViewModel';
import { formatDecimal, formatInteger, formatPrecise } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import { GRASS_LEVELS } from '@view3d/garden/grassLod';
import { SCENE_VIEWS } from '@view3d/scene/ViewSwitcher';
import type { ReactNode } from 'react';
import styles from './SpikePage.module.css';
import type { SpikeStatsViewModel } from './SpikeStatsPresenter';
import { GARDEN_CAMERAS, type GardenSpikeOptions, spikeQuery } from './spikeOptions';

export interface SpikePanelProps {
  readonly view: ViewModelSource<SpikeStatsViewModel>;
  readonly options: GardenSpikeOptions;
  readonly onToggleView: () => void;
}

/**
 * The measurement panel of `/?spike=garden`: setup, the view switch, scene size, timings and
 * variant links.
 */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: legacy (M2-02b, ADR-0033): split it when you next change it
export function SpikePanel({ view, options, onToggleView }: SpikePanelProps) {
  const vm = useViewModel(view);
  const backend =
    vm.backend === null
      ? t('debug.none')
      : vm.backend === vm.requestedBackend
        ? vm.backend
        : t('spike.fallback', { actual: vm.backend, requested: vm.requestedBackend });
  const triple = (a: number, b: number, c: number) =>
    t('units.milliseconds', {
      value: `${formatPrecise(a)} / ${formatPrecise(b)} / ${formatPrecise(c)}`,
    });

  return (
    <aside
      className={styles.panel}
      data-testid="spike-panel"
      data-status={vm.status}
      aria-label={t('spike.title')}
    >
      <h2 className={styles.title}>{t('spike.title')}</h2>
      {vm.status === 'loading' && <p>{t('spike.loading')}</p>}
      {vm.status === 'failed' && (
        <p className={styles.error}>{t('spike.failed', { message: vm.error ?? '' })}</p>
      )}

      <Group title={t('spike.setup')}>
        <Value label={t('spike.backend')} testId="spike-backend" value={backend} />
        <Value label={t('spike.ants')} value={formatInteger(vm.ants)} />
        <Value
          label={t('spike.outsideShare')}
          value={t('units.percent', { value: formatInteger(Math.round(vm.outsideShare * 100)) })}
        />
        <Value label={t('spike.grass')} value={t(`spike.grassLevel.${vm.grass}`)} />
        <Value label={t('spike.camera')} value={t(`spike.cameraPreset.${vm.camera}`)} />
      </Group>

      <Group title={t('spike.scene')}>
        <Value
          label={t('spike.view')}
          testId="spike-view"
          value={vm.view === 'garden' ? t('spike.viewGarden') : t('spike.viewSlice')}
        />
        <button
          type="button"
          className={styles.switch}
          data-testid="spike-switch-view"
          onClick={onToggleView}
        >
          {vm.view === 'garden' ? t('spike.toSlice') : t('spike.toGarden')}
        </button>
        <p className={styles.hint}>{t('spike.controls')}</p>
        <Value
          label={t('spike.grassTufts')}
          testId="spike-grass"
          raw={vm.grassVisible}
          value={`${formatInteger(vm.grassVisible)} / ${formatInteger(vm.grassTufts)}`}
        />
        <Value
          label={t('spike.triangles')}
          testId="spike-triangles"
          raw={vm.triangles}
          value={formatInteger(vm.triangles)}
        />
        <Value
          label={t('spike.drawCalls')}
          testId="spike-draw-calls"
          raw={vm.drawCalls}
          value={formatInteger(vm.drawCalls)}
        />
      </Group>

      <Group title={t('spike.model')}>
        <Value
          label={t('spike.antsWhere')}
          testId="spike-ants-where"
          raw={vm.antsOutside}
          value={`${formatInteger(vm.antsOutside)} / ${formatInteger(vm.antsInside)}`}
        />
        <Value
          label={t('spike.npcTick')}
          testId="spike-npc"
          raw={vm.npcMean}
          value={t('units.milliseconds', {
            value: `${formatPrecise(vm.npcMean)} / ${formatPrecise(vm.npcP99)}`,
          })}
        />
        <Value
          label={t('spike.fieldBuilds')}
          testId="spike-fields"
          raw={vm.fieldBuilds}
          value={formatInteger(vm.fieldBuilds)}
        />
        <Value
          label={t('spike.soilChunks')}
          testId="spike-soil"
          raw={vm.soilTriangles}
          value={`${formatInteger(vm.soilChunks)} / ${formatInteger(vm.soilTriangles)}`}
        />
        <Value
          label={t('spike.meshChunk')}
          testId="spike-mesh"
          raw={vm.meshChunks}
          value={
            vm.meshChunks > 0
              ? t('units.milliseconds', {
                  value: `${formatPrecise(vm.meshMean)} / ${formatPrecise(vm.meshMax)}`,
                })
              : t('debug.none')
          }
        />
        {vm.view === 'slice' && <p className={styles.hint}>{t('spike.digHint')}</p>}
      </Group>

      <Group title={t('spike.timing')}>
        <Value label={t('spike.fps')} raw={vm.fps} value={formatDecimal(vm.fps)} />
        <Value
          label={t('spike.cpu')}
          testId="spike-cpu"
          raw={vm.cpuP95}
          value={triple(vm.cpuP50, vm.cpuP95, vm.cpuP99)}
        />
        <Value
          label={t('spike.gpu')}
          testId="spike-gpu"
          raw={vm.gpuP95}
          value={
            vm.gpuSamples > 0 ? triple(vm.gpuP50, vm.gpuP95, vm.gpuP99) : t('spike.gpuMissing')
          }
        />
        <Value
          label={t('spike.hitches')}
          testId="spike-hitches"
          raw={vm.hitches}
          value={formatInteger(vm.hitches)}
        />
        <Value
          label={t('spike.frames')}
          testId="spike-frames"
          raw={vm.frames}
          value={formatInteger(vm.frames)}
        />
      </Group>

      <Group title={t('spike.variants')}>
        <Links
          options={options}
          pick={(o) => [300, 1_000].map((ants) => ({ ...o, ants }))}
          label={(o) => formatInteger(o.ants)}
        />
        <Links
          options={options}
          pick={(o) => [0, 0.5, 1].map((outside) => ({ ...o, outside }))}
          label={(o) =>
            t('spike.outsideVariant', { value: formatInteger(Math.round(o.outside * 100)) })
          }
        />
        <Links
          options={options}
          pick={(o) => (['webgpu', 'webgl2'] as const).map((b) => ({ ...o, backend: b }))}
          label={(o) => o.backend}
        />
        <Links
          options={options}
          pick={(o) => GRASS_LEVELS.map((grass) => ({ ...o, grass }))}
          label={(o) => t(`spike.grassLevel.${o.grass}`)}
        />
        <Links
          options={options}
          pick={(o) => GARDEN_CAMERAS.map((camera) => ({ ...o, camera }))}
          label={(o) => t(`spike.cameraPreset.${o.camera}`)}
        />
        <Links
          options={options}
          pick={(o) => SCENE_VIEWS.map((v) => ({ ...o, view: v }))}
          label={(o) => (o.view === 'garden' ? t('spike.viewGarden') : t('spike.viewSlice'))}
        />
      </Group>
    </aside>
  );
}

function Group({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section className={styles.group}>
      <h3 className={styles.groupTitle}>{title}</h3>
      {children}
    </section>
  );
}

function Value(props: {
  readonly label: string;
  readonly value: string;
  readonly testId?: string;
  readonly raw?: number;
}) {
  return (
    <div className={styles.value}>
      <span>{props.label}</span>
      <span data-testid={props.testId} data-value={props.raw}>
        {props.value}
      </span>
    </div>
  );
}

function Links(props: {
  readonly options: GardenSpikeOptions;
  readonly pick: (options: GardenSpikeOptions) => GardenSpikeOptions[];
  readonly label: (options: GardenSpikeOptions) => string;
}) {
  const current = spikeQuery(props.options);
  return (
    <div className={styles.links}>
      {props.pick(props.options).map((variant) => {
        const query = spikeQuery(variant);
        return (
          <a key={query} href={query} aria-current={query === current}>
            {props.label(variant)}
          </a>
        );
      })}
    </div>
  );
}
