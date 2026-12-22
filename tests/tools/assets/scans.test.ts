import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { assetPaths } from '../../../tools/assets/paths';
import { type ScanList, validateScans } from '../../../tools/assets/scans';

const { scans } = assetPaths();

function changed(edit: (list: ScanList, dir: string) => ScanList): string[] {
  const dir = mkdtempSync(join(tmpdir(), 'hv-scans-'));
  cpSync(scans, dir, { recursive: true });
  const file = join(dir, 'scans.json');
  writeFileSync(file, JSON.stringify(edit(JSON.parse(readFileSync(file, 'utf8')), dir)));
  return validateScans({ ...assetPaths(), scans: dir });
}

describe('the scanned surfaces (MR-02)', () => {
  it('are all listed, CC0 and named after their source', () => {
    expect(validateScans(assetPaths())).toEqual([]);
  });

  it('may not have another licence, a missing file or an unlisted one', () => {
    expect(
      changed((list) => ({ ...list, sky: { ...list.sky, license: 'CC BY' } })).join(),
    ).toContain('csak CC0');
    expect(changed((list) => ({ ...list, sky: { ...list.sky, file: 'other.hdr' } }))).toHaveLength(
      2,
    );
    expect(
      changed((list, dir) => {
        writeFileSync(join(dir, 'stray.webp'), '');
        return list;
      }).join(),
    ).toContain('stray.webp');
  });
});
