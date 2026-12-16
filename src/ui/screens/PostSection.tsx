import type { GuardController } from '@application/controllers/GuardController';
import type { PostCard, PostsViewModel } from '@application/presenters/PostPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { useKey } from '../hooks/useKey';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './SquadPanel.module.css';

export interface PostSectionProps {
  readonly posts: ViewModelSource<PostsViewModel>;
  readonly controller: GuardController;
  /** A post is marked in the garden: the view turns there. */
  readonly onArm: () => void;
}

/**
 * The guard posts (MS-10, ADR-0071), above the trails: a card for each, the tool that marks one,
 * and the guards' news, such as a post too weak for the spider.
 */
export function PostSection({ posts, controller, onArm }: PostSectionProps) {
  const model = useViewModel(posts);
  const { available, full, armed, strong } = model;
  const arm = useCallback(() => {
    onArm();
    controller.arm();
  }, [controller, onArm]);
  const putAway = useCallback(() => controller.putAway(), [controller]);
  useKey('o', armed ? putAway : available && !full ? arm : null);
  useKey('Escape', armed ? putAway : null);
  if (!available) return null;
  return (
    <>
      <News model={model} />
      {model.posts.map((post) => (
        <Card
          key={post.slot}
          post={post}
          strong={strong}
          onClear={() => controller.remove(post.slot)}
        />
      ))}
      {armed ? (
        <div className={styles.card} data-testid="post-armed">
          <p className={styles.line}>{t('guards.armed')}</p>
          <button
            type="button"
            className={styles.plain}
            data-testid="post-cancel"
            onClick={putAway}
          >
            {t('guards.cancel')}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={styles.open}
          title={t(full ? 'guards.full' : 'guards.openHint')}
          disabled={full}
          data-testid="post-open"
          onClick={arm}
        >
          {t('guards.open')}
        </button>
      )}
    </>
  );
}

const nameOf = (slot: number) =>
  slot === 0 ? t('guards.entrance') : t('guards.name', { slot: formatInteger(slot) });

/** A post: what it guards, who is there, and whether they are enough for the spider. */
function Card(props: { post: PostCard; strong: number; onClear: () => void }) {
  const { post, strong, onClear } = props;
  const { slot, target, state, guards, arrived, called } = post;
  const name = nameOf(slot);
  return (
    <div
      className={`${styles.squad} ${styles.post}`}
      data-testid={`post-${slot}`}
      data-state={state}
      data-target={target}
      data-guards={guards}
    >
      <div className={styles.select}>
        <span className={styles.title}>{name}</span>
        <span>{t(`guards.at.${target}`)}</span>
        <span className={styles.doing}>
          {t(`guards.state.${state}`, {
            guards: formatInteger(guards),
            arrived: formatInteger(arrived),
            strong: formatInteger(strong),
          })}
        </span>
        {called > 0 && state !== 'away' && (
          <span className={styles.doing}>
            {t('guards.called', { called: formatInteger(called) })}
          </span>
        )}
      </div>
      {slot > 0 && (
        <button
          type="button"
          className={styles.disband}
          aria-label={`${name}: ${t('guards.clear')}`}
          data-testid={`post-clear-${slot}`}
          onClick={onClear}
        >
          {t('guards.clear')}
        </button>
      )}
    </div>
  );
}

function News({ model: { news, rejection } }: { model: PostsViewModel }) {
  if (rejection !== null) {
    return (
      <p className={styles.card} role="status" data-testid="post-rejected">
        {t('guards.rejected', { reason: t(`rejection.${rejection}`) })}
      </p>
    );
  }
  if (news === null) return null;
  const { slot, kind, count } = news;
  const number = formatInteger(count);
  return (
    <p
      className={styles.card}
      role={kind === 'warned' ? 'alert' : 'status'}
      data-testid="post-news"
      data-kind={kind}
    >
      {t(`guards.news.${kind}`, { name: nameOf(slot), count: number })}
      {kind !== 'warned' && count > 0 && ` ${t('guards.news.lost', { count: number })}`}
    </p>
  );
}
