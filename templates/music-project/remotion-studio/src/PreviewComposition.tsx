import {
  AbsoluteFill,
  Audio,
  interpolate,
  Loop,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {MusicPulse} from './MusicPulse';
import {lyrics} from './generatedLyrics';
import {scenes, type SceneConfig} from './sceneConfig';
import {sceneEffects} from './effectSelection';

export const PREVIEW_SECONDS_PER_SCENE = 2.5;

interface PreviewSegment {
  scene: SceneConfig;
  from: number;
  duration: number;
  originalStart: number;
}

const pickOriginalStart = (scene: SceneConfig) => {
  const sceneDuration = scene.end - scene.start;
  const offset = Math.max(0, (sceneDuration - PREVIEW_SECONDS_PER_SCENE) * 0.48);

  return scene.start + offset;
};

export const getPreviewDurationInFrames = (fps: number) =>
  Math.max(1, scenes.length * Math.round(PREVIEW_SECONDS_PER_SCENE * fps));

export const getSceneClipPreviewDurationInFrames = (fps: number) =>
  Math.round(PREVIEW_SECONDS_PER_SCENE * fps);

const makeSegments = (fps: number): PreviewSegment[] => {
  const duration = Math.round(PREVIEW_SECONDS_PER_SCENE * fps);

  return scenes.map((scene, index) => ({
    scene,
    from: index * duration,
    duration,
    originalStart: pickOriginalStart(scene),
  }));
};

const PreviewVideoSegment: React.FC<{segment: PreviewSegment}> = ({segment}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const sourceDurationFrames = Math.max(1, Math.floor(segment.scene.sourceDuration * fps));
  const originalOffsetFrames = Math.max(
    0,
    Math.round((segment.originalStart - segment.scene.start) * fps)
  );
  const sourceStartFrame = originalOffsetFrames % sourceDurationFrames;
  const progress = interpolate(frame, [0, segment.duration], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const panX = Math.sin(segment.scene.start * 0.7) * 22 + Math.sin(progress * Math.PI * 2) * 14;
  const panY = Math.cos(segment.scene.start * 0.53) * 16 + Math.cos(progress * Math.PI * 2) * 10;
  const zoom = 1.035 + progress * 0.018;
  const effect = sceneEffects[segment.scene.name];

  return (
    <Sequence from={segment.from} durationInFrames={segment.duration}>
      <AbsoluteFill style={{overflow: 'hidden', backgroundColor: 'black'}}>
        <Loop durationInFrames={sourceDurationFrames}>
          <OffthreadVideo
            pauseWhenBuffering
            src={staticFile(`videos/${segment.scene.videoFile}`)}
            startFrom={sourceStartFrame}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${zoom}) translate(${panX}px, ${panY}px)`,
              filter: 'saturate(0.92) contrast(1.04)',
            }}
          />
        </Loop>
        <Audio src={staticFile('song.mp3')} startFrom={Math.round(segment.originalStart * fps)} />
        {effect ? (
          <MusicPulse variant={effect} frameOffset={Math.round(segment.originalStart * fps)} />
        ) : null}
        <div
          style={{
            position: 'absolute',
            top: 24,
            left: 30,
            color: 'rgba(255,255,255,0.82)',
            fontFamily:
              'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            fontSize: 16,
            fontWeight: 750,
            letterSpacing: 0,
            textShadow: '0 2px 12px rgba(0,0,0,0.65)',
          }}
        >
          {segment.scene.name} · {effect ?? 'no effect'}
        </div>
      </AbsoluteFill>
    </Sequence>
  );
};

const PreviewLyrics: React.FC<{segments: PreviewSegment[]}> = ({segments}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const segment = segments.find((item) => frame >= item.from && frame < item.from + item.duration);

  if (!segment) {
    return null;
  }

  const originalTime = segment.originalStart + (frame - segment.from) / fps;
  const currentLyric = lyrics.find(
    (lyric) => originalTime >= lyric.startTime && originalTime < lyric.endTime
  );

  if (!currentLyric) {
    return null;
  }

  const duration = currentLyric.endTime - currentLyric.startTime;
  const progressInLine = (originalTime - currentLyric.startTime) / duration;
  const fadeInDuration = 0.5;
  const fadeOutDuration = 0.5;
  const opacity = interpolate(
    progressInLine,
    [0, fadeInDuration / duration, 1 - fadeOutDuration / duration, 1],
    [0, 1, 1, 0],
    {extrapolateRight: 'clamp'}
  );

  return (
    <AbsoluteFill style={{display: 'grid', placeItems: 'center', pointerEvents: 'none'}}>
      <div
        style={{
          transform: 'translateY(360px)',
          fontSize: 44,
          fontWeight: 800,
          color: 'white',
          textAlign: 'center',
          opacity,
          textShadow:
            '0 2px 8px rgba(0,0,0,0.95), 0 0 18px rgba(120,180,220,0.32)',
          width: '74%',
          maxWidth: 1280,
          fontFamily: 'Arial, sans-serif',
          lineHeight: 1.18,
          overflowWrap: 'break-word',
          padding: '10px 22px',
          borderRadius: 8,
          background:
            'linear-gradient(90deg, transparent, rgba(0,0,0,0.22), transparent)',
        }}
      >
        {currentLyric.text}
      </div>
    </AbsoluteFill>
  );
};

export const PreviewComposition: React.FC = () => {
  const {fps} = useVideoConfig();
  const segments = makeSegments(fps);

  return (
    <AbsoluteFill style={{backgroundColor: 'black'}}>
      {segments.map((segment) => (
        <PreviewVideoSegment key={segment.scene.name} segment={segment} />
      ))}
      <PreviewLyrics segments={segments} />
    </AbsoluteFill>
  );
};

export interface SceneClipPreviewCompositionProps {
  sceneName?: string;
}

export const SceneClipPreviewComposition: React.FC<SceneClipPreviewCompositionProps> = ({
  sceneName = 'scene-01',
}) => {
  const {fps} = useVideoConfig();
  const scene = scenes.find((item) => item.name === sceneName) ?? scenes[0];

  if (!scene) {
    return <AbsoluteFill style={{backgroundColor: 'black'}} />;
  }

  const duration = getSceneClipPreviewDurationInFrames(fps);
  const segment: PreviewSegment = {
    scene,
    from: 0,
    duration,
    originalStart: pickOriginalStart(scene),
  };

  return (
    <AbsoluteFill style={{backgroundColor: 'black'}}>
      <PreviewVideoSegment segment={segment} />
      <PreviewLyrics segments={[segment]} />
    </AbsoluteFill>
  );
};
