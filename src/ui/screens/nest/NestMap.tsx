import type { AntMapNest } from '@application/antMap';
import type { NestViewModel } from '@application/presenters/NestPresenter';
import type { NestChamber } from '@application/presenters/nestOverview';
import { useEffect, useRef } from 'react';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import { drawNestPicture } from '../antmode/drawAntMap';
import { COMMAND_ICONS } from '../console/commandIcons';
import { CHAMBER_ICONS } from './chamberIcons';
import styles from './NestPanel.module.css';

/** An icon's side on the map (voxels); it is drawn on a 22 × 22 grid. */
const ICON = 8;

export interface NestMapProps {
  readonly nest: NestViewModel;
  /** The slice's tunnels as they are dug. */
  readonly picture: AntMapNest;
  readonly onShow: (id: number) => void;
}

/** The nest's cross-section, small: its real tunnels, and every chamber by its kind and fill. */
export function NestMap({ nest, picture, onShow }: NestMapProps) {
  const { groups, marks, opened, dugVersion } = nest;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current && dugVersion >= 0) drawNestPicture(ref.current, picture);
  }, [picture, dugVersion]);
  const { columns, rows } = picture;
  return (
    <div className={styles.map} style={{ aspectRatio: `${columns} / ${rows}` }}>
      <canvas ref={ref} />
      <svg viewBox={`0 0 ${columns} ${rows}`} role="img" aria-label={t('nest.map')}>
        {marks.map((mark) => (
          <ellipse
            key={mark.id}
            className={styles.mark}
            cx={mark.x + 0.5}
            cy={rows - mark.y - 0.5}
            rx={mark.radiusX + 0.5}
            ry={mark.radiusY + 0.5}
          />
        ))}
        {groups
          .flatMap(({ chambers }) => chambers)
          .map((chamber) => (
            <Chamber
              key={chamber.id}
              chamber={chamber}
              rows={rows}
              open={chamber.id === opened}
              onShow={onShow}
            />
          ))}
      </svg>
    </div>
  );
}

/** A chamber on the map; the list beside it is the way there for the keyboard. */
function Chamber(props: {
  chamber: NestChamber;
  rows: number;
  open: boolean;
  onShow: (id: number) => void;
}) {
  const { chamber, rows, open, onShow } = props;
  const [x, y] = [chamber.x + 0.5, rows - chamber.y - 0.5];
  const percent = Math.max(0, ...chamber.gauges.map((gauge) => gauge.percent));
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the list has a button for each chamber
    <g
      className={styles.chamber}
      data-state={chamber.state}
      data-open={open || undefined}
      onClick={() => onShow(chamber.id)}
    >
      <title>
        {t(`chamber.name.${chamber.kind}`)}
        {chamber.gauges.length > 0 && ` ${t('nest.percent', { percent: formatInteger(percent) })}`}
      </title>
      <ellipse cx={x} cy={y} rx={chamber.radiusX + 2} ry={chamber.radiusY + 2} />
      <path
        d={COMMAND_ICONS[CHAMBER_ICONS[chamber.kind]]}
        transform={`translate(${x - ICON / 2} ${y - ICON / 2}) scale(${ICON / 22})`}
      />
    </g>
  );
}
