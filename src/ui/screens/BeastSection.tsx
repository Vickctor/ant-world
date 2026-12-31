import type {
  BeastNews,
  BeastPresenter,
  BeastViewModel,
} from '@application/presenters/BeastPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { EventStrip } from './actions/EventStrip';
import { EventCard } from './EventCard';

export interface BeastSectionProps {
  readonly beasts: ViewModelSource<BeastViewModel> &
    Pick<BeastPresenter, 'avoid' | 'sendSquad' | 'dismissAmbush' | 'dismissLadybird'>;
}

/** The forest's beasts (MV-04, ADR-0175): those that lie in wait, the ladybird, and their end. */
export function BeastSection({ beasts }: BeastSectionProps) {
  const { ambush, ladybird, news } = useViewModel(beasts);
  return (
    <>
      {ambush && (
        <EventCard
          label={t(`beasts.ambush.${ambush.kind}.label`)}
          lines={[
            t(`beasts.ambush.${ambush.kind}.found`),
            t(`beasts.ambush.${ambush.kind}.danger`),
            ...counted('beasts.caught', ambush.caught),
          ]}
          answers={
            ambush.canAvoid
              ? [{ id: 'avoid', text: t('beasts.avoid'), hint: t('beasts.avoidHint') }]
              : []
          }
          waitHint={t(`beasts.ambush.${ambush.kind}.waitHint`)}
          testId="ambush"
          onAnswer={() => beasts.avoid()}
          onWait={() => beasts.dismissAmbush()}
        />
      )}
      {ladybird && (
        <EventCard
          label={t('beasts.ladybird.label')}
          lines={[t('beasts.ladybird.came'), ...counted('beasts.ladybird.eaten', ladybird.eaten)]}
          answers={
            ladybird.canSend
              ? [
                  {
                    id: 'send',
                    text: t('beasts.ladybird.send'),
                    hint: t('beasts.ladybird.sendHint'),
                  },
                ]
              : []
          }
          waitHint={t('beasts.ladybird.waitHint')}
          testId="ladybird"
          onAnswer={() => beasts.sendSquad()}
          onWait={() => beasts.dismissLadybird()}
        />
      )}
      {news && (
        <EventStrip summary={newsText(news)} testId="beast-news" data={{ 'data-of': news.of }} />
      )}
    </>
  );
}

function counted(key: 'beasts.caught' | 'beasts.ladybird.eaten', count: number): string[] {
  return count > 0 ? [t(key, { count: formatInteger(count) })] : [];
}

function newsText(news: BeastNews): string {
  if (news.of === 'ladybird') {
    const { eaten, driven } = news;
    if (eaten === 0) return t(driven ? 'beasts.ladybird.driven' : 'beasts.ladybird.leftNone');
    const count = formatInteger(eaten);
    return t(driven ? 'beasts.ladybird.drivenEaten' : 'beasts.ladybird.left', { count });
  }
  const { kind, caught, killed } = news;
  if (caught === 0) return t(`beasts.ambush.${kind}.gone`);
  const count = formatInteger(caught);
  return t(`beasts.ambush.${kind}.${killed ? 'goneCaught' : 'goneScared'}`, { count });
}
