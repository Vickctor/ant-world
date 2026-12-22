import { QUALITY_TIERS } from '@application/ports/SettingsStore';
import { useViewModel } from '@ui/hooks/useViewModel';
import { formatInteger } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import page from '../spike/SpikePage.module.css';
import own from './SamplePanel.module.css';
import type { SampleSession } from './SampleSession';
import { SAMPLE_VIEWS } from './sampleOptions';

/** The sample's strip: camera places, quality, and how fast it draws. */
export function SamplePanel({ session }: { readonly session: SampleSession }) {
  const vm = useViewModel(session);
  return (
    <aside
      className={own.strip}
      data-testid="sample-panel"
      data-status={vm.status}
      data-fps={vm.fps ?? ''}
      data-triangles={vm.triangles}
      data-draw-calls={vm.drawCalls}
      data-texture-mb={vm.textureMb}
      aria-label={t('sample.title')}
    >
      {vm.status === 'loading' && <span>{t('sample.loading')}</span>}
      {vm.status === 'failed' && (
        <span className={page.error}>{t('sample.failed', { message: vm.error ?? '' })}</span>
      )}
      <nav className={own.group} aria-label={t('sample.camera')}>
        {SAMPLE_VIEWS.map((view) => (
          <button
            key={view}
            type="button"
            data-testid={`sample-view-${view}`}
            aria-pressed={vm.view === view}
            onClick={() => session.setView(view)}
          >
            {t(`sample.views.${view}`)}
          </button>
        ))}
      </nav>
      <nav className={own.group} aria-label={t('sample.quality')}>
        {QUALITY_TIERS.map((tier) => (
          <a
            key={tier}
            href={`?sample=realistic&view=${vm.view}&quality=${tier}&backend=${session.options.backend}`}
            aria-current={session.options.quality === tier ? 'page' : undefined}
          >
            {t(`sample.tiers.${tier}`)}
          </a>
        ))}
      </nav>
      {vm.fps !== null && (
        <span className={own.numbers}>
          {t('sample.numbers', { fps: formatInteger(vm.fps), ants: formatInteger(vm.ants) })}
        </span>
      )}
    </aside>
  );
}
