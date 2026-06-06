#!/usr/bin/env node

import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {
  PEXELS_CLI_ASSETS,
  PEXELS_CLI_REPOSITORY,
  PEXELS_CLI_VERSION,
} from './pexels-cli-config.mjs';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const toolsRoot = path.join(repoRoot, '.tools');
const binDir = path.join(toolsRoot, 'bin');
const binaryName = process.platform === 'win32' ? 'pexels.exe' : 'pexels';
const binaryPath = path.join(binDir, binaryName);
const versionPath = path.join(toolsRoot, 'pexels-version.json');
const force = process.argv.includes('--force');
const platformKey = `${process.platform}-${process.arch}`;
const asset = PEXELS_CLI_ASSETS[platformKey];

if (!asset) {
  throw new Error(
    `Pexels CLI 暂不支持当前平台 ${platformKey}。可设置 PEXELS_CLI_PATH 使用自行安装的二进制。`
  );
}

if (!force && existsSync(binaryPath) && installedVersionMatches()) {
  console.log(`Pexels CLI ${PEXELS_CLI_VERSION} 已安装：${binaryPath}`);
  process.exit(0);
}

mkdirSync(binDir, {recursive: true});
const tempDir = path.join(toolsRoot, `pexels-download-${Date.now()}`);
const archivePath = path.join(tempDir, asset.name);
mkdirSync(tempDir, {recursive: true});

try {
  const url = `https://github.com/${PEXELS_CLI_REPOSITORY}/releases/download/${PEXELS_CLI_VERSION}/${asset.name}`;
  console.log(`正在下载 Pexels CLI ${PEXELS_CLI_VERSION} (${platformKey})...`);
  download(url, archivePath);

  const digest = createHash('sha256')
    .update(readFileSync(archivePath))
    .digest('hex');
  if (digest !== asset.sha256) {
    throw new Error(`Pexels CLI 校验失败：期望 ${asset.sha256}，实际 ${digest}`);
  }

  const extractedPath =
    process.platform === 'win32'
      ? extractWindows(archivePath, tempDir)
      : extractTar(archivePath, tempDir);
  rmSync(binaryPath, {force: true});
  renameSync(extractedPath, binaryPath);
  if (process.platform !== 'win32') {
    chmodSync(binaryPath, 0o755);
  }
  writeFileSync(
    versionPath,
    `${JSON.stringify(
      {
        version: PEXELS_CLI_VERSION,
        platform: platformKey,
        asset: asset.name,
        sha256: asset.sha256,
      },
      null,
      2
    )}\n`
  );
  console.log(`Pexels CLI 已安装：${binaryPath}`);
} finally {
  rmSync(tempDir, {recursive: true, force: true});
}

function installedVersionMatches() {
  if (!existsSync(versionPath)) {
    return false;
  }
  try {
    const metadata = JSON.parse(readFileSync(versionPath, 'utf8'));
    return (
      metadata.version === PEXELS_CLI_VERSION &&
      metadata.platform === platformKey &&
      metadata.sha256 === asset.sha256
    );
  } catch {
    return false;
  }
}

function extractTar(archive, destination) {
  const result = spawnSync('tar', ['-xzf', archive, '-C', destination], {
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error('无法解压 Pexels CLI 安装包，请确认系统提供 tar。');
  }
  const extracted = path.join(destination, 'pexels');
  if (!existsSync(extracted)) {
    throw new Error('Pexels CLI 安装包中没有找到 pexels。');
  }
  return extracted;
}

function download(url, destination) {
  if (process.platform === 'win32') {
    const result = spawnSync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        `$ProgressPreference='SilentlyContinue'; Invoke-WebRequest -UseBasicParsing -Uri '${url.replaceAll("'", "''")}' -OutFile '${destination.replaceAll("'", "''")}'`,
      ],
      {stdio: 'inherit'}
    );
    if (result.status !== 0) {
      throw new Error(`Pexels CLI 下载失败：${url}`);
    }
    return;
  }

  const result = spawnSync(
    'curl',
    [
      '-fL',
      '--retry',
      '6',
      '--retry-delay',
      '2',
      '--retry-all-errors',
      '--connect-timeout',
      '20',
      '--continue-at',
      '-',
      '-o',
      destination,
      url,
    ],
    {stdio: 'inherit'}
  );
  if (result.status !== 0) {
    throw new Error(
      `Pexels CLI 下载失败：${url}\n请检查网络，或设置 PEXELS_CLI_PATH 使用已有二进制。`
    );
  }
}

function extractWindows(archive, destination) {
  const result = spawnSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `Expand-Archive -LiteralPath '${archive.replaceAll("'", "''")}' -DestinationPath '${destination.replaceAll("'", "''")}' -Force`,
    ],
    {stdio: 'inherit'}
  );
  if (result.status !== 0) {
    throw new Error('无法解压 Pexels CLI Windows 安装包。');
  }
  const extracted = path.join(destination, 'pexels.exe');
  if (!existsSync(extracted)) {
    throw new Error('Pexels CLI 安装包中没有找到 pexels.exe。');
  }
  return extracted;
}
