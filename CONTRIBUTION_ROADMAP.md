# 开源贡献与扩展计划

## 目标

把当前项目从“能够生成 MV 的固定流程”，逐步建设成一个可扩展的音乐视频生成框架。

贡献者不需要修改整条流水线，只需要按照统一接口添加一个视频来源、特效、场景规划策略、字幕样式或导出模板，就能被项目创建器和选择页面识别。

## 可贡献的方向

### 1. 视频来源

当前默认使用 Pexels，后续应支持多个素材 Provider：

- Pexels
- Pixabay
- Unsplash 图片与图片动效
- Internet Archive
- 用户本地视频目录
- 自建对象存储或素材库
- AI 视频生成服务

每个 Provider 统一实现：

```text
search(query, options) -> candidates
getPreview(candidate) -> previewUrl
download(candidate, target) -> localFile
validate(candidate) -> result
```

候选素材统一包含：

```text
id
provider
title
preview_url
source_url
download_url
duration
width
height
license
author
```

选择页面应支持按来源筛选、混合搜索、素材许可展示和失败后切换备用来源。

### 2. 歌词与语音对齐

当前默认使用 `whisper-timestamped` 和 `small.en`，可扩展：

- Whisper 不同模型和语言
- faster-whisper
- stable-ts
- 已有 LRC、SRT、VTT 导入
- 纯音乐节拍分析
- 人声分离后再识别
- 手工时间轴校正页面

统一输出带行级或词级时间戳的中间格式，Remotion 不直接依赖某一种识别工具。

### 3. 场景规划

把目前基于歌词段落和关键词的规则拆成独立 Planner：

- 规则关键词规划
- LLM 语义规划
- 歌曲结构识别：主歌、预副歌、副歌、桥段
- 情绪曲线规划
- 节拍与镜头切换规划
- 重复歌词的视觉一致性策略
- 人工编辑场景边界

Planner 负责输出场景时间、歌词、情绪、视觉描述、搜索词和建议镜头类型。

### 4. 视频筛选与素材处理

可贡献功能包括：

- 候选视频排序与去重
- 相邻场景避免重复画面
- 横竖屏和清晰度检测
- 人脸、物体、色彩和运动强度分析
- 自动选取视频入点与出点
- 裁切、稳定、变速、循环和补帧
- 本地缩略图和低码率代理文件
- 跨浏览器一致的选择状态

最终选择仍保留人工确认，自动评分只负责减少筛选成本。

### 5. 特效与 ATO 素材库

每个特效作为独立模块注册，而不是继续集中写入一个大型组件：

```text
effect.tsx
manifest.json
thumbnail.jpg
demo.mp4
README.md
```

Manifest 至少描述：

```text
id
name
family
description
moods
intensity
audioReactive
recommendedScenes
parameters
```

可贡献的特效类型：

- 音频响应动画
- ATO/ODD 平面跟踪图文
- 胶片、玻璃、光漏和颗粒质感
- 字幕与歌词动画
- 转场
- 调色和画面处理
- 地图、路线、日期和位置组件
- Three.js 视觉效果

工具应自动生成特效缩略图、演示视频和选择页面数据。

### 6. 字幕系统

字幕也应成为可注册的主题：

- 单行或双行歌词
- 逐词高亮
- 卡拉 OK 样式
- 中英双语
- 安全区与位置预设
- 字体、描边、阴影和背景配置
- 横屏、竖屏和方形画布适配
- 超长文本溢出检查

### 7. 音频响应与音乐分析

可增加独立的 Audio Analyzer：

- BPM 和拍点检测
- 段落与高潮识别
- 频段能量分析
- 静音和前奏识别
- 人声与伴奏分离
- 镜头切换点建议
- 特效强度曲线

分析结果保存为 JSON，保证预览和最终渲染得到相同结果。

### 8. Remotion 主题与成片模板

支持不同成片风格，而不仅是更换单个特效：

- Chill / Ambient
- Cinematic
- Travel ATO
- Lyric-first
- Electronic
- Minimal documentary
- 竖屏短视频

主题统一控制字幕、转场、调色、特效密度、镜头运动和画幅。用户可以先选主题，再对单个场景微调。

### 9. 工作流与界面

当前由多个 HTML 页面和命令组成，后续可以演进为本地 Studio：

- 项目初始化向导
- 流程阶段与完成状态
- 视频、特效和字幕集中选择
- 自动保存和撤销
- 分场景评论与修改记录
- 低清快速预览
- 缺失依赖检查
- 最终渲染前检查清单

命令行仍保留，网页界面只调用同一套核心模块。

### 10. 导出、质量与工程能力

- H.264、H.265、ProRes 和透明视频
- 16:9、9:16、1:1 多画幅
- YouTube、TikTok、Bilibili 导出预设
- 断点续渲和场景缓存
- 素材哈希与重复下载缓存
- 失败场景单独重试
- ffprobe 自动验收
- 配置 Schema 校验与迁移
- macOS、Windows、Linux 兼容

