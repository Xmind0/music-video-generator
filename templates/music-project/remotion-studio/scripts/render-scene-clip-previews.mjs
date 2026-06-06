import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const sceneNames = [
  'scene-01',
  'scene-02',
  'scene-03',
  'scene-04',
  'scene-05',
  'scene-06',
  'scene-07',
  'scene-08',
];

const outputDir = resolve(process.cwd(), 'output', 'scene-previews');
mkdirSync(outputDir, {recursive: true});

for (const sceneName of sceneNames) {
  const outputPath = resolve(outputDir, `${sceneName}.mp4`);
  const props = JSON.stringify({sceneName});

  console.log(`Rendering ${sceneName} -> ${outputPath}`);
  const result = spawnSync(
    'npx',
    [
      'remotion',
      'render',
      'src/index.ts',
      'scene-clip-preview',
      outputPath,
      `--props=${props}`,
      '--concurrency=2',
      '--overwrite',
    ],
    {
      cwd: process.cwd(),
      stdio: 'inherit',
    }
  );

  if (result.status !== 0) {
    throw new Error(`Failed to render ${sceneName}`);
  }
}

console.log(`Scene previews written to ${outputDir}`);
