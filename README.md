# Music Video Generator

一个基于 Whisper、Pexels、FFmpeg 和 Remotion 的音乐 MV 项目生成器。

这个仓库只保存生成器、通用模板、公共特效和文档，不保存任何具体歌曲项目。

## 创建音乐项目

克隆仓库后运行：

```bash
npm run setup
npm run create -- my-new-song
```

`npm run setup` 会根据操作系统下载固定版本的 Pexels CLI 到
`.tools/bin/pexels`，并校验 SHA-256。创建项目时也会自动执行这一步，
所以通常直接运行 `npm run create` 即可。

命令会创建：

```text
my-new-song/
├── project.json
├── scenes.json
├── schemas/
├── selections/
│   ├── video.json
│   └── effects.json
├── requirements.txt
├── tools/
├── local-videos/
├── videos/
└── remotion-studio/
    ├── public/videos -> ../../videos
    ├── scripts/
    ├── src/
    └── package.json
```

默认会自动安装 Remotion 依赖。只创建文件、不安装依赖：

```bash
npm run create -- my-new-song --no-install
```

也可以直接告诉 Codex：

```text
帮我创建一个名为 my-new-song 的音乐项目
```

## 环境依赖

- Node.js 18+
- Python 3
- FFmpeg
- `whisper-timestamped`
- Whisper `small.en` 模型

安装示例：

```bash
brew install ffmpeg
npm run setup
npm run pexels -- auth login <PEXELS_API_KEY>
python3 -m pip install -r templates/music-project/requirements.txt
```

也可以只设置环境变量，不写入配置文件：

```bash
export PEXELS_TOKEN="<PEXELS_API_KEY>"
```

生成器按以下顺序寻找 Pexels CLI：

1. `PEXELS_CLI_PATH`
2. 仓库的 `.tools/bin/pexels`
3. 系统 `PATH` 中的 `pexels`

CLI 源码来自
[agynio/pexels-cli](https://github.com/agynio/pexels-cli)，当前固定为
`v0.1.1`。仓库不会提交二进制或 API Key。

## 生成 MV

创建项目后，将以下文件放入项目根目录：

```text
song.mp3
lyrics.txt
```

然后进入 `remotion-studio/`：

```bash
npm run lyrics:align
npm run lyrics:sync
npm run schema:validate
npm run videos:select
open ../video-selection.html
npm run videos:apply
npm run effects:select
open ../effect-selection.html
npm run effects:apply
npm run preview:scenes
npm run render
```

网页通过 `file://` 打开时，将下载的 `video-selection.json` 或
`effect-selection.json` 放在项目根目录，再运行对应的 `videos:apply`
或 `effects:apply`。

`npm run render` 会先执行最终 Schema 检查，未选视频或视频文件缺失时停止渲染。

## 数据结构

- `project.json`：歌曲、语言、素材 Provider 和渲染设置。
- `scenes.json`：场景、搜索词和不同来源返回的候选视频。
- `selections/video.json`：使用 `provider + candidate_id` 保存视频选择。
- `selections/effects.json`：每个场景的特效与参数。
- `schemas/`：上述文件的 JSON Schema。

旧项目可以在 `remotion-studio/` 中运行：

```bash
npm run schema:migrate
```

Schema 设计与扩展说明见 [SCHEMA.md](./SCHEMA.md)。

## 仓库结构

```text
music-video-generator/
├── AGENTS.md
├── scripts/
│   └── create-project.mjs
├── templates/
│   └── music-project/
├── shared/
│   ├── ato-effects/
│   └── motion-effects/
└── docs/
```

## 技术流程

1. Whisper 为歌词生成时间戳。
2. 根据歌词划分场景并生成 Pexels 搜索词。
3. 在本地 HTML 中选择每个场景的视频。
4. 下载选中素材并同步到 Remotion。
5. 在本地 HTML 中选择每个场景的特效。
6. 先渲染分场景预览，确认后再渲染完整 MV。

## 参与贡献

项目不仅可以扩展特效，也计划支持更多视频来源、歌词对齐器、场景规划器、字幕主题、音频分析器和完整 MV 模板。

详细方向和实施顺序见 [开源贡献与扩展计划](./CONTRIBUTION_ROADMAP.md)。

## License

MIT
