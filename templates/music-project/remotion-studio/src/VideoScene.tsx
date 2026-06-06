import {
  AbsoluteFill,
  interpolate,
  Loop,
  OffthreadVideo,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

interface VideoSceneProps {
  videoPath: string;
  startTime: number;
  endTime: number;
  sourceDuration: number;
}

export const VideoScene: React.FC<VideoSceneProps> = ({
  videoPath,
  startTime,
  endTime,
  sourceDuration,
}) => {
  const {fps} = useVideoConfig();
  const frame = useCurrentFrame();

  const startFrame = startTime * fps;
  const sceneDurationFrames = Math.round((endTime - startTime) * fps);
  const sourceDurationFrames = Math.max(1, Math.floor(sourceDuration * fps));
  const progress = interpolate(frame - startFrame, [0, sceneDurationFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const panX = Math.sin(startTime * 0.7) * 22 + Math.sin(progress * Math.PI * 2) * 14;
  const panY = Math.cos(startTime * 0.53) * 16 + Math.cos(progress * Math.PI * 2) * 10;
  const zoom = 1.035 + progress * 0.018;

  return (
    <Sequence from={startFrame} durationInFrames={sceneDurationFrames}>
      <AbsoluteFill style={{overflow: 'hidden'}}>
        <Loop durationInFrames={sourceDurationFrames}>
          <OffthreadVideo
            src={videoPath}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${zoom}) translate(${panX}px, ${panY}px)`,
              filter: 'saturate(0.92) contrast(1.04)',
            }}
          />
        </Loop>
      </AbsoluteFill>
    </Sequence>
  );
};
