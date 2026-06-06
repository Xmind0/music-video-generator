import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const projectRoot = path.resolve(import.meta.dirname, '..', '..');
const studioRoot = path.resolve(import.meta.dirname, '..');
const lrcPath = path.join(projectRoot, 'lyrics.lrc');
const audioPath = path.join(projectRoot, 'song.mp3');
const outputPath = path.join(studioRoot, 'src', 'generatedLyrics.ts');

const parseTimestamp = (minutes, seconds) =>
  Number(minutes) * 60 + Number(seconds);

const formatNumber = (value) => {
  const fixed = value.toFixed(2);
  return fixed.endsWith('00') ? value.toFixed(1) : fixed;
};

const escapeText = (text) =>
  text.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

if (!fs.existsSync(lrcPath)) {
  throw new Error(`LRC file not found: ${lrcPath}`);
}

if (!fs.existsSync(audioPath)) {
  throw new Error(`Audio file not found: ${audioPath}`);
}

const audioDuration = Number(
  execFileSync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    audioPath,
  ]).toString()
);

const entries = fs
  .readFileSync(lrcPath, 'utf8')
  .split(/\r?\n/)
  .map((line) => line.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.+)$/))
  .filter(Boolean)
  .map((match) => ({
    startTime: parseTimestamp(match[1], match[2]),
    text: match[3].trim(),
  }));

if (entries.length === 0) {
  throw new Error(`No timestamped lyric lines found in ${lrcPath}`);
}

const lines = [
  'export interface LyricLine {',
  '  startTime: number;',
  '  endTime: number;',
  '  text: string;',
  '}',
  '',
  'export const lyrics: LyricLine[] = [',
];

for (let index = 0; index < entries.length; index += 1) {
  const current = entries[index];
  const next = entries[index + 1];
  const endTime = next ? next.startTime : audioDuration;
  lines.push(
    `  {startTime: ${formatNumber(current.startTime)}, endTime: ${formatNumber(
      endTime
    )}, text: '${escapeText(current.text)}'},`
  );
}

lines.push('];', '');
fs.writeFileSync(outputPath, lines.join('\n'));
console.log(`Generated ${outputPath} from ${lrcPath}`);
