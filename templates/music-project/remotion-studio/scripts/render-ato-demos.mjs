import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const projectRoot = resolve(process.cwd(), '../..');
const presetsPath = resolve(projectRoot, 'shared/ato-effects/ato-presets.json');
const demoDir = resolve(projectRoot, 'shared/ato-effects/demos');
const frameRange = process.env.ATO_DEMO_FRAMES ?? '0-120';
const scale = process.env.ATO_DEMO_SCALE ?? '0.45';
const concurrency = process.env.ATO_DEMO_CONCURRENCY ?? '2';

if (!existsSync(presetsPath)) {
  throw new Error(`Cannot find ATO preset file: ${presetsPath}`);
}

mkdirSync(demoDir, {recursive: true});

const presets = JSON.parse(readFileSync(presetsPath, 'utf8'));
const rows = [];

for (const preset of presets) {
  const compositionId = `preview-${preset.id}`;
  const outputPath = resolve(demoDir, `${preset.id}.mp4`);

  console.log(`\nRendering ${preset.name} -> ${outputPath}`);

  const result = spawnSync(
    'npx',
    [
      'remotion',
      'render',
      'src/index.ts',
      compositionId,
      outputPath,
      `--frames=${frameRange}`,
      `--scale=${scale}`,
      `--concurrency=${concurrency}`,
      '--overwrite',
    ],
    {
      cwd: process.cwd(),
      stdio: 'inherit',
    }
  );

  if (result.status !== 0) {
    throw new Error(`Failed to render ${compositionId}`);
  }

  rows.push({
    id: preset.id,
    name: preset.name,
    mood: preset.mood,
    use: preset.use,
    file: `demos/${preset.id}.mp4`,
  });
}

const indexLines = [
  '# Chill ATO Demo Index',
  '',
  `Generated from frames ${frameRange} at scale ${scale}.`,
  '',
  '| Effect ID | Name | Mood | Use | Demo |',
  '| --- | --- | --- | --- | --- |',
  ...rows.map(
    (row) =>
      `| \`${row.id}\` | ${row.name} | ${row.mood} | ${row.use} | [${row.file}](${row.file}) |`
  ),
  '',
];

writeFileSync(resolve(demoDir, 'README.md'), indexLines.join('\n'));
console.log(`\nATO demo index written to ${resolve(demoDir, 'README.md')}`);
