import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const studioRoot = path.resolve(import.meta.dirname, '..');
const projectRoot = path.resolve(studioRoot, '..');
const configPath = path.join(projectRoot, 'config.json');
const publicDir = path.join(studioRoot, 'public');
const publicSong = path.join(publicDir, 'song.mp3');
const publicDemo = path.join(publicDir, 'demo.mp3');
const sourceSong = path.join(projectRoot, 'song.mp3');
const sceneConfigPath = path.join(studioRoot, 'src', 'sceneConfig.ts');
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

if (!fs.existsSync(configPath)) {
  throw new Error(`Missing ${configPath}`);
}

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const scenes = config.scenes ?? [];
const songDuration = ffprobeDuration(sourceSong);
const configuredDuration = Number(config.song_info?.duration ?? 0);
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
  const selected = scene.selected_video;
  if (!selected?.file_path) {
    continue;
  }

  const videoFile = path.basename(selected.file_path);
  const videoPath = path.join(projectRoot, selected.file_path);
  const sourceDuration = ffprobeDuration(videoPath) ?? selected.duration ?? scene.end - scene.start;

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
      scenes: scenes.filter((scene) => scene.selected_video?.file_path).length,
      duration: totalDuration,
      publicSong: fs.existsSync(publicSong),
      publicDemo: fs.existsSync(publicDemo),
    },
    null,
    2
  )
);
