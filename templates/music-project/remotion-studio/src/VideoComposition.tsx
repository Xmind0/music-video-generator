import {AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig} from 'remotion';
import {VideoScene} from './VideoScene';
import {Lyrics} from './Lyrics';
import {MusicPulse, type VisualStyle} from './MusicPulse';
import {scenes} from './sceneConfig';
import {sceneEffects} from './effectSelection';

export interface VideoCompositionProps {
  visualStyle?: VisualStyle;
}

export const VideoComposition: React.FC<VideoCompositionProps> = ({
  visualStyle = 'ato-chill',
}) => {
  const {fps} = useVideoConfig();

  return (
    <AbsoluteFill style={{backgroundColor: 'black'}}>
      <Audio src={staticFile('song.mp3')} />
      {scenes.map((scene) => (
        <VideoScene
          key={scene.id}
          videoPath={staticFile(`videos/${scene.videoFile}`)}
          startTime={scene.start}
          endTime={scene.end}
          sourceDuration={scene.sourceDuration}
        />
      ))}
      {scenes.map((scene) => {
        const effect = Object.prototype.hasOwnProperty.call(sceneEffects, scene.name)
          ? sceneEffects[scene.name]
          : visualStyle;
        const startFrame = Math.round(scene.start * fps);
        const durationInFrames = Math.max(1, Math.round((scene.end - scene.start) * fps));

        if (!effect) {
          return null;
        }

        return (
          <Sequence key={`${scene.id}-${effect}`} from={startFrame} durationInFrames={durationInFrames}>
            <MusicPulse variant={effect} frameOffset={startFrame} />
          </Sequence>
        );
      })}
      <Lyrics />
    </AbsoluteFill>
  );
};