## 推荐架构

```text
core/
├── schemas/          # 项目、场景、候选素材和选择结果的数据契约
├── providers/        # 视频、图片和生成式素材来源
├── aligners/         # 歌词与语音时间戳
├── planners/         # 场景和搜索词规划
├── analyzers/        # 音频、视频与画面分析
└── pipeline/         # 阶段编排、缓存和状态

packages/
├── effects/          # Remotion 特效插件
├── captions/         # 字幕主题
├── transitions/      # 转场
├── themes/           # 完整 MV 主题
└── ui/               # 本地选择与预览界面

templates/
└── music-project/    # 新项目模板
```

核心原则：

1. 配置和中间结果使用稳定 JSON Schema。
2. 搜索、选择、下载、处理和渲染彼此分离。
3. 默认实现开箱即用，可选实现按需安装。
4. 人工选择是正式流程的一部分，不被自动化强行替代。
5. 每个扩展必须提供示例、许可说明和最小验证。

## 实施阶段

### Phase 1：建立贡献基础

- 添加 `CONTRIBUTING.md`。
- 定义项目、场景、素材候选和特效 Manifest Schema。
- 添加扩展目录规范和示例模板。
- 添加配置、链接、演示资源和 TypeScript 检查。
- 建立 Issue 与 Pull Request 模板。

完成标准：新贡献者能根据文档添加一个特效，并通过自动检查。

### Phase 2：视频来源插件化

- 从 `prepare_pexels_videos.py` 抽离 Provider 接口。
- 保留 Pexels 作为默认 Provider。
- 实现本地视频 Provider 作为第二个参考实现。
- 选择页显示来源、作者和许可。
- 支持配置多个 Provider 及优先级。

完成标准：不修改选择页和下载主流程即可新增视频来源。

### Phase 3：特效注册表

- 将特效实现拆成独立目录。
- 用 Manifest 自动生成类型、列表和选择页面。
- 增加 `npm run effect:create` 脚手架。
- 增加缩略图和 Demo 自动渲染。
- 对参数、画幅和空音频状态执行测试。

完成标准：新增特效不再需要手工修改多个 switch、联合类型和预览列表。

### Phase 4：规划器与分析器

- 抽离歌词对齐器和场景 Planner。
- 增加 LRC 导入与本地规则 Planner。
- 建立音频分析 JSON 缓存。
- 支持镜头入点、出点和节拍建议。

完成标准：用户可以在配置中切换识别、规划和音乐分析实现。

### Phase 5：统一本地 Studio

- 合并视频、特效、字幕和场景预览页面。
- 增加项目状态、自动保存、评论和场景审核。
- 使用代理素材提升预览性能。
- 支持局部重新生成与局部重新渲染。

完成标准：从导入歌曲到最终渲染可以在一个本地界面中完成。

### Phase 6：生态与发布

- 发布版本和变更日志。
- 建立官方扩展清单。
- 提供扩展兼容版本范围。
- 增加多平台 CI。
- 整理优秀社区主题和素材 Provider。

完成标准：第三方扩展可以独立维护，并被生成器发现和安装。

## 首批适合发布的 Issue

| 优先级 | Issue | 难度 |
| --- | --- | --- |
| P0 | 定义 `VideoCandidate` 和 `ScenePlan` Schema | 中 |
| P0 | 从 Pexels 脚本抽离 Provider 接口 | 中 |
| P0 | 建立特效 Manifest 和自动注册表 | 中 |
| P1 | 实现 Local Folder 视频 Provider | 简单 |
| P1 | 添加已有 LRC 文件导入器 | 简单 |
| P1 | 添加特效脚手架命令 | 中 |
| P1 | 为特效自动渲染缩略图和 Demo | 中 |
| P1 | 增加 GitHub Actions 基础检查 | 简单 |
| P2 | 实现 Pixabay Provider | 中 |
| P2 | 增加 BPM 与拍点分析器 | 中 |
| P2 | 建立字幕主题注册表 | 中 |
| P2 | 统一视频与特效选择界面 | 较大 |

## Pull Request 最低要求

- 说明扩展解决的问题和适用场景。
- 不提交 API Key、歌曲、版权不明素材或生成项目。
- 新 Provider 必须展示来源、作者和许可信息。
- 新视觉效果必须包含缩略图、短 Demo 和参数说明。
- 新功能必须保留当前默认流程的兼容性。
- 提交前通过类型检查、Schema 校验和最小渲染测试。

## 近期建议

下一步优先完成 Phase 1，再做 Phase 2 和 Phase 3。先把接口、目录和自动检查稳定下来，社区贡献才不会持续堆进目前的单文件实现中。

第一个正式版本可以定义为：

```text
v0.2 贡献基础 + Video Provider
v0.3 特效注册表 + 自动 Demo
v0.4 Planner / Aligner / Analyzer
v0.5 统一本地 Studio
v1.0 稳定插件 API 与多平台发布
```
