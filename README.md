# Music Video Generator

一个基于 Whisper、Pexels、FFmpeg 和 Remotion 的音乐 MV 项目生成器。

这个仓库只保存生成器、通用模板、公共特效和文档，不保存任何具体歌曲项目。

## 创建音乐项目

克隆仓库后运行：

```bash
npm run create -- my-new-song
```

命令会创建：

```text
my-new-song/
├── config.json
├── requirements.txt
├── tools/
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
- Pexels CLI
- `whisper-timestamped`
- Whisper `small.en` 模型

安装示例：

```bash
brew install ffmpeg
npm install -g @pexels/cli
pexels auth login <PEXELS_API_KEY>
python3 -m pip install -r templates/music-project/requirements.txt
```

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
npm run videos:select
open ../video-selection.html
npm run videos:apply
npm run effects:select
open ../effect-selection.html
npm run preview:scenes
npm run render
```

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

## License

MIT
