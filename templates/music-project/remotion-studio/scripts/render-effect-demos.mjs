import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const projectRoot = resolve(process.cwd(), '../..');
const presetsPath = resolve(projectRoot, 'shared/motion-effects/effect-presets.json');
const demoDir = resolve(projectRoot, 'shared/motion-effects/demos');
const frameRange = process.env.EFFECT_DEMO_FRAMES ?? '0-120';
const scale = process.env.EFFECT_DEMO_SCALE ?? '0.45';
const concurrency = process.env.EFFECT_DEMO_CONCURRENCY ?? '2';

if (!existsSync(presetsPath)) {
  throw new Error(`Cannot find preset file: ${presetsPath}`);
}

mkdirSync(demoDir, {recursive: true});

const presets = JSON.parse(readFileSync(presetsPath, 'utf8'));
const expectedDemoFiles = new Set(presets.map((preset) => `${preset.id}.mp4`));

for (const fileName of readdirSync(demoDir)) {
  if (fileName.endsWith('.mp4') && !expectedDemoFiles.has(fileName)) {
    unlinkSync(resolve(demoDir, fileName));
    console.log(`Removed stale motion demo ${fileName}`);
  }
}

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
    family: preset.family,
    mood: preset.mood,
    file: `demos/${preset.id}.mp4`,
  });
}

const indexLines = [
  '# Motion Effect Demo Index',
  '',
  `Generated from frames ${frameRange} at scale ${scale}.`,
  '',
  '| Effect ID | Name | Family | Mood | Demo |',
  '| --- | --- | --- | --- | --- |',
  ...rows.map(
    (row) =>
      `| \`${row.id}\` | ${row.name} | ${row.family} | ${row.mood} | [${row.file}](${row.file}) |`
  ),
  '',
];

writeFileSync(resolve(demoDir, 'README.md'), indexLines.join('\n'));
console.log(`\nDemo index written to ${resolve(demoDir, 'README.md')}`);
