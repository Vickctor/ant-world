/**
 * Packs the save server for uploading by hand (ADR-0164): `pnpm server:package`.
 * Only what runs on the web host goes in; config.php is the owner's, and is never packed, so
 * unpacking a new version over the old one keeps the settings and the saves.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const SERVER = resolve(import.meta.dirname, '../server');
const OUT = resolve(import.meta.dirname, '../dist-server');
const FILES = [
  '.htaccess',
  'config.example.php',
  'README.md',
  'public',
  'src',
  'storage/.htaccess',
];

const zip = resolve(OUT, 'ant-world-server.zip');
mkdirSync(OUT, { recursive: true });
rmSync(zip, { force: true });
execFileSync('zip', ['-rqX', zip, ...FILES, '-x', '*.DS_Store'], { cwd: SERVER, stdio: 'inherit' });
process.stdout.write(`${zip}\n`);
