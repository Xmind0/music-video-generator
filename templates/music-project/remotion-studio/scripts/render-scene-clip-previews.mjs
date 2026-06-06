import {mkdirSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const projectRoot = resolve(process.cwd(), '..');
const sceneNames = JSON.parse(
  readFileSync(resolve(projectRoot, 'scenes.json'), 'utf8')
).scenes.map((scene) => scene.scene_name);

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
