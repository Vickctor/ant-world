import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '@ui/hooks/useViewModel';
import { formatDecimal, formatInteger, formatPrecise } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import type { ReactNode } from 'react';
import styles from './SpikePage.module.css';
import type { SpikeStatsViewModel } from './SpikeStatsPresenter';
import { type CrowdSpikeOptions, spikeQuery } from './spikeOptions';

export interface SpikePanelProps {
  readonly view: ViewModelSource<SpikeStatsViewModel>;
  readonly options: CrowdSpikeOptions;
}

/** The measurement panel of `/?spike=crowd`: setup, scene size, timings, variant links. */
export function SpikePanel({ view, options }: SpikePanelProps) {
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
        <Value
          label={t('spike.host')}
          value={vm.host === 'r3f' ? t('spike.hostR3f') : t('spike.hostPlain')}
        />
        <Value label={t('spike.ants')} value={formatInteger(vm.ants)} />
        <Value label={t('spike.soil')} value={formatInteger(vm.soilTriangles)} />
      </Group>

      <Group title={t('spike.scene')}>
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
          pick={(o) => (['webgpu', 'webgl2'] as const).map((b) => ({ ...o, backend: b }))}
          label={(o) => o.backend}
        />
        <Links
          options={options}
          pick={(o) => (['plain', 'r3f'] as const).map((host) => ({ ...o, host }))}
          label={(o) => (o.host === 'r3f' ? t('spike.hostR3f') : t('spike.hostPlain'))}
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
  readonly options: CrowdSpikeOptions;
  readonly pick: (options: CrowdSpikeOptions) => CrowdSpikeOptions[];
  readonly label: (options: CrowdSpikeOptions) => string;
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
