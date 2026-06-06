# Chill ATO / ODD Effect Library

Dedicated library for quiet ATO / ODD creative edits: real footage plus planar-tracked typography, thin labels, route marks, diary cards, and subtle object annotations.

This library is intentionally calmer than active ATO edits. It is meant for travel, daily vlog, room-tone, atmosphere, and music-video footage where the graphic layer should feel attached to the scene instead of sitting loudly on top of it.

## Difference From `motion-effects`

`shared/motion-effects` is a general music motion library. Its presets mainly react to the song through rings, bars, waves, glow, and other screen-space overlays. It should not contain `ato-*` presets or ATO demo videos.

`shared/ato-effects` is a scene-integration library. Its presets should look like graphics are attached to the real footage: corner-pinned planes, object labels, viewfinder marks, diary cards, surface tracking lines, and paper metadata. Audio can gently influence opacity, but the main idea is not audio visualization.

## Presets

| Effect ID | Name | Use |
| --- | --- | --- |
| `ato-chill` | ATO Chill Track | Main calm tracked polygon and metadata overlay |
| `ato-soft-panels` | ATO Soft Panels | Floating translucent panels over real footage |
| `ato-map-lines` | ATO Map Lines | Slow route line and place pins |
| `ato-object-labels` | ATO Object Labels | Small object callouts attached to scene details |
| `ato-frame-notes` | ATO Frame Notes | Quiet viewfinder/frame-note overlay |
| `ato-diary-card` | ATO Diary Card | Soft daily note card pinned into the shot |
| `ato-window-track` | ATO Window Track | Perspective window/wall plane tracking lines |
| `ato-receipt-route` | ATO Receipt Route | Paper receipt-style travel/daily metadata |

## Design Rules

- Movement should be slow, usually under a few dozen pixels.
- Use thin strokes, dashed lines, small labels, and low opacity.
- Text should act like metadata, not replace the main subtitle.
- Prefer off-white, pale green, paper, and glass tones.
- Avoid fast pop, shake, hard zoom, loud neon, or too many elements at once.

## Demo Videos

Create a project, add `song.mp3`, run `npm run assets:sync`, then run this
from the generated project's `remotion-studio` folder:

```bash
npm run render:ato-demos
```

Output goes to:

```text
shared/ato-effects/demos/
```

The generated project creates its runtime demo excerpt at:

```text
<project>/remotion-studio/public/demo.mp3
```
