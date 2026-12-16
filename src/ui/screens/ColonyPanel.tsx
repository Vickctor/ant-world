import type { ColonyController } from '@application/controllers/ColonyController';
import type {
  DirectivesViewModel,
  ShiftRow,
  WorkShareRow,
} from '@application/presenters/DirectivesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ShareKind } from '@domain/labor/WorkKind';
import type { ShareTable } from '@domain/labor/WorkShares';
import type { MarkKind } from '@domain/world/MarkRegistry';
import { useEffect, useState } from 'react';
import { BottomSheet } from '../components/BottomSheet';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger, formatRoughDuration } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './ColonyPanel.module.css';
import { DigSection, type DigSectionProps } from './DigSection';

export interface ColonyPanelProps {
  readonly panel: ViewModelSource<DirectivesViewModel>;
  readonly controller: ColonyController;
  /** Digging the marked places of the slice (M3-01); omitted where nothing is dug. */
  readonly dig?: Omit<DigSectionProps, 'idle'>;
}

/**
 * A slider moves in steps of this many percent (the arrow keys too; Page Up and Down by ten).
 * Whole percent: with six kinds the others move in proportion and leave any whole number,
 * which a coarser slider would show rounded (M1-10).
 */
const SHARE_STEP = 1;
const TOOLS: readonly MarkKind[] = ['gather', 'avoid'];

/**
 * The colony's directives (M1-08, ADR-0026), a page rising from the lower left edge (ADR-0047): how the whole
 * colony's workers are split (M2-07f, ADR-0046), with where they are and how many do each now, a decision note's shift while it
 * runs (M2-06b), and the marks on the garden. A tool button arms the next click on the garden
 * to place a mark; Esc puts it away.
 */
