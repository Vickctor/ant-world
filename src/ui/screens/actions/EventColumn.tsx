import type { ReactNode } from 'react';
import { t } from '../../i18n/t';
import { AlarmNews } from '../AlarmSection';
import { EntranceSection } from '../EntranceSection';
import { PostNews } from '../PostSection';
import { SquadNews } from '../SquadEvents';
import { TrailNews } from '../TrailSection';
import { WorksNews } from '../WorksSection';
import type { ActionsProps } from './actionsProps';
import styles from './EventColumn.module.css';

/**
 * The top right corner (ADR-0082; ADR-0105): the decision note and the colony's
 * quiet news on top, then the events of the alarm, the entrance, the guards, the trails and
 * the squads, in one column above the console.
 */
export function EventColumn(props: { actions?: ActionsProps; children: ReactNode }) {
  const { actions } = props;
  return (
    <aside className={styles.column} aria-label={t('layout.news.label')} data-testid="event-column">
      {props.children}
      {actions && (
        <>
          <AlarmNews alarm={actions.alarm} />
          <EntranceSection entrance={actions.entrance} />
          <PostNews posts={actions.posts.posts} />
          <TrailNews trails={actions.trails.trails} />
          <WorksNews works={actions.works.works} />
          <SquadNews squads={actions.squads} />
        </>
      )}
    </aside>
  );
}
