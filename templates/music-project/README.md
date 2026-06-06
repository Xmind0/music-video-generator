# __PROJECT_NAME__

## 准备素材

把以下文件放在当前目录：

```text
song.mp3
lyrics.txt
```

项目默认处理英文歌曲，使用 Whisper `small.en`。

## 运行流程

```bash
cd remotion-studio

npm run lyrics:align
npm run lyrics:sync

npm run videos:select
open ../video-selection.html

# 下载页面中选中的视频
npm run videos:apply

npm run effects:select
open ../effect-selection.html

# 分场景检查
npm run preview:scenes

# 最终渲染
npm run render
```

视频真实存放于根目录 `videos/`，`remotion-studio/public/videos`
是指向该目录的软链接。
