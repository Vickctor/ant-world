import type { SaveCopyRow, SavesViewModel } from '@application/presenters/SavesPresenter';
import type { SavesController } from '@application/saves/SavesController';
import type { SaveSummary } from '@application/saves/saveSummary';
import { formatInteger, formatSavedAt } from '../../i18n/format';
import { t } from '../../i18n/t';
import { ConfirmTwice } from './ConfirmTwice';
import styles from './SavesPage.module.css';
import { downloadBytes, rawFileName } from './saveFiles';

export interface SaveCopyListProps {
  readonly vm: SavesViewModel;
  readonly controller: SavesController;
  /** Only downloads: the save is newer than this build (the restore page). */
  readonly readOnly: boolean;
}

/** The copies on the saves page (M2-04): a day's first save, the previous state, the broken ones. */
export function SaveCopyList({ vm, controller, readOnly }: SaveCopyListProps) {
  const { copies } = vm;
  return (
    <section className={styles.section} aria-label={t('saves.copies.heading')}>
      <h2 className={styles.heading}>
        {vm.running ? t('saves.copies.heading') : t('saves.copies.allHeading')}
      </h2>
      {copies === null && vm.activity === 'loading' && (
        <p className={styles.hint}>{t('saves.copies.loading')}</p>
      )}
      {vm.failure === 'list' && <p className={styles.failure}>{t('saves.copies.listFailed')}</p>}
      {copies !== null && copies.length === 0 && (
        <p className={styles.hint}>{t('saves.copies.empty')}</p>
      )}
      {copies !== null && copies.length > 0 && (
        <ul className={styles.copies}>
          {copies.map((copy) => (
            <CopyItem
              key={copy.id}
              copy={copy}
              vm={vm}
              controller={controller}
              readOnly={readOnly}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function CopyItem(props: {
  copy: SaveCopyRow;
  vm: SavesViewModel;
  controller: SavesController;
  readOnly: boolean;
}) {
  const { copy, vm, controller, readOnly } = props;
  const kind = t(`saves.copies.kind.${copy.kind}`);
  const cause = copy.cause ? ` (${t(`saves.copies.cause.${copy.cause}`)})` : '';
  return (
    <li className={styles.copy} data-testid={`save-copy-${copy.kind}`} data-id={copy.id}>
      <p className={styles.copyTitle}>
        <strong>
          {kind}
          {cause}
        </strong>{' '}
        · {formatSavedAt(copy.savedAt)}
      </p>
      <p className={styles.copyLine}>
        {copy.summary
          ? summaryLine(copy.summary)
          : t('saves.copies.broken', { problem: t(`start.problem.${copy.problem ?? 'invalid'}`) })}
      </p>
      {copy.summary && !readOnly ? (
        <ConfirmTwice
          label={copy.kind === 'previous' ? t('saves.copies.bringBack') : t('saves.copies.restore')}
          first={vm.running ? t('saves.confirm.restore') : t('saves.confirm.restoreNoGame')}
          second={t('saves.confirm.second')}
          yes={t('saves.confirm.yes')}
          finalYes={t('saves.confirm.yesRestore')}
          no={t('saves.confirm.no')}
          disabled={vm.activity !== 'idle'}
          onConfirm={() => void controller.restore(copy.id)}
          testId={`save-restore-${copy.kind}`}
        />
      ) : (
        <button
          type="button"
          className={styles.link}
          title={t('saves.copies.downloadHint')}
          onClick={() => void download(controller, copy)}
          data-testid="save-download"
        >
          {t('saves.copies.download')}
        </button>
      )}
    </li>
  );
}

/** "Mohavár, normál mód · 33 dolgozó, 12 fióka", and whether the queen is gone. */
export function summaryLine(summary: SaveSummary): string {
  const line = t('saves.copies.line', {
    name: summary.colonyName || t('settings.colonyUnnamed'),
    mode: t(`difficulty.mode.${summary.difficulty}`),
    workers: formatInteger(summary.workers),
    brood: formatInteger(summary.brood),
  });
  return summary.queen ? line : `${line} · ${t('saves.copies.noQueen')}`;
}

async function download(controller: SavesController, copy: SaveCopyRow): Promise<void> {
  const bytes = await controller.rawFile(copy.id);
  if (bytes) downloadBytes(bytes, rawFileName(copy.id, copy.savedAt));
}
