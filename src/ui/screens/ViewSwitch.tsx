import type { ViewController } from '@application/controllers/ViewController';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ViewViewModel } from '@application/presenters/ViewPresenter';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './ViewSwitch.module.css';

export interface ViewSwitchProps {
  readonly view: ViewModelSource<ViewViewModel>;
  readonly controller: ViewController;
}

/** The button between the garden and the nest slice; hidden until the 3D view is up. */
export function ViewSwitch({ view, controller }: ViewSwitchProps) {
  const { active, switching } = useViewModel(view);
  if (active === null) {
    return null;
  }
  return (
    <nav className={styles.bar} aria-label={t('view.label')}>
      <button
        type="button"
        className={styles.button}
        disabled={switching}
        title={t(active === 'garden' ? 'view.toSliceHint' : 'view.toGardenHint')}
        onClick={() => controller.toggle()}
        data-testid="view-switch"
        data-view={active}
      >
        {t(active === 'garden' ? 'view.toSlice' : 'view.toGarden')}
      </button>
    </nav>
  );
}
