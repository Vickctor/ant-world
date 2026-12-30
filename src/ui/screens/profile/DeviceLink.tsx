import { useMemo, useState } from 'react';
import { encode } from 'uqr';
import { t } from '../../i18n/t';
import styles from './CloudSection.module.css';

/** The link that signs another device in, as a QR code for its camera and to be copied. */
export function DeviceLink({ link }: { readonly link: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false); // Refused: the link below can still be marked and copied by hand.
    }
  };
  return (
    <div className={styles.link}>
      <QrCode text={link} />
      <p className={styles.hint}>{t('cloud.linkHint')}</p>
      <input
        className={styles.code}
        value={link}
        readOnly
        aria-label={t('cloud.copyLink')}
        onFocus={(event) => event.target.select()}
        data-testid="cloud-link"
      />
      <button type="button" className={styles.button} onClick={() => void copy()}>
        {t(copied ? 'cloud.copied' : 'cloud.copyLink')}
      </button>
      <p className={styles.hint}>{t('cloud.keepHint')}</p>
    </div>
  );
}

function QrCode({ text }: { readonly text: string }) {
  const { size, path } = useMemo(() => {
    const code = encode(text, { ecc: 'M', border: 3 });
    const cells = code.data.flatMap((row, y) =>
      row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')),
    );
    return { size: code.size, path: cells.join('') };
  }, [text]);
  return (
    <svg
      className={styles.qr}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={t('cloud.qrLabel')}
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
