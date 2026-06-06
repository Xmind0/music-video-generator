import {Composition} from 'remotion';
import {VideoComposition} from './VideoComposition';
import {EffectDemoComposition} from './EffectDemoComposition';
import {
  PreviewComposition,
  SceneClipPreviewComposition,
  getPreviewDurationInFrames,
  getSceneClipPreviewDurationInFrames,
} from './PreviewComposition';
import {SceneEffectPreview} from './SceneEffectPreview';
import type {VisualStyle} from './MusicPulse';

const TOTAL_DURATION = 1;
const FPS = 30;
const TOTAL_FRAMES = Math.ceil(TOTAL_DURATION * FPS);
const DEMO_FRAMES = 121;

const makePreview = (visualStyle: VisualStyle): React.FC => {
  const Preview: React.FC = () => (
    <EffectDemoComposition visualStyle={visualStyle} />
  );

  return Preview;
};

const MinimalBarsPreview = makePreview('minimal-bars');
const NeonOrbitPreview = makePreview('neon-orbit');
const KineticGridPreview = makePreview('kinetic-grid');
const AuroraWavePreview = makePreview('aurora-wave');
const AtoChillPreview = makePreview('ato-chill');
const AtoSoftPanelsPreview = makePreview('ato-soft-panels');
const AtoMapLinesPreview = makePreview('ato-map-lines');
const AtoObjectLabelsPreview = makePreview('ato-object-labels');
const AtoFrameNotesPreview = makePreview('ato-frame-notes');
const AtoDiaryCardPreview = makePreview('ato-diary-card');
const AtoWindowTrackPreview = makePreview('ato-window-track');
const AtoReceiptRoutePreview = makePreview('ato-receipt-route');
const FilmContactSheetPreview = makePreview('film-contact-sheet');
const GlassEchoPreview = makePreview('glass-echo');

export const MusicVideo: React.FC = () => {
  return (
    <>
      <Composition
        id="music-video"
        component={VideoComposition}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="scene-effect-preview"
        component={SceneEffectPreview}
        durationInFrames={1}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={{
          sceneId: 1,
          visualStyle: 'ato-chill',
        }}
      />
      <Composition
        id="music-video-preview"
        component={PreviewComposition}
        durationInFrames={getPreviewDurationInFrames(FPS)}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="scene-clip-preview"
        component={SceneClipPreviewComposition}
        durationInFrames={getSceneClipPreviewDurationInFrames(FPS)}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={{
          sceneName: 'scene-01',
        }}
      />
      <Composition
        id="preview-minimal-bars"
        component={MinimalBarsPreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="preview-neon-orbit"
        component={NeonOrbitPreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="preview-kinetic-grid"
        component={KineticGridPreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="preview-aurora-wave"
        component={AuroraWavePreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="preview-ato-chill"
        component={AtoChillPreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="preview-ato-soft-panels"
        component={AtoSoftPanelsPreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="preview-ato-map-lines"
        component={AtoMapLinesPreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="preview-ato-object-labels"
        component={AtoObjectLabelsPreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="preview-ato-frame-notes"
        component={AtoFrameNotesPreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="preview-ato-diary-card"
        component={AtoDiaryCardPreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="preview-ato-window-track"
        component={AtoWindowTrackPreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="preview-ato-receipt-route"
        component={AtoReceiptRoutePreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="preview-film-contact-sheet"
        component={FilmContactSheetPreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="preview-glass-echo"
        component={GlassEchoPreview}
        durationInFrames={DEMO_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
    </>
  );
};
