import fs from 'node:fs';
import path from 'node:path';

const studioRoot = path.resolve(import.meta.dirname, '..');
const projectRoot = path.resolve(studioRoot, '..');
const downloadedPath = path.join(projectRoot, 'effect-selection.json');
const targetPath = path.join(projectRoot, 'selections', 'effects.json');
const sourcePath = fs.existsSync(downloadedPath) ? downloadedPath : targetPath;

if (!fs.existsSync(sourcePath)) {
  throw new Error(
    `没有找到特效选择文件。请将网页下载的 effect-selection.json 放到 ${projectRoot}`
  );
}

const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
const normalized = {
  schema_version: '1.0',
  generated_at: source.generated_at ?? new Date().toISOString(),
  scenes: (source.scenes ?? []).map((item) => ({
    scene_name: item.scene_name,
    effect_id: item.effect_id ?? null,
    parameters: item.parameters ?? {},
  })),
};

fs.mkdirSync(path.dirname(targetPath), {recursive: true});
fs.writeFileSync(targetPath, `${JSON.stringify(normalized, null, 2)}\n`);
console.log(`特效选择已写入 ${targetPath}`);
