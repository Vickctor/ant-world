import type { ReactNode } from 'react';
import { AlarmSection } from '../AlarmSection';
import { EntranceSection } from '../EntranceSection';
import { PostSection } from '../PostSection';
import { SquadEvents } from '../SquadEvents';
import { TrailSection } from '../TrailSection';
import type { ActionsProps } from './actionsProps';
import styles from './EventColumn.module.css';

/**
 * The top right corner (the owner's choice of 2026-12-17): the card of what the player clicked
 * on top, if any, and the events under it in one column, so neither hides the other.
 */
export function EventColumn(props: { actions?: ActionsProps; children: ReactNode }) {
  const { actions } = props;
  return (
    <div className={styles.column} data-testid="event-column">
      {props.children}
      {actions && (
        <>
          <AlarmSection alarm={actions.alarm} onShow={actions.onShowSpider} />
          <EntranceSection entrance={actions.entrance} />
          <PostSection {...actions.posts} />
          <TrailSection {...actions.trails} />
          <SquadEvents
            squads={actions.squads}
            controller={actions.controller}
            onArm={actions.onArm}
          />
        </>
      )}
    </div>
  );
}
