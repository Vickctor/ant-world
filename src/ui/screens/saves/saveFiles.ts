import { t } from '../../i18n/t';

/** How long the browser keeps a download's address alive; the download has begun by then. */
const REVOKE_AFTER_MS = 30_000;

/** Hands `bytes` to the browser as a downloaded file (M2-04). */
export function downloadBytes(bytes: Uint8Array, fileName: string): void {
  const blob = new Blob([bytes.slice().buffer], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
}

/** "hangyavilag-mohavar-2026-12-15-1402.hvsave": the colony and the moment, in local time. */
export function exportFileName(colonyName: string, savedAt: number): string {
  const name =
    colonyName
      .trim()
      .toLocaleLowerCase('hu')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || t('saves.file.unnamed');
  return t('saves.file.name', { name, date: fileDate(savedAt) });
}

/** A stored copy as it is (a broken one, for a bug report); without its time, now's. */
export function rawFileName(id: string, savedAt: number | null): string {
  const name = id.replace(/[^a-z0-9]+/gi, '-');
  return t('saves.file.name', { name, date: fileDate(savedAt ?? Date.now()) });
}

/** The bytes of a file the player picked. */
export async function readPickedFile(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

function fileDate(epochMs: number): string {
  const date = new Date(epochMs);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}
