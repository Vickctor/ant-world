import { type ReactNode, useCallback, useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { t } from '../../i18n/t';
import { rescueHint } from '../RescueSection';
import styles from './ActionsSheet.module.css';
import type { ActionsProps } from './actionsProps';
import { type ActionModels, useActionModels } from './useActionModels';

/**
 * The actions (the owner's choice of 2026-12-17): a sheet that opens from the bottom like the
 * work split, its buttons in three groups: danger, guards and trails, squads. Its keys work
 * with it closed; arming a tool closes it, so the garden is free for the click. A dot on its
 * tab while a spider is in the garden or rain runs into the nest.
 */
export function ActionsSheet(props: ActionsProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const models = useActionModels(props, close);
  const { alarm, entrance, posts, trails, squads } = models;
  if (!alarm.available && !entrance.available && !posts.available && !squads.available) {
    return null;
  }
  const spider = alarm.spiderId !== null && !alarm.fleeing;
  const danger = spider || (entrance.available && entrance.flooding);
  return (
    <BottomSheet
      title={t('actions.title')}
      open={open}
      onToggle={() => setOpen(!open)}
      hint={t('actions.openHint')}
      news={danger ? t('actions.danger') : null}
      width="narrow"
      label={t('actions.label')}
      tabTestId="actions-sheet"
    >
      <div className={styles.panel} data-testid="actions">
        {(alarm.available || entrance.available) && (
          <Group title={t('actions.groups.danger')}>
            <Danger props={props} models={models} />
          </Group>
        )}
        {(posts.available || trails.available) && (
          <Group title={t('actions.groups.guards')}>
            <GuardsAndTrails models={models} />
          </Group>
        )}
        {squads.available && (
          <Group title={t('actions.groups.squads')}>
            <ActionButton
              label={t('squads.open')}
              hint={t(squads.full ? 'squads.full' : 'squads.openHint')}
              disabled={squads.full || squads.armed || squads.planned !== null}
              testId="squad-open"
              onClick={models.armSquad}
            />
          </Group>
        )}
      </div>
    </BottomSheet>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.group}>
      <h3 className={styles.heading}>{title}</h3>
      <div className={styles.buttons}>{children}</div>
    </section>
  );
}

/** „Mindenki haza”, the entrance and the rescue of the young, with the self-closing switch. */
function Danger({ props, models }: { props: ActionsProps; models: ActionModels }) {
  const { alarm, entrance } = models;
  const on = alarm.minutesLeft !== null;
  const closed = entrance.phase === 'closing' || entrance.phase === 'sealed';
  const rescuing = entrance.rescue !== null;
  return (
    <>
      {alarm.available && (
        <ActionButton
          label={t(on ? 'alarm.off' : 'alarm.home')}
          hint={t(on ? 'alarm.offHint' : 'alarm.homeHint')}
          pressed={on}
          testId="alarm-toggle"
          onClick={() => props.alarm.toggle()}
        />
      )}
      {entrance.available && (
        <>
          <ActionButton
            label={t(closed ? 'entrance.open' : 'entrance.seal')}
            hint={t(closed ? 'entrance.openHint' : 'entrance.sealHint')}
            pressed={closed}
            testId="entrance-toggle"
            onClick={() => props.entrance.toggle()}
          />
          <ActionButton
            label={t(rescuing ? 'rescue.stop' : 'rescue.start')}
            hint={rescuing ? t('rescue.stopHint') : rescueHint(entrance)}
            pressed={rescuing}
            disabled={entrance.rescueTo === null}
            testId="rescue-toggle"
            onClick={() => props.entrance.toggleRescue()}
          />
          {entrance.auto !== 'locked' && (
            <label className={styles.check} title={t('rescue.autoHint')}>
              <input
                type="checkbox"
                checked={entrance.auto === 'on'}
                onChange={() => props.entrance.toggleAuto()}
                data-testid="auto-seal-toggle"
              />{' '}
              {t('rescue.auto')}
            </label>
          )}
        </>
      )}
    </>
  );
}

/** „Új őrhely” and „Új út”. */
function GuardsAndTrails({ models }: { models: ActionModels }) {
  const { posts, trails } = models;
  return (
    <>
      {posts.available && (
        <ActionButton
          label={t('guards.open')}
          hint={t(posts.full ? 'guards.full' : 'guards.openHint')}
          disabled={posts.full || posts.armed}
          testId="post-open"
          onClick={models.armPost}
        />
      )}
      {trails.available && (
        <ActionButton
          label={t('trails.open')}
          hint={t(trails.full ? 'trails.full' : 'trails.openHint')}
          disabled={trails.full || trails.armed}
          testId="trail-open"
          onClick={models.armTrail}
        />
      )}
    </>
  );
}

function ActionButton(props: {
  label: string;
  hint: string;
  testId: string;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={styles.button}
      aria-pressed={props.pressed}
      title={props.hint}
      disabled={props.disabled}
      data-testid={props.testId}
      onClick={props.onClick}
    >
      {props.label}
    </button>
  );
}
