import type { GuardController } from '@application/controllers/GuardController';
import type { PostCard, PostsViewModel } from '@application/presenters/PostPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import { PanelActions, PanelCard } from './console/PanelCard';
import { PromptCard } from './console/PromptCard';
import styles from './SquadPanel.module.css';

export interface PostSectionProps {
  readonly posts: ViewModelSource<PostsViewModel>;
  readonly controller: GuardController;
}

/** The guards' news in the top right corner (MS-10, ADR-0071; ADR-0105). */
export function PostNews({ posts }: Pick<PostSectionProps, 'posts'>) {
  const model = useViewModel(posts);
  if (!model.available) return null;
  return <News model={model} />;
}

/** The marking tool's prompt in the console's selection panel while „Új őrhely” is armed. */
export function PostPrompt({ posts, controller }: PostSectionProps) {
  const model = useViewModel(posts);
  if (!model.available || !model.armed) return null;
  return (
    <PromptCard
      icon="post"
      title={t('layout.cmd.newPost')}
      text={t('guards.armed')}
      testId="post-armed"
      onCancel={() => controller.putAway()}
      cancelTestId="post-cancel"
    />
  );
}

/** One guard post in the console's selection panel, picked on the mound (ADR-0105). */
export function PostItem({ posts, controller, slot }: PostSectionProps & { slot: number | null }) {
  const model = useViewModel(posts);
  const post = model.available ? model.posts.find((one) => one.slot === slot) : undefined;
  if (!post) return null;
  return <Post post={post} strong={model.strong} onClear={() => controller.remove(post.slot)} />;
}

/** The posts the mound lists, with their names. */
export function postName(slot: number): string {
  return nameOf(slot);
}

const nameOf = (slot: number) =>
  slot === 0 ? t('guards.entrance') : t('guards.name', { slot: formatInteger(slot) });

/** A post: what it guards, who is there, and whether they are enough for the spider. */
function Post(props: { post: PostCard; strong: number; onClear: () => void }) {
  const { post, strong, onClear } = props;
  const { slot, target, state, guards, soldiers, arrived, called } = post;
  const name = nameOf(slot);
  const doing = t(`guards.state.${state}`, {
    guards: formatInteger(guards),
    arrived: formatInteger(arrived),
    strong: formatInteger(strong),
  });
  return (
    <PanelCard
      title={name}
      colour="post"
      testId={`post-${slot}`}
      data={{ 'data-state': state, 'data-target': target, 'data-guards': guards }}
    >
      <p className={styles.line}>{t(`guards.at.${target}`)}</p>
      <p className={styles.line}>{doing}</p>
      {soldiers > 0 && (
        <p className={styles.line}>{t('guards.soldiers', { soldiers: formatInteger(soldiers) })}</p>
      )}
      {called > 0 && state !== 'away' && (
        <p className={styles.line}>{t('guards.called', { called: formatInteger(called) })}</p>
      )}
      {slot > 0 && (
        <PanelActions>
          <button
            type="button"
            className={styles.plain}
            aria-label={`${name}: ${t('guards.clear')}`}
            data-testid={`post-clear-${slot}`}
            onClick={onClear}
          >
            {t('guards.clear')}
          </button>
        </PanelActions>
      )}
    </PanelCard>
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
