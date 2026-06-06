# Codex 项目说明

## 创建音乐项目

当用户要求“创建一个音乐项目”“新建一首歌的 MV 项目”或表达相同意图时：

1. 将项目名整理成英文 slug，例如 `my-new-song`。
2. 在仓库根目录运行：

   ```bash
   npm run create -- my-new-song
   ```

3. 创建命令会自动安装仓库固定版本的 Pexels CLI；不要要求用户全局安装。
4. 不要手工复制现有歌曲项目。
5. 不要把生成的歌曲项目提交到生成器仓库。
6. 创建后提醒用户把 `song.mp3` 和 `lyrics.txt` 放进项目根目录。

生成的项目包含歌词对齐、Pexels 视频选择、特效选择、分场景预览和 Remotion 最终渲染流程。

新项目的数据源是 `project.json`、`scenes.json` 和 `selections/`。
不要重新引入把全部状态塞进 `config.json` 的实现。运行最终渲染前应先通过
`npm run schema:final`。
