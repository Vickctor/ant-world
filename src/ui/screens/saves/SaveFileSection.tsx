import type { SavesViewModel } from '@application/presenters/SavesPresenter';
import type { SavesController } from '@application/saves/SavesController';
import type { ChangeEvent } from 'react';
import { formatSavedAt } from '../../i18n/format';
import { t } from '../../i18n/t';
import { ConfirmTwice } from './ConfirmTwice';
import { summaryLine } from './SaveCopyList';
import styles from './SavesPage.module.css';
import { downloadBytes, exportFileName, readPickedFile } from './saveFiles';

export interface SaveFileSectionProps {
  readonly vm: SavesViewModel;
  readonly controller: SavesController;
}

/**
 * The save as a file (M2-04): the running colony out, a kept one in. A file read in waits for
 * two yeses before it replaces anything.
 */
export function SaveFileSection({ vm, controller }: SaveFileSectionProps) {
  const busy = vm.activity !== 'idle';
  const onPick = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = ''; // the same file can be picked again
    if (file) await controller.readFile(await readPickedFile(file));
  };
  return (
    <section className={styles.section} aria-label={t('saves.file.heading')}>
      <h2 className={styles.heading}>{t('saves.file.heading')}</h2>
      {vm.running && (
        <>
          <button
            type="button"
            className={styles.button}
            disabled={busy}
            onClick={() => void exportNow(controller)}
            data-testid="save-export"
          >
            {t('saves.file.export')}
          </button>
          <p className={styles.hint}>{t('saves.file.exportHint')}</p>
          {vm.failure === 'export' && (
            <p className={styles.failure}>{t('saves.file.exportFailed')}</p>
          )}
        </>
      )}
      <label
        className={`${styles.button} ${busy ? styles.disabled : ''}`}
        data-testid="save-import"
      >
        {t('saves.file.import')}
        <input
          className={styles.fileInput}
          type="file"
          accept=".hvsave,application/octet-stream,application/gzip"
          disabled={busy}
          onChange={(event) => void onPick(event)}
          data-testid="save-import-file"
        />
      </label>
      <p className={styles.hint}>{t('saves.file.importHint')}</p>
      {vm.importProblem !== null && (
        <p className={styles.failure} data-testid="save-import-problem">
          {t('saves.file.problem', { problem: t(`start.problem.${vm.importProblem}`) })}
        </p>
      )}
      {vm.pendingImport !== null && (
        <div className={styles.pending} data-testid="save-import-pending">
          <p className={styles.copyTitle}>
            <strong>{t('saves.file.found')}</strong> {formatSavedAt(vm.pendingImport.savedAt)}
          </p>
          <p className={styles.copyLine}>{summaryLine(vm.pendingImport.summary)}</p>
          <ConfirmTwice
            label={t('saves.file.load')}
            first={vm.running ? t('saves.confirm.import') : t('saves.confirm.importNoGame')}
            second={t('saves.confirm.second')}
            yes={t('saves.confirm.yes')}
            finalYes={t('saves.confirm.yesImport')}
            no={t('saves.confirm.no')}
            disabled={busy}
            onConfirm={() => void controller.confirmImport()}
            testId="save-import-load"
          />{' '}
          <button type="button" className={styles.link} onClick={() => controller.cancelImport()}>
            {t('saves.confirm.no')}
          </button>
        </div>
      )}
    </section>
  );
}

async function exportNow(controller: SavesController): Promise<void> {
  const file = await controller.exportFile();
  if (file) downloadBytes(file.bytes, exportFileName(file.colonyName, file.savedAt));
}
