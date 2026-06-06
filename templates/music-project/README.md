# __PROJECT_NAME__

## 准备素材

把以下文件放在当前目录：

```text
song.mp3
lyrics.txt
```

项目默认处理英文歌曲，使用 Whisper `small.en`。

Pexels Provider 会优先使用生成器根目录 `.tools/bin/pexels` 中的固定版本。
如项目被单独移动，可设置 `PEXELS_CLI_PATH`，或把 `pexels` 安装到系统
`PATH`。认证使用 `PEXELS_TOKEN`、`PEXELS_API_KEY` 或 Pexels CLI 用户配置。

## 运行流程

```bash
cd remotion-studio

npm run lyrics:align
npm run lyrics:sync
npm run schema:validate

npm run videos:select
open ../video-selection.html

# 下载页面中选中的视频
npm run videos:apply

npm run effects:select
open ../effect-selection.html
npm run effects:apply

# 分场景检查
npm run preview:scenes

# 最终渲染
npm run render
```

视频真实存放于根目录 `videos/`，`remotion-studio/public/videos`
是指向该目录的软链接。

`project.json` 保存项目设置，`scenes.json` 保存场景与候选素材，
`selections/` 保存人工选择。视频选择使用稳定的
`provider + candidate_id`，不会因候选顺序改变而失效。

要加入自己的素材，把视频放入 `local-videos/`。本地 Provider 和
Pexels Provider 会按照 `project.json` 的配置共同提供候选。

如果这是旧版项目并且仍使用 `config.json`：

```bash
npm run schema:migrate
```
