import {AbsoluteFill, useCurrentFrame, interpolate, useVideoConfig} from 'remotion';
import {lyrics} from './generatedLyrics';

export const Lyrics: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const currentTime = frame / fps;

  // 找到当前应该显示的歌词
  const currentLyric = lyrics.find(
    (lyric) => currentTime >= lyric.startTime && currentTime < lyric.endTime
  );

  if (!currentLyric) {
    return null;
  }

  // 计算淡入淡出效果
  const fadeInDuration = 0.5; // 淡入时长（秒）
  const fadeOutDuration = 0.5; // 淡出时长（秒）
  const duration = currentLyric.endTime - currentLyric.startTime;
  const progressInLine = (currentTime - currentLyric.startTime) / duration;

  const opacity = interpolate(
    progressInLine,
    [0, fadeInDuration / duration, 1 - fadeOutDuration / duration, 1],
    [0, 1, 1, 0],
    {extrapolateRight: 'clamp'}
  );

  return (
    <AbsoluteFill
      style={{
        display: 'grid',
        placeItems: 'center',
        pointerEvents: 'none',
      }}
    >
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
