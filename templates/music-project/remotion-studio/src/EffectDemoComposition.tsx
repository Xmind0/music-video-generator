import {AbsoluteFill, Audio, staticFile} from 'remotion';
import {MusicPulse, type VisualStyle} from './MusicPulse';

export interface EffectDemoCompositionProps {
  visualStyle: VisualStyle;
}

export const EffectDemoComposition: React.FC<EffectDemoCompositionProps> = ({
  visualStyle,
}) => {
  return (
    <AbsoluteFill style={{backgroundColor: 'black'}}>
      <Audio src={staticFile('demo.mp3')} />
      <MusicPulse audioFile="demo.mp3" variant={visualStyle} />
    </AbsoluteFill>
  );
};
