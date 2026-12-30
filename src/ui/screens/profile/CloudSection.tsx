import type { CloudController, CloudView } from '@application/controllers/CloudController';
import { useState } from 'react';
import { useViewModel } from '../../hooks/useViewModel';
import { formatSavedAt } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './CloudSection.module.css';
import { DeviceLink } from './DeviceLink';
import { PrivacyNote, SignInForm } from './SignInForm';

/** The profile panel's part about playing on several devices (ADR-0169). */
export function CloudSection({ cloud }: { readonly cloud: CloudController }) {
  const vm = useViewModel(cloud);
  return (
    <section className={styles.section} aria-label={t('cloud.title')} data-testid="cloud">
      <h3 className={styles.title}>{t('cloud.title')}</h3>
      {vm.signedIn ? (
        <SignedIn cloud={cloud} vm={vm} />
      ) : (
        <SignInForm cloud={cloud} hint={t('cloud.signInHint')} />
      )}
    </section>
  );
}

type Opened = 'link' | 'sign-out' | 'delete' | null;

function SignedIn({ cloud, vm }: { cloud: CloudController; vm: CloudView }) {
  const [opened, setOpened] = useState<Opened>(null);
  const toggle = (part: Opened) => setOpened(opened === part ? null : part);
  const close = () => setOpened(null);
  return (
    <>
      <p className={styles.status} data-testid="cloud-status">
        {statusLine(vm)}
      </p>
      <button
        type="button"
        className={styles.button}
        aria-expanded={opened === 'link'}
        onClick={() => toggle('link')}
        data-testid="cloud-add-device"
      >
        {t('cloud.addDevice')}
      </button>
      {opened === 'link' && <DeviceLink link={cloud.deviceLink()} />}
      <div className={styles.leave}>
        <button
          type="button"
          className={styles.quiet}
          onClick={() => toggle('sign-out')}
          data-testid="cloud-sign-out"
        >
          {t('cloud.signOut')}
        </button>
        <button
          type="button"
          className={styles.quiet}
          onClick={() => toggle('delete')}
          data-testid="cloud-delete"
        >
          {t('cloud.deleteCopies')}
        </button>
      </div>
      {opened === 'sign-out' && (
        <Confirm
          question={t('cloud.signOutConfirm')}
          yes={t('cloud.signOutYes')}
          onYes={() => cloud.signOut()}
          onNo={close}
        />
      )}
      {opened === 'delete' && (
        <Confirm
          question={t('cloud.deleteConfirm')}
          yes={t('cloud.deleteYes')}
          busy={vm.busy}
          onYes={() => void cloud.deleteCopies()}
          onNo={close}
        />
      )}
      {vm.problem && (
        <p className={styles.problem} role="alert">
          {t(`cloud.problem.${vm.problem}`)}
        </p>
      )}
      <PrivacyNote />
    </>
  );
}

function statusLine({ status, uploadedAt }: CloudView): string {
  if (status !== 'saved') return t(`cloud.status.${status}`);
  if (uploadedAt === null) return t('cloud.status.off');
  return t('cloud.status.saved', { time: formatSavedAt(uploadedAt) });
}

function Confirm(props: {
  readonly question: string;
  readonly yes: string;
  readonly busy?: boolean;
  readonly onYes: () => void;
  readonly onNo: () => void;
}) {
  return (
    <div role="alert">
      <p className={styles.hint}>{props.question}</p>
      <button
        type="button"
        className={styles.button}
        disabled={props.busy}
        onClick={props.onYes}
        data-testid="cloud-yes"
      >
        {props.yes}
      </button>
      <button type="button" className={styles.quiet} onClick={props.onNo}>
        {t('cloud.no')}
      </button>
    </div>
  );
}
