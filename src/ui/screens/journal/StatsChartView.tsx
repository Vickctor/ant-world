import type { StatsChart } from '@application/presenters/StatsPresenter';
import { useState } from 'react';
import { formatDate, formatInteger } from '../../i18n/format';
import { type MessageKey, t } from '../../i18n/t';
import styles from './StatsTab.module.css';

const WIDTH = 320;
const HEIGHT = 110;
const PAD = 6;
/** Room above the highest value, so a steady line does not run along the edge. */
const HEADROOM = 1.2;

export interface StatsChartViewProps {
  readonly chart: StatsChart;
  readonly days: readonly number[];
  /** The last point is today's so far. */
  readonly today: boolean;
}

/**
 * One chart of the statistics page (M2-07e), drawn like a pen sketch on the journal's paper:
 * lines or bars, and the exact values of the day under the pointer.
 */
export function StatsChartView({ chart, days, today }: StatsChartViewProps) {
  const [hover, setHover] = useState<number | null>(null);
  const count = days.length;
  const top = Math.max(1, ...chart.lines.flatMap((line) => line.values));
  const max = top * HEADROOM;
  const x = (k: number) => (count <= 1 ? WIDTH / 2 : PAD + (k * (WIDTH - 2 * PAD)) / (count - 1));
  const y = (v: number) => HEIGHT - PAD - (v / max) * (HEIGHT - 2 * PAD);
  const step = count <= 1 ? WIDTH : (WIDTH - 2 * PAD) / (count - 1);
  const label = (k: number) => dayLabel(days[k] ?? 0, today && k === count - 1);
  const shown = hover ?? count - 1;
  return (
    <figure className={styles.chart} data-testid={`stats-chart-${chart.id}`}>
      <Legend chart={chart} />
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className={styles.svg}
        role="img"
        aria-label={t(`stats.charts.${chart.id}`)}
        onPointerLeave={() => setHover(null)}
      >
        <line x1={0} x2={WIDTH} y1={HEIGHT - PAD} y2={HEIGHT - PAD} className={styles.axis} />
        <line x1={0} x2={WIDTH} y1={y(top)} y2={y(top)} className={styles.grid} />
        <text x={2} y={y(top) - 2} className={styles.label}>
          {formatInteger(top)}
        </text>
        <Marks chart={chart} days={days} x={x} y={y} step={step} />
        {days.map((day, k) => (
          <rect
            key={day}
            className={styles.hit}
            x={x(k) - step / 2}
            width={step}
            y={0}
            height={HEIGHT}
            onPointerEnter={() => setHover(k)}
            data-testid="stats-point"
          >
            <title>{pointText(chart, k, label(k))}</title>
          </rect>
        ))}
        {hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={0} y2={HEIGHT} className={styles.cursor} />
        )}
      </svg>
      {count > 1 && (
        <div className={styles.ends}>
          <span>{label(0)}</span>
          <span>{label(count - 1)}</span>
        </div>
      )}
      {count > 0 && (
        <figcaption className={styles.value} data-testid="stats-value">
          {pointText(chart, shown, label(shown))}
        </figcaption>
      )}
    </figure>
  );
}

/** Which colour is which line; one line needs no key. */
function Legend({ chart }: { chart: StatsChart }) {
  if (chart.lines.length < 2) return null;
  return (
    <ul className={styles.legend}>
      {chart.lines.map((line, n) => (
        <li key={line.key} className={styles.key} data-n={n}>
          {t(`stats.lines.${line.key}` as MessageKey)}
        </li>
      ))}
    </ul>
  );
}

/** The chart's lines, or its bars side by side for each day. */
function Marks(props: {
  chart: StatsChart;
  days: readonly number[];
  x: (k: number) => number;
  y: (v: number) => number;
  step: number;
}) {
  const { chart, days, x, y, step } = props;
  const width = (step * 0.7) / chart.lines.length;
  return chart.lines.map((line, n) =>
    chart.kind === 'line' ? (
      <polyline
        key={line.key}
        className={styles.line}
        data-n={n}
        points={line.values.map((v, k) => `${x(k)},${y(v)}`).join(' ')}
      />
    ) : (
      line.values.map((v, k) => (
        <rect
          key={`${line.key}-${days[k]}`}
          className={styles.bar}
          data-n={n}
          x={x(k) - step * 0.35 + n * width}
          width={Math.max(1, width - 1)}
          y={y(v)}
          height={HEIGHT - PAD - y(v)}
        />
      ))
    ),
  );
}

function dayLabel(day: number, isToday: boolean): string {
  return isToday ? t('stats.today') : formatDate(day);
}

/** "dec. 14.: 12 dolgozó, 3 pete …": every line's value at point `k`. */
function pointText(chart: StatsChart, k: number, day: string): string {
  const parts = chart.lines.map((line) => {
    const value = formatInteger(line.values[k] ?? 0);
    const name = t(`stats.lines.${line.key}` as MessageKey);
    return chart.unit === 'mg' ? `${name} ${value} mg` : `${value} ${name}`;
  });
  return `${day}: ${parts.join(', ')}`;
}
