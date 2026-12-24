import type { TrailController } from '@application/controllers/TrailController';
import type { TrailCard, TrailsViewModel } from '@application/presenters/TrailPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import { PanelActions, PanelCard } from './console/PanelCard';
import { PromptCard } from './console/PromptCard';
import styles from './SquadPanel.module.css';

export interface TrailSectionProps {
  readonly trails: ViewModelSource<TrailsViewModel>;
  readonly controller: TrailController;
}

/** The trails' news in the top right corner (MS-06, ADR-0070; ADR-0105). */
export function TrailNews({ trails }: Pick<TrailSectionProps, 'trails'>) {
  const model = useViewModel(trails);
  if (!model.available) return null;
  return <News model={model} />;
}

/** The drawing tool's prompt in the console's selection panel while „Új út” is armed. */
export function TrailPrompt({ trails, controller }: TrailSectionProps) {
  const model = useViewModel(trails);
  if (!model.available || !model.armed) return null;
  return (
    <PromptCard
      icon="trail"
      title={t('layout.cmd.newTrail')}
      text={t('trails.armed')}
      warning={model.free ? null : { text: t('trails.none') }}
      testId="trail-armed"
      onCancel={() => controller.putAway()}
      cancelTestId="trail-cancel"
    />
  );
}

/** One trail in the console's selection panel, picked on the mound (ADR-0105). */
export function TrailItem({
  trails,
  controller,
  slot,
}: TrailSectionProps & { slot: number | null }) {
  const model = useViewModel(trails);
  const trail = model.available ? model.trails.find((one) => one.slot === slot) : undefined;
  if (!trail) return null;
  return (
    <Trail
      trail={trail}
      onClear={() => controller.clear(trail.slot)}
      onCover={() => controller.cover(trail.slot)}
    />
  );
}

const nameOf = (slot: number) => t('trails.name', { slot: formatInteger(slot) });

/** A trail: where it leads, and how strong it is. */
function Trail({
  trail,
  onClear,
  onCover,
}: {
  trail: TrailCard;
  onClear: () => void;
  onCover: () => void;
}) {
  const { slot, target, state, percent } = trail;
  const name = nameOf(slot);
  const laid = state !== 'waiting' && state !== 'laying';
  const doing = t(`trails.state.${state}`, { percent: formatInteger(percent) });
  return (
    <PanelCard
      title={name}
      colour="trail"
      testId={`trail-${slot}`}
      data={{ 'data-state': state, 'data-target': target }}
    >
      <p className={styles.line}>{doing}</p>
      <p className={styles.line}>{t(`trails.to.${target}`)}</p>
      {laid && (
        <meter
          className={styles.strength}
          min={0}
          max={100}
          value={percent}
          aria-label={t('trails.strength')}
        />
      )}
      <RoofLine trail={trail} />
      <PanelActions>
        {trail.roof === 'open' && (
          <button
            type="button"
            className={styles.plain}
            title={t('trails.roof.hint')}
            data-testid={`trail-cover-${slot}`}
            onClick={onCover}
          >
            {t('trails.roof.build')}
          </button>
        )}
        <button
          type="button"
          className={styles.plain}
          aria-label={`${name}: ${t('trails.clear')}`}
          data-testid={`trail-clear-${slot}`}
          onClick={onClear}
        >
          {t('trails.clear')}
        </button>
      </PanelActions>
    </PanelCard>
  );
}

/** Its roof of soil, while one is built or stands (M8-02). */
function RoofLine({ trail: { roof, roofPercent } }: { trail: TrailCard }) {
  if (roof === 'none' || roof === 'open') return null;
  return (
    <p className={styles.line} data-testid="trail-roof" data-roof={roof}>
      {t(`trails.roof.${roof}`, { percent: formatInteger(roofPercent) })}
    </p>
  );
}

function News({ model: { news, rejection } }: { model: TrailsViewModel }) {
  if (rejection !== null) {
    return (
      <EventStrip
        summary={t('trails.rejected', { reason: t(`rejection.${rejection}`) })}
        testId="trail-rejected"
      />
    );
  }
  if (news === null || news.kind === 'cleared') return null;
  return (
    <EventStrip
      summary={t(`trails.news.${news.kind}`, { name: nameOf(news.slot) })}
      testId="trail-news"
      data={{ 'data-kind': news.kind }}
    />
  );
}
