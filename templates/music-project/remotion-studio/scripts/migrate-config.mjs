import fs from 'node:fs';
import path from 'node:path';

const studioRoot = path.resolve(import.meta.dirname, '..');
const projectRoot = path.resolve(studioRoot, '..');
const legacyPath = path.join(projectRoot, 'config.json');
const projectPath = path.join(projectRoot, 'project.json');
const scenesPath = path.join(projectRoot, 'scenes.json');
const selectionDir = path.join(projectRoot, 'selections');
const videoSelectionPath = path.join(selectionDir, 'video.json');
const effectSelectionPath = path.join(selectionDir, 'effects.json');

if (!fs.existsSync(legacyPath)) {
  throw new Error(`没有找到旧配置：${legacyPath}`);
}

const legacy = JSON.parse(fs.readFileSync(legacyPath, 'utf8'));
const slug = path.basename(projectRoot).toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
const song = legacy.song_info ?? {};

const normalizeCandidate = (candidate) => ({
  id: String(candidate.id),
  provider: candidate.provider ?? 'pexels',
  title: candidate.title ?? candidate.description ?? String(candidate.id),
  preview_url: candidate.preview_url ?? candidate.download_url ?? '',
  source_url: candidate.source_url ?? candidate.url ?? '',
  download_url: candidate.download_url ?? '',
  thumbnail_url: candidate.thumbnail_url ?? candidate.image ?? '',
  duration: Math.max(0.001, Number(candidate.duration ?? 0.001)),
  width: Math.max(1, Number(candidate.width ?? 1)),
  height: Math.max(1, Number(candidate.height ?? 1)),
  author: candidate.author ?? '',
  license: candidate.license ?? 'Pexels License',
  ...(candidate.quality ? {quality: String(candidate.quality)} : {}),
  ...(candidate.preview_quality
    ? {preview_quality: String(candidate.preview_quality)}
    : {}),
});

const scenes = (legacy.scenes ?? []).map((scene, index) => ({
  id: Number(scene.id ?? index + 1),
  scene_name: scene.scene_name ?? `scene-${String(index + 1).padStart(2, '0')}`,
  start: Number(scene.start ?? 0),
  end: Math.max(Number(scene.end ?? 0), Number(scene.start ?? 0) + 0.001),
  lyrics: scene.lyrics ?? '',
  mood: Array.isArray(scene.mood)
    ? scene.mood
    : String(scene.mood ?? '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
  search_queries: scene.search_queries ?? scene.search_keywords ?? ['cinematic'],
  candidates: (scene.candidates ?? []).map(normalizeCandidate),
}));

const selections = (legacy.scenes ?? []).map((scene) => {
  const selected = scene.selected_video;
  let candidate = null;
  if (selected?.video_id) {
    candidate = (scene.candidates ?? []).find(
      (item) => String(item.id) === String(selected.video_id)
    );
  }
  if (!candidate && selected?.candidate_index) {
    candidate = (scene.candidates ?? [])[Number(selected.candidate_index) - 1];
  }
  return {
    scene_name: scene.scene_name,
    provider: candidate ? candidate.provider ?? 'pexels' : null,
    candidate_id: candidate ? String(candidate.id) : null,
    file_path: selected?.file_path ?? null,
  };
});

const project = {
  schema_version: '1.0',
  project_id: slug,
  title: song.title ?? path.basename(projectRoot),
  language: song.language ?? 'en',
  audio: {
    file: song.audio_path ?? 'song.mp3',
    lyrics_file: 'lyrics.txt',
    lrc_file: song.lrc_path ?? 'lyrics.lrc',
    duration:
      Number(song.duration) > 0 ? Number(song.duration) : null,
  },
  video_providers: [
    {id: 'pexels', enabled: true, priority: 10, options: {}},
    {
      id: 'local',
      enabled: true,
      priority: 20,
      options: {directory: 'local-videos'},
    },
  ],
  render: {width: 1920, height: 1080, fps: 30, concurrency: 2},
};

fs.mkdirSync(selectionDir, {recursive: true});
fs.writeFileSync(projectPath, `${JSON.stringify(project, null, 2)}\n`);
fs.writeFileSync(
  scenesPath,
  `${JSON.stringify({schema_version: '1.0', scenes}, null, 2)}\n`
);
fs.writeFileSync(
  videoSelectionPath,
  `${JSON.stringify(
    {
      schema_version: '1.0',
      generated_at: new Date().toISOString(),
      scenes: selections,
    },
    null,
    2
  )}\n`
);
if (!fs.existsSync(effectSelectionPath)) {
  fs.writeFileSync(
    effectSelectionPath,
    `${JSON.stringify(
      {
        schema_version: '1.0',
        generated_at: new Date().toISOString(),
        scenes: [],
      },
      null,
      2
    )}\n`
  );
}

console.log(
  JSON.stringify(
    {
      source: legacyPath,
      project: projectPath,
      scenes: scenesPath,
      video_selection: videoSelectionPath,
      migrated_scenes: scenes.length,
    },
    null,
    2
  )
);
