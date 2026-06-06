import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const studioRoot = path.resolve(import.meta.dirname, '..');
const projectRoot = path.resolve(studioRoot, '..');
const projectPath = path.join(projectRoot, 'project.json');
const scenesPath = path.join(projectRoot, 'scenes.json');
const videoSelectionPath = path.join(projectRoot, 'selections', 'video.json');
const effectSelectionPath = path.join(projectRoot, 'selections', 'effects.json');
const publicDir = path.join(studioRoot, 'public');
const publicSong = path.join(publicDir, 'song.mp3');
const publicDemo = path.join(publicDir, 'demo.mp3');
const sourceSong = path.join(projectRoot, 'song.mp3');
const sceneConfigPath = path.join(studioRoot, 'src', 'sceneConfig.ts');
const effectConfigPath = path.join(studioRoot, 'src', 'effectSelection.ts');
const musicVideoPath = path.join(studioRoot, 'src', 'MusicVideo.tsx');

const formatNumber = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return '0';
  }
  return Number(number.toFixed(3)).toString();
};

const escapeTs = (value) => String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

const ffprobeDuration = (filePath) => {
  if (!fs.existsSync(filePath)) {
    return null;
  }

  try {
    const output = execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]).toString();
    const duration = Number(output.trim());
    return Number.isFinite(duration) ? duration : null;
  } catch {
    return null;
  }
};

for (const requiredPath of [projectPath, scenesPath, videoSelectionPath]) {
  if (!fs.existsSync(requiredPath)) {
    throw new Error(`Missing ${requiredPath}`);
  }
}

const project = JSON.parse(fs.readFileSync(projectPath, 'utf8'));
const scenes = JSON.parse(fs.readFileSync(scenesPath, 'utf8')).scenes ?? [];
const videoSelections =
  JSON.parse(fs.readFileSync(videoSelectionPath, 'utf8')).scenes ?? [];
const effectSelections = fs.existsSync(effectSelectionPath)
  ? JSON.parse(fs.readFileSync(effectSelectionPath, 'utf8')).scenes ?? []
  : [];
const videosByScene = new Map(
  videoSelections.map((selection) => [selection.scene_name, selection])
);
const songDuration = ffprobeDuration(sourceSong);
const configuredDuration = Number(project.audio?.duration ?? 0);
const totalDuration =
  songDuration ??
  (Number.isFinite(configuredDuration) && configuredDuration > 0 ? configuredDuration : 1);

fs.mkdirSync(publicDir, {recursive: true});
if (fs.existsSync(sourceSong)) {
  fs.copyFileSync(sourceSong, publicSong);

  try {
    execFileSync('ffmpeg', [
      '-y',
      '-i',
      sourceSong,
      '-t',
      '20',
      '-acodec',
      'libmp3lame',
      publicDemo,
    ], {stdio: 'ignore'});
  } catch {
    fs.copyFileSync(sourceSong, publicDemo);
  }
}

const sceneLines = [
  'export interface SceneConfig {',
  '  id: number;',
  '  name: string;',
  '  start: number;',
  '  end: number;',
  '  videoFile: string;',
  '  sourceDuration: number;',
  '}',
  '',
  'export const scenes: SceneConfig[] = [',
];

for (const scene of scenes) {
  const selected = videosByScene.get(scene.scene_name);
  if (!selected?.file_path) {
    continue;
  }

  const videoFile = path.basename(selected.file_path);
  const videoPath = path.join(projectRoot, selected.file_path);
  const candidate = scene.candidates?.find(
    (item) =>
      item.provider === selected.provider &&
      String(item.id) === String(selected.candidate_id)
  );
  const sourceDuration =
    ffprobeDuration(videoPath) ?? candidate?.duration ?? scene.end - scene.start;

  sceneLines.push('  {');
  sceneLines.push(`    id: ${Number(scene.id)},`);
  sceneLines.push(`    name: '${escapeTs(scene.scene_name)}',`);
  sceneLines.push(`    start: ${formatNumber(scene.start)},`);
  sceneLines.push(`    end: ${formatNumber(scene.end)},`);
  sceneLines.push(`    videoFile: '${escapeTs(videoFile)}',`);
  sceneLines.push(`    sourceDuration: ${formatNumber(sourceDuration)},`);
  sceneLines.push('  },');
}

sceneLines.push('];', '');
fs.writeFileSync(sceneConfigPath, sceneLines.join('\n'));

const effectLines = [
  "import type {VisualStyle} from './MusicPulse';",
  '',
  'export type SceneEffect = VisualStyle | null;',
  '',
  'export const sceneEffects: Record<string, SceneEffect> = {',
];
for (const selection of effectSelections) {
  const value = selection.effect_id
    ? `'${escapeTs(selection.effect_id)}'`
    : 'null';
  effectLines.push(`  '${escapeTs(selection.scene_name)}': ${value},`);
}
effectLines.push('};', '');
fs.writeFileSync(effectConfigPath, effectLines.join('\n'));

const musicVideo = fs.readFileSync(musicVideoPath, 'utf8');
const updatedMusicVideo = musicVideo.replace(
  /const TOTAL_DURATION = [0-9.]+;/,
  `const TOTAL_DURATION = ${formatNumber(totalDuration)};`
);
fs.writeFileSync(musicVideoPath, updatedMusicVideo);

console.log(
  JSON.stringify(
    {
      sceneConfig: sceneConfigPath,
      scenes: videoSelections.filter((selection) => selection.file_path).length,
      duration: totalDuration,
      publicSong: fs.existsSync(publicSong),
      publicDemo: fs.existsSync(publicDemo),
    },
    null,
    2
  )
);
