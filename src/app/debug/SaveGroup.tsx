import type { DebugViewModel as View } from '@application/presenters/DebugPresenter';
import { formatDecimal, formatHash, formatInteger, formatMs } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import { useState } from 'react';
import styles from './DebugPanel.module.css';
import { Group, Value } from './debugParts';
import { runSaveBench, type SaveBenchResult } from './saveBench';

/** How the game started, the last save and its cost (M0-10, M2-04), and the save bench. */
export function SaveGroup(props: {
  vm: View;
  save: NonNullable<View['save']>;
  onSave: () => void;
}) {
  const { save } = props;
  return (
    <Group title={t('debug.save')}>
      <StartValues start={props.vm.start} />
      <Value label={t('debug.lastSave')} testId="debug-save-tick" raw={save.tick}>
        <span data-testid="debug-save-hash" data-value={save.hash}>
          {save.count > 0
            ? t('debug.tickAndHash', {
                tick: formatInteger(save.tick),
                hash: formatHash(save.hash),
              })
            : t('debug.notYet')}
        </span>
      </Value>
      <Value label={t('debug.saveCost')}>
        {save.count > 0
          ? `${formatMs(save.snapshotMs)} / ${formatMs(save.writeMs)}`
          : t('debug.none')}
      </Value>
      <Value label={t('debug.saveSize')}>
        {save.count > 0
          ? t('debug.kilobytes', { value: formatDecimal(save.bytes / 1024) })
          : t('debug.none')}
      </Value>
      <Value label={t('debug.saveFailures')} testId="debug-save-failures" raw={save.failures}>
        {formatInteger(save.failures)}
      </Value>
      <div className={styles.row}>
        <button type="button" data-testid="debug-save-now" onClick={props.onSave}>
          {t('debug.saveNow')}
        </button>
      </div>
      <SaveBench />
    </Group>
  );
}

/** Whether the game is new or loaded, from which copy, and its state then. */
function StartValues({ start }: { start: View['start'] }) {
  const loadMs = formatMs(start.loadMs);
  return (
    <>
      <Value label={t('debug.started')} testId="debug-started" raw={start.copy}>
        {start.source === 'new'
          ? t('debug.startedNew')
          : start.copy === 0
            ? t('debug.startedSave', { ms: loadMs })
            : t('debug.startedCopy', { copy: start.copy, ms: loadMs })}
      </Value>
      <Value label={t('debug.loadedState')} testId="debug-loaded-tick" raw={start.tick}>
        <span data-testid="debug-loaded-hash" data-value={start.hash}>
          {t('debug.tickAndHash', {
            tick: formatInteger(start.tick),
            hash: formatHash(start.hash),
          })}
        </span>
      </Value>
    </>
  );
}

type BenchState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'running' }
  | { readonly kind: 'done'; readonly result: SaveBenchResult }
  | { readonly kind: 'failed'; readonly message: string };

/** The full-size save measurement (M0-11), on demand. */
function SaveBench() {
  const [state, setState] = useState<BenchState>({ kind: 'idle' });
  const run = () => {
    setState({ kind: 'running' });
    runSaveBench().then(
      (result) => setState({ kind: 'done', result }),
      (error: unknown) => setState({ kind: 'failed', message: String(error) }),
    );
  };
  return (
    <div className={styles.bench} data-testid="debug-bench">
      <div className={styles.row}>
        <span className={styles.label}>{t('debug.bench')}</span>
        <button
          type="button"
          data-testid="debug-bench-run"
          disabled={state.kind === 'running'}
          onClick={run}
        >
          {state.kind === 'running' ? t('debug.benchRunning') : t('debug.benchRun')}
        </button>
      </div>
      {state.kind === 'failed' && <p>{t('debug.benchFailed', { message: state.message })}</p>}
      {state.kind === 'done' && <BenchResult result={state.result} />}
    </div>
  );
}

function BenchResult({ result }: { result: SaveBenchResult }) {
  const kb = (bytes: number) => t('debug.kilobytes', { value: formatInteger(bytes / 1024) });
  return (
    <>
      <Value label={t('debug.benchPayload')} testId="debug-bench-bytes" raw={result.rawBytes}>
        {kb(result.rawBytes)} / {kb(result.fileBytes)}
      </Value>
      <Value label={t('debug.benchSnapshot')} testId="debug-bench-snapshot" raw={result.snapshotMs}>
        {formatMs(result.snapshotMs)}
      </Value>
      <Value label={t('debug.benchChecksum')}>{formatMs(result.checksumMs)}</Value>
      <Value label={t('debug.benchWrite')} testId="debug-bench-write" raw={result.writeMs}>
        {formatMs(result.writeMs)}
      </Value>
      <Value label={t('debug.benchRead')}>{formatMs(result.readMs)}</Value>
      <Value label={t('debug.benchFile')}>
        {formatMs(result.fileWriteMs)} / {formatMs(result.fileReadMs)}
      </Value>
      <p className={styles.note}>{t('debug.medianOf', { runs: result.runs })}</p>
    </>
  );
}