export function ColonyPanel({ panel: source, controller, dig }: ColonyPanelProps) {
  const model = useViewModel(source);
  const [open, setOpen] = useState(false);
  const { tool } = model;
  useEffect(() => {
    if (!tool) return;
    // Before the ant card's own Esc: the tool goes first.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      controller.arm(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [tool, controller]);
  if (!model.available) return null;
  const toggle = () => {
    if (open) {
      controller.arm(null);
      dig?.controller.arm(null);
    }
    setOpen(!open);
  };
  return (
    <BottomSheet
      title={t('directives.shares')}
      open={open}
      onToggle={toggle}
      hint={t('directives.openHint')}
      marked={model.shift !== null}
      width="narrow"
      label={t('directives.label')}
      tabTestId="colony-panel-open"
    >
      <div className={styles.panel} data-testid="colony-panel">
        <p className={styles.crew} data-testid="directives-crew" title={t('directives.crewHint')}>
          {t('directives.crew', {
            workers: formatInteger(model.crew.workers),
            outside: formatInteger(model.crew.outside),
            nurses: formatInteger(model.crew.nurses),
            resting: formatInteger(model.crew.resting),
          })}
        </p>
        {model.help && (
          <p className={styles.help} role="status" data-testid="colony-panel-help">
            {t(`directives.help.${model.help}`)}
          </p>
        )}
        <p className={styles.hint}>{t('directives.sharesHint')}</p>
        <Shares model={model} controller={controller} />
        {model.shift && <ShiftLine shift={model.shift} />}
        {model.filling && (
          <p className={styles.filling} data-testid="colony-panel-filling">
            {t(`directives.filling.${model.filling}`)}
          </p>
        )}
        {dig && <DigSection {...dig} idle={model.shares?.dig === 0} />}
        <Marks model={model} controller={controller} />
      </div>
    </BottomSheet>
  );
}

/** A decision note's answer at work (M2-06b): what it does, and how long at most. */
function ShiftLine({ shift }: { shift: ShiftRow }) {
  return (
    <p className={styles.shift} role="status" data-testid="colony-panel-shift">
      {t(`directives.shift.${shift.option}`)}{' '}
      {t('directives.shiftLeft', { time: formatRoughDuration(shift.leftMinutes) })}
    </p>
  );
}

/** The marks on the garden: the two tools, the armed one's hint, the list. */
function Marks({
  model,
  controller,
}: {
  model: DirectivesViewModel;
  controller: ColonyController;
}) {
  const { tool } = model;
  return (
    <>
      <h2 className={styles.heading}>{t('directives.marks')}</h2>
      <div className={styles.tools}>
        {TOOLS.map((kind) => (
          <button
            key={kind}
            type="button"
            className={styles.tool}
            data-kind={kind}
            aria-pressed={tool === kind}
            data-testid={`mark-tool-${kind}`}
            disabled={tool !== kind && model.marks.length >= model.maxMarks}
            onClick={() => controller.arm(tool === kind ? null : kind)}
          >
            {t(`directives.tool.${kind}`)}
          </button>
        ))}
      </div>
      {tool && (
        <p className={styles.armed} role="status">
          {t(`directives.toolHint.${tool}`)}{' '}
          <button type="button" className={styles.link} onClick={() => controller.arm(null)}>
            {t('directives.cancel')}
          </button>
        </p>
      )}
      {model.rejection && (
        <p className={styles.rejected} role="status" data-testid="colony-panel-rejection">
          {t('directives.rejected', { reason: t(`rejection.${model.rejection}`) })}
        </p>
      )}
      <MarkList model={model} controller={controller} />
    </>
  );
}

function MarkList({
  model,
  controller,
}: {
  model: DirectivesViewModel;
  controller: ColonyController;
}) {
  if (model.marks.length === 0) return <p className={styles.hint}>{t('directives.noMarks')}</p>;
  return (
    <>
      <ol className={styles.marks} data-testid="colony-panel-marks">
        {model.marks.map((mark) => (
          <li key={mark.id} className={styles.mark} data-kind={mark.kind}>
            <span>{t(`directives.kind.${mark.kind}`)}</span>
            <button
              type="button"
              className={styles.link}
              title={t('directives.clearHint')}
              onClick={() => controller.clearMark(mark.id)}
            >
              {t('directives.clear')}
            </button>
          </li>
        ))}
      </ol>
      {model.marks.length >= model.maxMarks && (
        <p className={styles.hint}>{t('directives.limit', { count: model.maxMarks })}</p>
      )}
    </>
  );
}

/**
 * The sliders. While one is dragged the panel shows the split it asked for, until the model's
 * split catches up (the next tick).
 */
function Shares({
  model,
  controller,
}: {
  model: DirectivesViewModel;
  controller: ColonyController;
}) {
  const [asked, setAsked] = useState<ShareTable | null>(null);
  const shares = model.shares;
  useEffect(() => {
    if (asked && shares && sameShares(asked, shares)) setAsked(null);
  }, [asked, shares]);
  if (!shares) return null;
  const shown = asked ?? shares;
  const row = (r: WorkShareRow) => (
    <ShareSlider
      key={r.kind}
      row={r}
      percent={shown[r.kind]}
      onChange={(percent) => setAsked(controller.setShare(shown, r.kind, percent))}
    />
  );
  return (
    <>
      <h3 className={styles.group}>{t('directives.group.outside')}</h3>
      <ul className={styles.works}>{model.works.filter((r) => isOutside(r.kind)).map(row)}</ul>
      <h3 className={styles.group}>{t('directives.group.inside')}</h3>
      <ul className={styles.works}>{model.works.filter((r) => !isOutside(r.kind)).map(row)}</ul>
    </>
  );
}

function isOutside(kind: ShareKind): boolean {
  return kind !== 'nurse' && kind !== 'reserve';
}

/** One kind's slider, its percent and how many ants do it now. */
function ShareSlider({
  row,
  percent,
  onChange,
}: {
  row: WorkShareRow;
  percent: number;
  onChange: (percent: number) => void;
}) {
  const id = `work-share-${row.kind}`;
  return (
    <li className={styles.work} title={t(`directives.workHint.${row.kind}`)}>
      <label htmlFor={id} className={styles.workLabel}>
        {t(`directives.work.${row.kind}`)}
      </label>
      <input
        id={id}
        className={styles.slider}
        type="range"
        min={0}
        max={100}
        step={SHARE_STEP}
        value={percent}
        aria-valuetext={t('units.percent', { value: percent })}
        data-testid={id}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className={styles.percent}>{t('units.percent', { value: percent })}</span>
      <span className={styles.ants}>
        {t('directives.ants', { count: formatInteger(row.ants) })}
      </span>
    </li>
  );
}

function sameShares(a: ShareTable, b: ShareTable): boolean {
  return Object.keys(a).every(
    (kind) => a[kind as keyof ShareTable] === b[kind as keyof ShareTable],
  );
}
