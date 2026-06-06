#!/usr/bin/env node

import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const templateRoot = path.join(repoRoot, 'templates', 'music-project');
const schemaRoot = path.join(repoRoot, 'schemas');

const args = process.argv.slice(2);
const skipInstall = args.includes('--no-install');
const projectArg = args.find((arg) => !arg.startsWith('--'));

if (!projectArg) {
  console.error('用法: npm run create -- <项目名称> [--no-install]');
  process.exit(1);
}

const projectName = path.basename(projectArg);
if (!/^[a-z0-9][a-z0-9-_]*$/i.test(projectName)) {
  console.error('项目名称只能包含英文字母、数字、连字符和下划线。');
  process.exit(1);
}

const destination = path.resolve(repoRoot, projectArg);
if (existsSync(destination)) {
  console.error(`目录已经存在: ${destination}`);
  process.exit(1);
}

const pexelsInstall = spawnSync(
  process.execPath,
  [path.join(scriptDir, 'install-pexels-cli.mjs')],
  {cwd: repoRoot, stdio: 'inherit'}
);
if (pexelsInstall.status !== 0) {
  console.error(
    'Pexels CLI 安装失败。也可以设置 PEXELS_CLI_PATH 后重新创建项目。'
  );
  process.exit(pexelsInstall.status ?? 1);
}

const replacePlaceholders = (target) => {
  for (const entry of readdirSync(target, {withFileTypes: true})) {
    const entryPath = path.join(target, entry.name);
    if (entry.isDirectory()) {
      replacePlaceholders(entryPath);
      continue;
    }
    if (!entry.isFile()) {
      continue;
    }

    const buffer = readFileSync(entryPath);
    if (buffer.includes(0)) {
      continue;
    }
    const content = buffer.toString('utf8');
    if (content.includes('__PROJECT_NAME__')) {
      writeFileSync(entryPath, content.replaceAll('__PROJECT_NAME__', projectName));
    }
  }
};

mkdirSync(path.dirname(destination), {recursive: true});
cpSync(templateRoot, destination, {
  recursive: true,
  dereference: false,
  verbatimSymlinks: true,
});
cpSync(schemaRoot, path.join(destination, 'schemas'), {
  recursive: true,
});
replacePlaceholders(destination);

const videoLink = path.join(destination, 'remotion-studio', 'public', 'videos');
if (existsSync(videoLink) || lstatSafe(videoLink)) {
  rmSync(videoLink, {recursive: true, force: true});
}
symlinkSync('../../videos', videoLink);
mkdirSync(path.join(destination, 'remotion-studio', 'output'), {recursive: true});

if (!skipInstall) {
  console.log('正在安装 Remotion 依赖...');
  const install = spawnSync('npm', ['install'], {
    cwd: path.join(destination, 'remotion-studio'),
    stdio: 'inherit',
  });
  if (install.status !== 0) {
    console.error('项目已创建，但 npm install 失败。可稍后在 remotion-studio 中重试。');
    process.exit(install.status ?? 1);
  }
}

console.log(`
项目已创建：${destination}

下一步：
1. 放入 ${path.join(destination, 'song.mp3')}
2. 放入 ${path.join(destination, 'lyrics.txt')}
3. cd ${path.join(destination, 'remotion-studio')}
4. npm run lyrics:align
5. npm run lyrics:sync
6. npm run videos:select
`);

function lstatSafe(target) {
  try {
    return lstatSync(target);
  } catch {
    return null;
  }
}
