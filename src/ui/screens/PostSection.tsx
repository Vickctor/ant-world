import type { GuardController } from '@application/controllers/GuardController';
import type { PostCard, PostsViewModel } from '@application/presenters/PostPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import styles from './SquadPanel.module.css';

export interface PostSectionProps {
  readonly posts: ViewModelSource<PostsViewModel>;
  readonly controller: GuardController;
}

/**
 * The guard posts (MS-10, ADR-0071) as events in the top right corner: one for each post, the
 * guards' news, and the marking tool while it is armed. „Új őrhely” is on the actions sheet.
 */
export function PostSection({ posts, controller }: PostSectionProps) {
  const model = useViewModel(posts);
  if (!model.available) return null;
  return (
    <>
      <News model={model} />
      {model.posts.map((post) => (
        <Post
          key={post.slot}
          post={post}
          strong={model.strong}
          onClear={() => controller.remove(post.slot)}
        />
      ))}
      {model.armed && (
        <div className={styles.card} data-testid="post-armed">
          <p className={styles.line}>{t('guards.armed')}</p>
          <button
            type="button"
            className={styles.plain}
            data-testid="post-cancel"
            onClick={() => controller.putAway()}
          >
            {t('guards.cancel')}
          </button>
        </div>
      )}
    </>
  );
}

const nameOf = (slot: number) =>
  slot === 0 ? t('guards.entrance') : t('guards.name', { slot: formatInteger(slot) });

/** A post: what it guards, who is there, and whether they are enough for the spider. */
function Post(props: { post: PostCard; strong: number; onClear: () => void }) {
  const { post, strong, onClear } = props;
  const { slot, target, state, guards, arrived, called } = post;
  const name = nameOf(slot);
  const doing = t(`guards.state.${state}`, {
    guards: formatInteger(guards),
    arrived: formatInteger(arrived),
    strong: formatInteger(strong),
  });
  return (
    <EventStrip
      summary={`${name} · ${doing}`}
      colour="post"
      testId={`post-${slot}`}
      data={{ 'data-state': state, 'data-target': target, 'data-guards': guards }}
    >
      <p className={styles.line}>{t(`guards.at.${target}`)}</p>
      <p className={styles.line}>{doing}</p>
      {called > 0 && state !== 'away' && (
        <p className={styles.line}>{t('guards.called', { called: formatInteger(called) })}</p>
      )}
      {slot > 0 && (
        <button
          type="button"
          className={styles.plain}
          aria-label={`${name}: ${t('guards.clear')}`}
          data-testid={`post-clear-${slot}`}
          onClick={onClear}
        >
          {t('guards.clear')}
        </button>
      )}
    </EventStrip>
  );
}

function News({ model: { news, rejection } }: { model: PostsViewModel }) {
  if (rejection !== null) {
    return (
      <EventStrip
        summary={t('guards.rejected', { reason: t(`rejection.${rejection}`) })}
        testId="post-rejected"
      />
    );
  }
  if (news === null) return null;
  const { slot, kind, count } = news;
  const number = formatInteger(count);
  const lost = kind !== 'warned' && count > 0 ? ` ${t('guards.news.lost', { count: number })}` : '';
  return (
    <EventStrip
      summary={`${t(`guards.news.${kind}`, { name: nameOf(slot), count: number })}${lost}`}
      tone={kind === 'warned' ? 'alert' : 'status'}
      testId="post-news"
      data={{ 'data-kind': kind }}
    />
  );
}
