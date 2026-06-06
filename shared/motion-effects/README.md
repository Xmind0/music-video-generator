# Motion Effect Library

Public motion library for music-video projects in this workspace.

This library collects reusable visual ideas, preset metadata, and design rules for music-reactive MV generation. Song-specific Remotion components can reference these presets, while each song keeps its own footage, lyrics, audio, and render output.

This folder intentionally excludes ATO / ODD effects. Scene-attached labels, planar tracking, diary cards, route receipts, and object callouts live in `shared/ato-effects`.

## Where Things Live

| Type | Location | Notes |
| --- | --- | --- |
| Public preset metadata | `shared/motion-effects/effect-presets.json` | Shared across songs |
| Public library notes | `shared/motion-effects/README.md` | This file |
| Demo videos | `shared/motion-effects/demos/` | Rendered short previews for each effect |
| Remotion implementation | `templates/music-project/remotion-studio/src/MusicPulse.tsx` | Copied into every generated project |
| Composition registry | `templates/music-project/remotion-studio/src/MusicVideo.tsx` | Preview compositions |

## Implemented Presets

| Preset | Family | Mood | Best Use |
| --- | --- | --- | --- |
| `minimal-bars` | music | clean, quiet, direct | Simple lyric-first renders |
| `neon-orbit` | music | polished, electronic, centered | Chorus moments and stronger hooks |
| `kinetic-grid` | music | technical, cyber, busy | More energetic sections |
| `aurora-wave` | music | soft, premium, floating | Ambient bridges and slow emotional parts |
| `film-contact-sheet` | texture | analog, still, tactile | Nostalgic or quiet bridge sections |
| `glass-echo` | music | transparent, smooth, modern | Subtle music response without sci-fi energy |

## Material Families

### Music Visuals

- Minimal bottom bars
- Circular orbit spectrum
- Low-frequency pulse circle
- Lower-third waveform
- Glass waveform panel
- Aurora ribbon wave
- Tiny equalizer cluster
- Bass-reactive glow wash

### Texture / Finish

- Fine grain
- Contact sheet strip
- Subtle vignette
- Soft grid overlay
- Film metadata text
- Low-opacity paper/card panel
- Dust speckle layer
- Gentle contrast and saturation grade

## Design Rules

- Keep overlays quiet: low opacity, thin lines, slow movement.
- Use music as the main signal; graphics should read as audio-reactive screen-space design.
- Avoid very active kinetic typography unless it is a chorus accent.
- Keep the main subtitle at lower-middle and readable.
- Prefer controlled glow, glass, monochrome, or restrained neon instead of busy decoration.
- Use audio data for subtle opacity, line width, waveform height, and glow strength.

## Current Preview Compositions

These are registered inside `templates/music-project/remotion-studio/src/MusicVideo.tsx`:

- `preview-minimal-bars`
- `preview-film-contact-sheet`
- `preview-glass-echo`
- `preview-neon-orbit`
- `preview-kinetic-grid`
- `preview-aurora-wave`

## Render Demo Videos

Create a project, add `song.mp3`, run `npm run assets:sync`, then run this
from the generated project's `remotion-studio` folder:

```bash
npm run render:effect-demos
```

The command renders one short `.mp4` demo per effect into:

```text
shared/motion-effects/demos/
```

All demo videos use a black background and the same `demo.mp3` excerpt.

You can adjust the preview range without editing code:

```bash
EFFECT_DEMO_FRAMES=0-120 EFFECT_DEMO_SCALE=0.45 npm run render:effect-demos
```
