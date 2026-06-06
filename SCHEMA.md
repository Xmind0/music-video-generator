# 数据 Schema

## 为什么拆分

旧版 `config.json` 同时保存歌曲信息、场景规划、候选视频和人工选择。
任何工具修改它，都可能覆盖其他阶段的数据。

新结构按职责拆分：

```text
project.json
scenes.json
selections/video.json
selections/effects.json
schemas/
```

所有文件使用 `schema_version: "1.0"`，并禁止未声明字段。

## 文件职责

### `project.json`

保存稳定的项目设置：

- 项目标识、标题与语言
- 音频和歌词文件
- 视频 Provider、优先级和选项
- 输出尺寸、帧率与并发数

### `scenes.json`

保存场景规划以及搜索产生的候选。不同视频来源必须输出统一的
`VideoCandidate`：

```json
{
  "id": "35999366",
  "provider": "pexels",
  "title": "adjusting smart thermostat",
  "preview_url": "https://example.com/preview.mp4",
  "source_url": "https://www.pexels.com/video/35999366",
  "download_url": "https://example.com/video.mp4",
  "thumbnail_url": "https://example.com/image.jpg",
  "duration": 8,
  "width": 3840,
  "height": 2160,
  "author": "Creator",
  "license": "Pexels License"
}
```

### `selections/video.json`

保存人工选择。选择依据是稳定键，而不是页面中的排列位置：

```json
{
  "scene_name": "scene-01",
  "provider": "pexels",
  "candidate_id": "35999366",
  "file_path": "videos/scene-01-pexels-35999366.mp4"
}
```

未选择时三个值均为 `null`，普通校验允许这种状态，最终渲染校验不允许。

### `selections/effects.json`

保存每个场景的特效和参数：

```json
{
  "scene_name": "scene-01",
  "effect_id": "glass-echo",
  "parameters": {
    "intensity": 0.4
  }
}
```

`effect_id: null` 表示不使用特效。

## 命令

```bash
# 开发阶段结构校验
npm run schema:validate

# 最终渲染检查，同时验证视频文件存在
npm run schema:final

# 将旧 config.json 转换为新结构
npm run schema:migrate
```

校验器还会检查：

- 场景结束时间晚于开始时间
- 场景名称存在且不重复选择
- `provider + candidate_id` 能在候选列表中找到
- 候选 ID 在单个场景中不重复
- Provider、候选 ID 和文件路径的空值状态一致

## Provider 接口

Provider 位于 `tools/providers/`。第一版包括：

- `pexels`
- `local`

Provider 至少实现：

```python
class VideoProvider:
    id: str

    def search(self, query: str, limit: int) -> list[dict]:
        ...

    def validate(self, candidate: dict) -> list[str]:
        ...
```

新增 Provider 时，应输出符合 `video-candidate.schema.json` 的候选数据，
并在 `configured_providers()` 中注册。

Pexels Provider 不绑定全局安装路径。它依次查找 `PEXELS_CLI_PATH`、
生成器祖先目录中的 `.tools/bin/pexels`，最后才查找系统 `PATH`。
