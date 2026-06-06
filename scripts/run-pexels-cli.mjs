#!/usr/bin/env node

import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const binary = path.join(
  repoRoot,
  '.tools',
  'bin',
  process.platform === 'win32' ? 'pexels.exe' : 'pexels'
);

const install = spawnSync(
  process.execPath,
  [path.join(scriptDir, 'install-pexels-cli.mjs')],
  {stdio: 'inherit'}
);
if (install.status !== 0) {
  process.exit(install.status ?? 1);
}

const result = spawnSync(binary, process.argv.slice(2), {stdio: 'inherit'});
process.exit(result.status ?? 1);
