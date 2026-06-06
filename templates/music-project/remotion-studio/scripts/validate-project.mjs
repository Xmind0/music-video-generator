import fs from 'node:fs';
import path from 'node:path';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const studioRoot = path.resolve(import.meta.dirname, '..');
const projectRoot = path.resolve(studioRoot, '..');
const schemaRoot = path.join(projectRoot, 'schemas');
const finalMode = process.argv.includes('--final');

const targets = [
  ['project.json', 'project.schema.json'],
  ['scenes.json', 'scenes.schema.json'],
  ['selections/video.json', 'video-selection.schema.json'],
  ['selections/effects.json', 'effect-selection.schema.json'],
];

const schemaFiles = fs
  .readdirSync(schemaRoot)
  .filter((file) => file.endsWith('.schema.json'));
const schemas = schemaFiles.map((file) =>
  JSON.parse(fs.readFileSync(path.join(schemaRoot, file), 'utf8'))
);

const ajv = new Ajv({allErrors: true, strict: true});
addFormats(ajv);
for (const schema of schemas) {
  ajv.addSchema(schema);
}

const errors = [];
const parsed = {};

for (const [dataFile, schemaFile] of targets) {
  const dataPath = path.join(projectRoot, dataFile);
  if (!fs.existsSync(dataPath)) {
    errors.push(`${dataFile}: 文件不存在`);
    continue;
  }

  const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  parsed[dataFile] = data;
  const schema = schemas.find((item) => item.$id?.endsWith(`/${schemaFile}`));
  const validate = ajv.getSchema(schema?.$id);
  if (!validate) {
    errors.push(`${dataFile}: 找不到 ${schemaFile}`);
    continue;
  }

  if (!validate(data)) {
    for (const error of validate.errors ?? []) {
      const location = error.instancePath || '/';
      errors.push(`${dataFile}${location}: ${error.message}`);
    }
  }
}

const scenes = parsed['scenes.json']?.scenes ?? [];
const selections = parsed['selections/video.json']?.scenes ?? [];
const effectSelections = parsed['selections/effects.json']?.scenes ?? [];
const sceneNames = new Set(scenes.map((scene) => scene.scene_name));
const selectionNames = new Set();

for (const selection of selections) {
  if (!sceneNames.has(selection.scene_name)) {
    errors.push(
      `selections/video.json: ${selection.scene_name} 不存在于 scenes.json`
    );
  }
  if (selectionNames.has(selection.scene_name)) {
    errors.push(
      `selections/video.json: ${selection.scene_name} 出现了重复选择`
    );
  }
  selectionNames.add(selection.scene_name);

  if ((selection.provider === null) !== (selection.candidate_id === null)) {
    errors.push(
      `selections/video.json: ${selection.scene_name} 的 provider 和 candidate_id 必须同时为空或同时存在`
    );
  }

  if (selection.candidate_id) {
    const scene = scenes.find((item) => item.scene_name === selection.scene_name);
    const candidate = scene?.candidates.find(
      (item) =>
        item.provider === selection.provider &&
        item.id === selection.candidate_id
    );
    if (!candidate) {
      errors.push(
        `selections/video.json: ${selection.scene_name} 找不到候选 ${selection.provider}:${selection.candidate_id}`
      );
    }
  }
}

for (const scene of scenes) {
  if (scene.end <= scene.start) {
    errors.push(`scenes.json: ${scene.scene_name} 的 end 必须大于 start`);
  }
  const candidateKeys = new Set();
  for (const candidate of scene.candidates) {
    const key = `${candidate.provider}:${candidate.id}`;
    if (candidateKeys.has(key)) {
      errors.push(`scenes.json: ${scene.scene_name} 存在重复候选 ${key}`);
    }
    candidateKeys.add(key);
  }
}

const effectSceneNames = new Set();
for (const selection of effectSelections) {
  if (!sceneNames.has(selection.scene_name)) {
    errors.push(
      `selections/effects.json: ${selection.scene_name} 不存在于 scenes.json`
    );
  }
  if (effectSceneNames.has(selection.scene_name)) {
    errors.push(
      `selections/effects.json: ${selection.scene_name} 出现了重复选择`
    );
  }
  effectSceneNames.add(selection.scene_name);
}

if (finalMode) {
  for (const scene of scenes) {
    const selection = selections.find(
      (item) => item.scene_name === scene.scene_name
    );
    if (!selection?.candidate_id || !selection.file_path) {
      errors.push(`最终渲染检查: ${scene.scene_name} 尚未选择并下载视频`);
      continue;
    }
    const videoPath = path.join(projectRoot, selection.file_path);
    if (!fs.existsSync(videoPath) || fs.statSync(videoPath).size <= 1024) {
      errors.push(`最终渲染检查: ${selection.file_path} 不存在或文件无效`);
    }
  }
}

if (errors.length > 0) {
  console.error(`Schema 校验失败，共 ${errors.length} 个问题：`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

console.log(
  `Schema 校验通过：${scenes.length} 个场景${finalMode ? '，满足最终渲染要求' : ''}`
);
