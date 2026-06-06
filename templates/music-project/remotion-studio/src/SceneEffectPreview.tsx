import {AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame} from 'remotion';
import {MusicPulse, type VisualStyle} from './MusicPulse';
import {scenes} from './sceneConfig';

export interface SceneEffectPreviewProps {
  sceneId?: number;
  visualStyle?: VisualStyle | 'none';
}

export const SceneEffectPreview: React.FC<SceneEffectPreviewProps> = ({
  sceneId = 1,
  visualStyle = 'none',
}) => {
  const frame = useCurrentFrame();
  const scene = scenes.find((item) => item.id === sceneId) ?? scenes[0];

  if (!scene) {
    return <AbsoluteFill style={{backgroundColor: 'black'}} />;
  }

  const stillFrame = Math.max(8, Math.floor(scene.sourceDuration * 30 * 0.42));

  return (
    <AbsoluteFill style={{backgroundColor: 'black', overflow: 'hidden'}}>
      <OffthreadVideo
        pauseWhenBuffering
        src={staticFile(`videos/${scene.videoFile}`)}
        startFrom={stillFrame + frame}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          filter: 'saturate(0.92) contrast(1.04)',
        }}
      />
      {visualStyle === 'none' ? null : <MusicPulse audioFile="demo.mp3" variant={visualStyle} />}
      <div
        style={{
          position: 'absolute',
          left: 34,
          top: 30,
          color: 'rgba(255,255,255,0.86)',
          fontFamily:
            'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          letterSpacing: 0,
          textShadow: '0 1px 14px rgba(0,0,0,0.48)',
        }}
      >
        <div style={{fontSize: 11, textTransform: 'uppercase', opacity: 0.72}}>
          {scene.name} effect preview
        </div>
        <div style={{fontSize: 23, fontWeight: 750, marginTop: 4}}>
          {visualStyle === 'none' ? 'no effect' : visualStyle}
        </div>
      </div>
    </AbsoluteFill>
  );
};
