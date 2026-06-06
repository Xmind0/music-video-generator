import {useMemo} from 'react';
import {interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {useAudioData, visualizeAudio} from '@remotion/media-utils';
import {lyrics} from './generatedLyrics';

const BAR_COUNT = 32;
export type VisualStyle =
  | 'minimal-bars'
  | 'neon-orbit'
  | 'kinetic-grid'
  | 'aurora-wave'
  | 'ato-chill'
  | 'ato-soft-panels'
  | 'ato-map-lines'
  | 'ato-object-labels'
  | 'ato-frame-notes'
  | 'ato-diary-card'
  | 'ato-window-track'
  | 'ato-receipt-route'
  | 'film-contact-sheet'
  | 'glass-echo';

const fallbackSamples = (frame: number) =>
  Array.from({length: BAR_COUNT}, (_, index) => {
    const slow = Math.sin(frame * 0.052 + index * 0.72);
    const fast = Math.sin(frame * 0.19 + index * 0.31);
    return Math.max(0.06, (slow * 0.5 + fast * 0.28 + 0.72) / 1.5);
  });

interface MusicPulseProps {
  audioFile?: string;
  variant?: VisualStyle;
  frameOffset?: number;
}

const isAtoStyle = (variant: VisualStyle) => variant.startsWith('ato-');

const BackgroundGrade: React.FC<{energy: number}> = ({energy}) => {
  const glowOpacity = interpolate(energy, [0.05, 0.45], [0.08, 0.28], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background:
            'radial-gradient(circle at 50% 72%, rgba(190, 225, 255, 0.24), transparent 34%)',
          opacity: glowOpacity,
          mixBlendMode: 'screen',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background:
            'linear-gradient(to bottom, rgba(0,0,0,0.05), transparent 42%, rgba(0,0,0,0.42))',
        }}
      />
    </>
  );
};

const AtoSceneGrade: React.FC<{energy: number; frame: number}> = ({energy, frame}) => {
  const opacity = interpolate(energy, [0.04, 0.4], [0.16, 0.24], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background:
            'linear-gradient(180deg, rgba(12,14,12,0.06), transparent 46%, rgba(12,14,12,0.32))',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          opacity,
          backgroundImage:
            'radial-gradient(circle, rgba(255,255,245,0.2) 1px, transparent 1px)',
          backgroundSize: '16px 16px',
          transform: `translate(${frame % 16}px, ${frame % 11}px)`,
          mixBlendMode: 'soft-light',
        }}
      />
    </>
  );
};

const MinimalBars: React.FC<{samples: number[]}> = ({samples}) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 34,
      height: 82,
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'flex-end',
      gap: 8,
      pointerEvents: 'none',
      opacity: 0.72,
    }}
  >
    {samples.map((sample, index) => {
      const mirrored = Math.abs(index - (BAR_COUNT - 1) / 2) / (BAR_COUNT / 2);
      const height = 10 + sample * (58 - mirrored * 14);

      return (
        <div
          key={index}
          style={{
            width: 5,
            height,
            borderRadius: 999,
            background:
              'linear-gradient(to top, rgba(255,255,255,0.28), rgba(166,214,255,0.88))',
            boxShadow: '0 0 14px rgba(171, 217, 255, 0.48)',
            transform: `scaleY(${0.88 + sample * 0.18})`,
            transformOrigin: 'bottom',
          }}
        />
      );
    })}
  </div>
);

const NeonOrbit: React.FC<{samples: number[]; energy: number; frame: number}> = ({
  samples,
  energy,
  frame,
}) => {
  const radius = 206 + energy * 42;
  const ringScale = 0.92 + energy * 0.16;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        mixBlendMode: 'screen',
      }}
    >
      <svg
        viewBox="0 0 1920 1080"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: 0.8,
        }}
      >
        {[0, 1, 2].map((ring) => (
          <circle
            key={ring}
            cx="960"
            cy="610"
            r={180 + ring * 42 + energy * 28}
            fill="none"
            stroke={ring === 1 ? 'rgba(144, 235, 255, 0.48)' : 'rgba(255,255,255,0.22)'}
            strokeWidth={ring === 1 ? 2.5 : 1.2}
            strokeDasharray={ring === 2 ? '18 18' : '5 22'}
            strokeDashoffset={-frame * (ring + 1) * 0.9}
          />
        ))}
        <circle
          cx="960"
          cy="610"
          r={125 + energy * 52}
          fill="rgba(88, 214, 255, 0.08)"
          stroke="rgba(238, 251, 255, 0.38)"
          strokeWidth="1"
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '56.5%',
          width: 0,
          height: 0,
          transform: `scale(${ringScale}) rotate(${frame * 0.08}deg)`,
          filter: 'drop-shadow(0 0 18px rgba(94, 224, 255, 0.58))',
        }}
      >
        {samples.map((sample, index) => {
          const angle = (index / samples.length) * 360;
          const length = 34 + sample * 118;

          return (
            <div
              key={index}
              style={{
                position: 'absolute',
                left: -2,
                top: -radius - length,
                width: 4,
                height: length,
                borderRadius: 999,
                background:
                  'linear-gradient(to top, rgba(255,255,255,0.18), rgba(125,232,255,0.96), rgba(255,255,255,0.68))',
                transformOrigin: `2px ${radius + length}px`,
                transform: `rotate(${angle}deg)`,
                opacity: 0.45 + sample * 0.52,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

const KineticGrid: React.FC<{samples: number[]; energy: number; frame: number}> = ({
  samples,
  energy,
  frame,
}) => {
  const centerY = 760;
  const wavePoints = samples
    .map((sample, index) => {
      const x = 300 + (index / (samples.length - 1)) * 1320;
      const y = centerY - sample * 180 + Math.sin(frame * 0.09 + index * 0.65) * 26;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        mixBlendMode: 'screen',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.32 + energy * 0.18,
          backgroundImage:
            'linear-gradient(rgba(126,218,255,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.12) 1px, transparent 1px)',
          backgroundSize: '96px 96px',
          transform: `perspective(760px) rotateX(58deg) translateY(${330 + (frame % 96)}px) scale(1.35)`,
          transformOrigin: 'center bottom',
        }}
      />
      <svg viewBox="0 0 1920 1080" style={{position: 'absolute', inset: 0}}>
        <line
          x1="230"
          y1={centerY + 42}
          x2="1690"
          y2={centerY + 42}
          stroke="rgba(255,255,255,0.26)"
          strokeWidth="1.5"
          strokeDasharray="8 18"
          strokeDashoffset={-frame * 2}
        />
        <polyline
          points={wavePoints}
          fill="none"
          stroke="rgba(100, 232, 255, 0.86)"
          strokeWidth={4 + energy * 8}
          strokeLinejoin="round"
          strokeLinecap="round"
          filter="drop-shadow(0 0 16px rgba(60,220,255,0.82))"
        />
        <polyline
          points={wavePoints}
          fill="none"
          stroke="rgba(255,255,255,0.54)"
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      {samples.slice(0, 16).map((sample, index) => (
        <div
          key={index}
          style={{
            position: 'absolute',
            left: 92 + index * 34,
            bottom: 170,
            width: 18,
            height: 32 + sample * 120,
            border: '1px solid rgba(255,255,255,0.26)',
            background: 'linear-gradient(to top, rgba(63,216,255,0.1), rgba(63,216,255,0.5))',
            opacity: 0.32 + sample * 0.5,
          }}
        />
      ))}
      {samples.slice(16).map((sample, index) => (
        <div
          key={index}
          style={{
            position: 'absolute',
            right: 92 + index * 34,
            bottom: 170,
            width: 18,
            height: 32 + sample * 120,
            border: '1px solid rgba(255,255,255,0.26)',
            background: 'linear-gradient(to top, rgba(255,241,153,0.08), rgba(255,241,153,0.46))',
            opacity: 0.28 + sample * 0.46,
          }}
        />
      ))}
    </div>
  );
};

const AuroraWave: React.FC<{samples: number[]; energy: number; frame: number}> = ({
  samples,
  energy,
  frame,
}) => {
  const makePath = (offset: number, amplitude: number) => {
    const points = samples.map((sample, index) => {
      const x = (index / (samples.length - 1)) * 1920;
      const sway = Math.sin(frame * 0.045 + index * 0.38 + offset) * 34;
      const y = 735 + offset * 34 - sample * amplitude + sway;
      return `${x},${y}`;
    });

    return `M ${points.join(' L ')}`;
  };

  return (
    <svg
      viewBox="0 0 1920 1080"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        mixBlendMode: 'screen',
        opacity: 0.88,
      }}
    >
      <defs>
        <linearGradient id="aurora-a" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="rgba(110, 255, 221, 0.02)" />
          <stop offset="45%" stopColor="rgba(120, 226, 255, 0.78)" />
          <stop offset="100%" stopColor="rgba(255, 230, 142, 0.18)" />
        </linearGradient>
        <linearGradient id="aurora-b" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="rgba(255, 255, 255, 0.08)" />
          <stop offset="55%" stopColor="rgba(146, 255, 196, 0.54)" />
          <stop offset="100%" stopColor="rgba(104, 190, 255, 0.08)" />
        </linearGradient>
        <filter id="aurora-glow">
          <feGaussianBlur stdDeviation={10 + energy * 12} />
        </filter>
      </defs>
      <path
        d={makePath(0.3, 190)}
        fill="none"
        stroke="url(#aurora-a)"
        strokeWidth={24 + energy * 26}
        strokeLinecap="round"
        filter="url(#aurora-glow)"
      />
      <path
        d={makePath(1.8, 150)}
        fill="none"
        stroke="url(#aurora-b)"
        strokeWidth={12 + energy * 18}
        strokeLinecap="round"
      />
      <path
        d={makePath(3.2, 105)}
        fill="none"
        stroke="rgba(255,255,255,0.42)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="12 20"
        strokeDashoffset={-frame * 1.6}
      />
    </svg>
  );
};

const TRACKING_NOTES = [
  'room tone',
  'still air',
  'closed door',
  'quiet loop',
  'soft voltage',
  'same weather',
  'inside lines',
  'twenty-two',
];

const AtoChill: React.FC<{samples: number[]; energy: number; frame: number}> = ({
  samples,
  energy,
  frame,
}) => {
  const {fps} = useVideoConfig();
  const time = frame / fps;
  const currentLyric = lyrics.find(
    (lyric) => time >= lyric.startTime && time < lyric.endTime
  );
  const lyricIndex = currentLyric ? lyrics.indexOf(currentLyric) : 0;
  const low = samples.slice(0, 8).reduce((sum, sample) => sum + sample, 0) / 8;
  const high = samples.slice(18).reduce((sum, sample) => sum + sample, 0) / 14;
  const pulse = interpolate(energy, [0.05, 0.45], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const trackingX = Math.sin(frame * 0.012 + lyricIndex * 0.7) * 24;
  const trackingY = Math.cos(frame * 0.01 + lyricIndex * 0.43) * 16;
  const tagProgress = currentLyric
    ? interpolate(
        time,
        [
          currentLyric.startTime,
          currentLyric.startTime + 0.8,
          currentLyric.endTime - 0.55,
          currentLyric.endTime,
        ],
        [0, 1, 1, 0],
        {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}
      )
    : 0.52;
  const waveform = samples
    .map((sample, index) => {
      const x = 1040 + (index / (samples.length - 1)) * 560;
      const y = 802 + Math.sin(frame * 0.04 + index * 0.42) * 10 - sample * 78;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(10,12,14,0.04), rgba(10,12,14,0.18) 62%, rgba(10,12,14,0.5))',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.11 + pulse * 0.04,
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.34) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.28) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          transform: `translate(${Math.sin(frame * 0.008) * 10}px, ${Math.cos(
            frame * 0.009
          ) * 8}px)`,
          mixBlendMode: 'overlay',
        }}
      />
      <svg
        viewBox="0 0 1920 1080"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: 0.88,
        }}
      >
        <defs>
          <filter id="soft-line-shadow">
            <feDropShadow dx="0" dy="8" stdDeviation="12" floodColor="rgba(0,0,0,0.36)" />
          </filter>
        </defs>
        <g
          transform={`translate(${trackingX} ${trackingY}) rotate(${
            Math.sin(frame * 0.006) * 0.8
          } 780 460)`}
          filter="url(#soft-line-shadow)"
          opacity={0.34 + tagProgress * 0.46}
        >
          <path
            d="M 344 394 L 686 342 L 874 456 L 518 518 Z"
            fill="rgba(235,244,238,0.035)"
            stroke="rgba(243,247,239,0.72)"
            strokeWidth="2"
          />
          <path
            d="M 364 389 L 428 379 M 816 450 L 864 456 M 514 507 L 566 499"
            stroke="rgba(208,232,220,0.68)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle
            cx="686"
            cy="342"
            r={14 + low * 24}
            fill="rgba(199,238,222,0.13)"
            stroke="rgba(245,248,235,0.82)"
            strokeWidth="2"
          />
          <line
            x1="700"
            y1="346"
            x2={906 + high * 54}
            y2="286"
            stroke="rgba(245,248,235,0.64)"
            strokeWidth="1.5"
            strokeDasharray="7 9"
            strokeDashoffset={-frame * 0.7}
          />
        </g>
        <polyline
          points={waveform}
          fill="none"
          stroke="rgba(222,246,235,0.72)"
          strokeWidth={2.5 + pulse * 3.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.74"
        />
        <line
          x1="1040"
          y1="828"
          x2="1600"
          y2="828"
          stroke="rgba(255,255,255,0.38)"
          strokeWidth="1"
          strokeDasharray="3 10"
          strokeDashoffset={-frame * 0.8}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: 112 + trackingX * 0.35,
          top: 128 + trackingY * 0.28,
          width: 360,
          padding: '18px 0 0',
          color: 'rgba(248,250,242,0.88)',
          fontFamily: 'Arial, sans-serif',
          opacity: 0.5 + tagProgress * 0.38,
          transform: `perspective(900px) rotateY(-8deg) rotateZ(${
            Math.sin(frame * 0.008) * 0.45
          }deg)`,
          transformOrigin: 'left center',
          textShadow: '0 10px 26px rgba(0,0,0,0.54)',
        }}
      >
        <div
          style={{
            width: 78,
            height: 2,
            background: 'rgba(248,250,242,0.74)',
            marginBottom: 18,
          }}
        />
        <div
          style={{
            fontSize: 15,
            textTransform: 'uppercase',
            opacity: 0.72,
            letterSpacing: 0,
          }}
        >
          take {String((lyricIndex % 8) + 1).padStart(2, '0')} /{' '}
          {TRACKING_NOTES[lyricIndex % TRACKING_NOTES.length]}
        </div>
        <div
          style={{
            marginTop: 8,
            fontSize: 44,
            fontWeight: 700,
            lineHeight: 0.96,
          }}
        >
          Room
          <br />
          Temperature
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          right: 126,
          bottom: 138,
          width: 500,
          color: 'rgba(250,250,242,0.86)',
          fontFamily: 'Arial, sans-serif',
          opacity: 0.44 + pulse * 0.18,
          transform: `translateY(${Math.sin(frame * 0.014) * 9}px)`,
          textAlign: 'right',
          textShadow: '0 8px 24px rgba(0,0,0,0.52)',
        }}
      >
        <div
          style={{
            height: 1,
            marginLeft: 'auto',
            marginBottom: 14,
            width: 190 + low * 90,
            background: 'rgba(250,250,242,0.58)',
          }}
        />
        <div style={{fontSize: 13, opacity: 0.68}}>tracked scene note</div>
        <div style={{fontSize: 28, fontWeight: 700, lineHeight: 1.08}}>
          {currentLyric?.text ?? 'quiet, measured motion'}
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.1,
          backgroundImage:
            'radial-gradient(circle at 30% 20%, rgba(255,255,255,0.16), transparent 1px), radial-gradient(circle at 70% 80%, rgba(255,255,255,0.12), transparent 1px)',
          backgroundSize: '18px 18px, 26px 26px',
          mixBlendMode: 'soft-light',
        }}
      />
    </div>
  );
};

const getCurrentLyric = (frame: number, fps: number) => {
  const time = frame / fps;
  return lyrics.find((lyric) => time >= lyric.startTime && time < lyric.endTime);
};

const compactText = (text: string | undefined, maxLength: number) => {
  if (!text) {
    return 'quiet motion';
  }

  return text.length > maxLength ? `${text.slice(0, maxLength - 3)}...` : text;
};

const AtoPlanarSurface: React.FC<{energy: number; frame: number}> = ({energy, frame}) => {
  const {fps} = useVideoConfig();
  const lyric = getCurrentLyric(frame, fps);
  const pulse = interpolate(energy, [0.04, 0.42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const x = Math.sin(frame * 0.011) * 18;
  const y = Math.cos(frame * 0.009) * 12;
  const title = compactText(lyric?.text.split(' ').slice(0, 2).join(' '), 22);

  return (
    <div style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      <svg
        viewBox="0 0 1920 1080"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: 0.52 + pulse * 0.12,
        }}
      >
        <g
          transform={`translate(${x} ${y}) rotate(${Math.sin(frame * 0.006) * 0.45} 780 430)`}
        >
          <path
            d="M 604 330 L 948 378 L 894 548 L 546 492 Z"
            fill="rgba(246,248,235,0.035)"
            stroke="rgba(246,248,235,0.54)"
            strokeWidth="2"
          />
          <path
            d="M 604 330 L 948 378 M 546 492 L 894 548 M 604 330 L 546 492 M 948 378 L 894 548"
            fill="none"
            stroke="rgba(246,248,235,0.24)"
            strokeWidth="1"
            strokeDasharray="8 10"
            strokeDashoffset={-frame * 0.45}
          />
          {[
            [604, 330],
            [948, 378],
            [894, 548],
            [546, 492],
          ].map(([cx, cy], index) => (
            <circle
              key={`${cx}-${cy}`}
              cx={cx}
              cy={cy}
              r={8 + (index % 2) * 3}
              fill="rgba(246,248,235,0.08)"
              stroke="rgba(246,248,235,0.72)"
              strokeWidth="2"
            />
          ))}
          <line
            x1="948"
            y1="378"
            x2="1118"
            y2="304"
            stroke="rgba(246,248,235,0.42)"
            strokeWidth="1.5"
            strokeDasharray="5 8"
          />
          <text
            x="1130"
            y="300"
            fill="rgba(246,248,235,0.68)"
            fontFamily="Arial"
            fontSize="18"
            fontWeight="700"
          >
            plane lock
          </text>
        </g>
      </svg>
      <div
        style={{
          position: 'absolute',
          left: 626 + x * 0.6,
          top: 386 + y * 0.45,
          width: 290,
          color: 'rgba(246,248,235,0.78)',
          fontFamily: 'Arial, sans-serif',
          fontSize: 38,
          fontWeight: 800,
          lineHeight: 0.95,
          textShadow: '0 10px 24px rgba(0,0,0,0.42)',
          transform: `perspective(780px) rotateY(-22deg) rotateX(4deg) rotateZ(${
            -5 + Math.sin(frame * 0.007) * 0.4
          }deg)`,
          transformOrigin: 'left center',
          mixBlendMode: 'overlay',
          opacity: 0.48 + pulse * 0.12,
        }}
      >
        {title}
      </div>
    </div>
  );
};

const AtoSoftPanels: React.FC<{samples: number[]; energy: number; frame: number}> = ({
  frame,
}) => {
  const {fps} = useVideoConfig();
  const lyric = getCurrentLyric(frame, fps);
  const drift = Math.sin(frame * 0.011) * 18;

  return (
    <div style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(90deg, rgba(8,10,10,0.34), transparent 34%, rgba(8,10,10,0.22))',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 142 + drift * 0.4,
          top: 194,
          color: 'rgba(250,250,242,0.86)',
          fontFamily: 'Arial, sans-serif',
          textShadow: '0 10px 24px rgba(0,0,0,0.5)',
        }}
      >
        <div style={{fontSize: 12, textTransform: 'uppercase', opacity: 0.62}}>
          tracked note / soft panel
        </div>
        <div style={{fontSize: 38, fontWeight: 700, marginTop: 8}}>
          {compactText(lyric?.text.split(' ').slice(0, 3).join(' '), 20)}
        </div>
      </div>
    </div>
  );
};

const AtoMapLines: React.FC<{samples: number[]; energy: number; frame: number}> = ({
  samples,
  energy,
  frame,
}) => {
  const {fps} = useVideoConfig();
  const lyric = getCurrentLyric(frame, fps);
  const pulse = interpolate(energy, [0.04, 0.45], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const path = samples
    .slice(0, 16)
    .map((sample, index) => {
      const x = 250 + index * 92;
      const y = 360 + Math.sin(index * 0.75 + frame * 0.015) * 64 + sample * 44;
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');

  return (
    <svg
      viewBox="0 0 1920 1080"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        opacity: 0.74,
      }}
    >
      <path
        d={path}
        fill="none"
        stroke="rgba(245,246,232,0.58)"
        strokeWidth={2 + pulse * 2}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="12 16"
        strokeDashoffset={-frame}
      />
      {samples.slice(0, 6).map((sample, index) => (
        <g
          key={index}
          transform={`translate(${350 + index * 210} ${
            336 + Math.sin(frame * 0.013 + index) * 58
          })`}
          opacity={0.42 + sample * 0.4}
        >
          <circle
            r={12 + sample * 18}
            fill="rgba(210,237,224,0.12)"
            stroke="rgba(246,248,235,0.72)"
            strokeWidth="2"
          />
          <line x1="18" y1="-18" x2="84" y2="-54" stroke="rgba(246,248,235,0.46)" />
          <text
            x="94"
            y="-50"
            fill="rgba(246,248,235,0.76)"
            fontFamily="Arial"
            fontSize="22"
            fontWeight="700"
          >
            {index === 0 ? lyric?.text.split(' ')[0] ?? 'still' : `0${index}`}
          </text>
        </g>
      ))}
      <rect
        x="132"
        y="776"
        width="420"
        height="86"
        fill="rgba(10,12,12,0.18)"
        stroke="rgba(246,248,235,0.28)"
      />
      <text x="158" y="810" fill="rgba(246,248,235,0.68)" fontFamily="Arial" fontSize="18">
        route overlay / low motion
      </text>
      <text
        x="158"
        y="846"
        fill="rgba(246,248,235,0.86)"
        fontFamily="Arial"
        fontSize="30"
        fontWeight="700"
      >
        {compactText(lyric?.text, 24)}
      </text>
    </svg>
  );
};

const AtoObjectLabels: React.FC<{samples: number[]; energy: number; frame: number}> = ({
  samples,
  energy,
  frame,
}) => {
  const {fps} = useVideoConfig();
  const lyric = getCurrentLyric(frame, fps);
  const pulse = interpolate(energy, [0.04, 0.42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const driftX = Math.sin(frame * 0.01) * 18;
  const driftY = Math.cos(frame * 0.012) * 12;
  const points = [
    {x: 1010, y: 500, label: 'surface'},
    {x: 1216, y: 570, label: 'detail'},
    {x: 860, y: 674, label: compactText(lyric?.text.split(' ')[0], 12)},
  ];

  return (
    <svg
      viewBox="0 0 1920 1080"
      style={{position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none'}}
    >
      <g
        transform={`translate(${driftX} ${driftY}) rotate(${Math.sin(frame * 0.006) * 0.55} 980 580)`}
        opacity={0.5 + pulse * 0.18}
      >
        {points.map((point, index) => {
          const sample = samples[index * 5] ?? 0.2;
          const lineEndX = point.x + (index === 1 ? 176 : -150);
          const lineEndY = point.y - 54 - sample * 28;

          return (
            <g key={point.label}>
              <circle
                cx={point.x}
                cy={point.y}
                r={12 + sample * 10}
                fill="rgba(244,246,232,0.08)"
                stroke="rgba(244,246,232,0.72)"
                strokeWidth="2"
              />
              <line
                x1={point.x}
                y1={point.y}
                x2={lineEndX}
                y2={lineEndY}
                stroke="rgba(244,246,232,0.52)"
                strokeWidth="1.5"
                strokeDasharray="5 8"
              />
              <rect
                x={lineEndX - (index === 1 ? 0 : 138)}
                y={lineEndY - 24}
                width="138"
                height="42"
                fill="rgba(12,14,14,0.16)"
                stroke="rgba(244,246,232,0.28)"
              />
              <text
                x={lineEndX + (index === 1 ? 14 : -124)}
                y={lineEndY + 3}
                fill="rgba(244,246,232,0.78)"
                fontFamily="Arial"
                fontSize="18"
                fontWeight="700"
              >
                {point.label}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
};

const AtoFrameNotes: React.FC<{samples: number[]; energy: number; frame: number}> = ({
  samples,
  energy,
  frame,
}) => {
  const pulse = interpolate(energy, [0.04, 0.42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const tilt = Math.sin(frame * 0.007) * 0.85;
  const left = 430 + Math.sin(frame * 0.008) * 18;
  const top = 210 + Math.cos(frame * 0.009) * 12;

  return (
    <div style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left,
          top,
          width: 690,
          height: 440,
          border: '2px solid rgba(246,248,236,0.42)',
          transform: `perspective(1000px) rotateY(-9deg) rotateZ(${tilt}deg)`,
          opacity: 0.52 + pulse * 0.16,
          boxShadow: '0 22px 55px rgba(0,0,0,0.22)',
        }}
      >
        {[
          ['left', -16, -16],
          ['right', 628, -16],
          ['bottom-left', -16, 378],
          ['bottom-right', 628, 378],
        ].map(([key, x, y]) => (
          <div
            key={key}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: 78,
              height: 78,
              borderLeft: String(key).includes('right') ? undefined : '3px solid rgba(246,248,236,0.74)',
              borderRight: String(key).includes('right') ? '3px solid rgba(246,248,236,0.74)' : undefined,
              borderTop: String(key).includes('bottom') ? undefined : '3px solid rgba(246,248,236,0.74)',
              borderBottom: String(key).includes('bottom') ? '3px solid rgba(246,248,236,0.74)' : undefined,
            }}
          />
        ))}
      </div>
      <div
        style={{
          position: 'absolute',
          left: left + 620,
          top: top + 388,
          color: 'rgba(246,248,236,0.82)',
          fontFamily: 'Arial, sans-serif',
          textAlign: 'right',
          transform: `rotate(${tilt}deg)`,
          textShadow: '0 8px 20px rgba(0,0,0,0.46)',
        }}
      >
        <div style={{fontSize: 12, opacity: 0.58}}>frame hold / calm track</div>
        <div style={{display: 'flex', gap: 5, justifyContent: 'flex-end', marginTop: 8}}>
          {samples.slice(0, 12).map((sample, index) => (
            <div
              key={index}
              style={{
                width: 3,
                height: 8 + sample * 24,
                background: 'rgba(246,248,236,0.62)',
                borderRadius: 99,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

const AtoDiaryCard: React.FC<{samples: number[]; energy: number; frame: number}> = ({
  energy,
  frame,
}) => {
  const {fps} = useVideoConfig();
  const lyric = getCurrentLyric(frame, fps);
  const pulse = interpolate(energy, [0.04, 0.42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const floatY = Math.sin(frame * 0.01) * 10;

  return (
    <div style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          right: 142,
          top: 168 + floatY,
          width: 430,
          padding: '30px 34px 28px',
          border: '1px solid rgba(246,241,226,0.32)',
          background: 'rgba(246,241,226,0.075)',
          color: 'rgba(252,249,238,0.88)',
          fontFamily: 'Arial, sans-serif',
          transform: `perspective(900px) rotateY(7deg) rotateZ(${Math.sin(frame * 0.006) * 0.65}deg)`,
          boxShadow: '0 28px 80px rgba(0,0,0,0.26)',
          opacity: 0.62 + pulse * 0.12,
        }}
      >
        <div style={{fontSize: 12, textTransform: 'uppercase', opacity: 0.56}}>
          daily note / no sudden motion
        </div>
        <div style={{marginTop: 18, fontSize: 34, lineHeight: 1.1, fontWeight: 700}}>
          {compactText(lyric?.text, 48)}
        </div>
        <div
          style={{
            marginTop: 22,
            height: 1,
            background: 'linear-gradient(90deg, rgba(252,249,238,0.7), transparent)',
          }}
        />
        <div style={{marginTop: 14, fontSize: 13, opacity: 0.58}}>
          scene memory / quiet motion
        </div>
      </div>
    </div>
  );
};

const AtoWindowTrack: React.FC<{samples: number[]; energy: number; frame: number}> = ({
  samples,
  energy,
  frame,
}) => {
  const pulse = interpolate(energy, [0.04, 0.42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const x = Math.sin(frame * 0.008) * 16;
  const y = Math.cos(frame * 0.009) * 12;

  return (
    <svg
      viewBox="0 0 1920 1080"
      style={{position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none'}}
    >
      <g transform={`translate(${x} ${y})`} opacity={0.42 + pulse * 0.18}>
        {[0, 1, 2].map((pane) => (
          <path
            key={pane}
            d={`M ${260 + pane * 210} ${214 + pane * 32} L ${520 + pane * 214} ${
              182 + pane * 28
            } L ${596 + pane * 216} ${508 + pane * 30} L ${320 + pane * 210} ${
              548 + pane * 28
            } Z`}
            fill="rgba(236,246,238,0.025)"
            stroke="rgba(236,246,238,0.42)"
            strokeWidth="2"
          />
        ))}
        <path
          d="M 300 600 C 520 548, 720 642, 940 584 S 1320 564, 1580 604"
          fill="none"
          stroke="rgba(236,246,238,0.46)"
          strokeWidth={2 + pulse * 2}
          strokeDasharray="10 16"
          strokeDashoffset={-frame * 0.7}
        />
        {samples.slice(0, 9).map((sample, index) => (
          <circle
            key={index}
            cx={354 + index * 138}
            cy={598 + Math.sin(index * 0.6 + frame * 0.012) * 32}
            r={5 + sample * 9}
            fill="rgba(236,246,238,0.1)"
            stroke="rgba(236,246,238,0.64)"
          />
        ))}
      </g>
    </svg>
  );
};

const AtoReceiptRoute: React.FC<{samples: number[]; energy: number; frame: number}> = ({
  samples,
  energy,
  frame,
}) => {
  const {fps} = useVideoConfig();
  const lyric = getCurrentLyric(frame, fps);
  const pulse = interpolate(energy, [0.04, 0.42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 118,
          bottom: 134 + Math.sin(frame * 0.01) * 8,
          width: 360,
          padding: '24px 26px',
          color: 'rgba(34,38,34,0.78)',
          background: 'rgba(245,241,224,0.68)',
          fontFamily: 'Arial, sans-serif',
          transform: `rotate(${-2 + Math.sin(frame * 0.006) * 0.5}deg)`,
          boxShadow: '0 26px 60px rgba(0,0,0,0.24)',
          opacity: 0.68 + pulse * 0.12,
        }}
      >
        <div style={{fontSize: 12, textTransform: 'uppercase'}}>quiet route receipt</div>
        <div style={{fontSize: 28, lineHeight: 1.02, fontWeight: 700, marginTop: 12}}>
          {compactText(lyric?.text, 32)}
        </div>
        <div style={{marginTop: 18, borderTop: '1px dashed rgba(34,38,34,0.34)'}} />
        {samples.slice(0, 5).map((sample, index) => (
          <div
            key={index}
            style={{
              marginTop: 12,
              display: 'grid',
              gridTemplateColumns: '22px 1fr 38px',
              gap: 10,
              alignItems: 'center',
              fontSize: 13,
            }}
          >
            <span>{String(index + 1).padStart(2, '0')}</span>
            <span>{TRACKING_NOTES[index]}</span>
            <span>{Math.round(22 + sample * 9)}deg</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const FilmContactSheet: React.FC<{samples: number[]; energy: number; frame: number}> = ({
  samples,
  energy,
  frame,
}) => {
  const {fps} = useVideoConfig();
  const lyric = getCurrentLyric(frame, fps);
  const pulse = interpolate(energy, [0.04, 0.45], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(20,18,16,0.22), transparent 46%, rgba(20,18,16,0.34))',
          mixBlendMode: 'multiply',
        }}
      />
      {[0, 1].map((row) => (
        <div
          key={row}
          style={{
            position: 'absolute',
            left: -80 + Math.sin(frame * 0.006 + row) * 26,
            right: -80,
            top: row === 0 ? 64 : 882,
            height: 76,
            display: 'grid',
            gridTemplateColumns: 'repeat(12, 1fr)',
            gap: 12,
            opacity: 0.28 + pulse * 0.12,
          }}
        >
          {Array.from({length: 12}, (_, index) => (
            <div
              key={index}
              style={{
                border: '1px solid rgba(246,240,222,0.42)',
                background: 'rgba(246,240,222,0.035)',
              }}
            />
          ))}
        </div>
      ))}
      <div
        style={{
          position: 'absolute',
          left: 118,
          bottom: 154,
          color: 'rgba(250,244,230,0.82)',
          fontFamily: 'Arial, sans-serif',
          textShadow: '0 8px 22px rgba(0,0,0,0.48)',
          opacity: 0.68 + pulse * 0.14,
        }}
      >
        <div style={{fontSize: 13, textTransform: 'uppercase', opacity: 0.62}}>
          contact sheet / take {String((Math.floor(frame / fps) % 24) + 1).padStart(2, '0')}
        </div>
        <div style={{fontSize: 34, fontWeight: 700, maxWidth: 560, lineHeight: 1.05}}>
          {compactText(lyric?.text, 34)}
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.11,
          backgroundImage:
            'radial-gradient(circle, rgba(255,248,220,0.22) 1px, transparent 1px)',
          backgroundSize: '11px 11px',
          transform: `translate(${frame % 11}px, ${frame % 7}px)`,
        }}
      />
    </div>
  );
};

const GlassEcho: React.FC<{samples: number[]; energy: number; frame: number}> = ({
  samples,
  energy,
  frame,
}) => {
  const pulse = interpolate(energy, [0.04, 0.45], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const points = samples
    .map((sample, index) => {
      const x = 420 + (index / (samples.length - 1)) * 1080;
      const y = 700 + Math.sin(index * 0.42 + frame * 0.035) * 18 - sample * 130;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      <svg
        viewBox="0 0 1920 1080"
        style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}
      >
        <polyline
          points={points}
          fill="none"
          stroke="rgba(237,248,244,0.74)"
          strokeWidth={3 + pulse * 4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points={points}
          fill="none"
          stroke="rgba(154,214,202,0.34)"
          strokeWidth={18 + pulse * 20}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.35"
        />
      </svg>
    </div>
  );
};

export const MusicPulse: React.FC<MusicPulseProps> = ({
  audioFile = 'song.mp3',
  variant = 'minimal-bars',
  frameOffset = 0,
}) => {
  const localFrame = useCurrentFrame();
  const frame = localFrame + frameOffset;
  const {fps} = useVideoConfig();
  const audioData = useAudioData(staticFile(audioFile));

  const samples = useMemo(() => {
    if (!audioData) {
      return fallbackSamples(frame);
    }

    return visualizeAudio({
      audioData,
      frame,
      fps,
      numberOfSamples: BAR_COUNT,
      optimizeFor: 'speed',
      smoothing: true,
    }).map((value) => Math.min(1, value * 1.9));
  }, [audioData, fps, frame]);

  const energy =
    samples.reduce((sum, sample) => sum + sample, 0) / Math.max(1, samples.length);

  return (
    <>
      {isAtoStyle(variant) ? (
        <>
          <AtoSceneGrade energy={energy} frame={frame} />
          <AtoPlanarSurface energy={energy} frame={frame} />
        </>
      ) : (
        <BackgroundGrade energy={energy} />
      )}
      {variant === 'minimal-bars' ? <MinimalBars samples={samples} /> : null}
      {variant === 'neon-orbit' ? (
        <NeonOrbit samples={samples} energy={energy} frame={frame} />
      ) : null}
      {variant === 'kinetic-grid' ? (
        <KineticGrid samples={samples} energy={energy} frame={frame} />
      ) : null}
      {variant === 'aurora-wave' ? (
        <AuroraWave samples={samples} energy={energy} frame={frame} />
      ) : null}
      {variant === 'ato-chill' ? (
        <AtoChill samples={samples} energy={energy} frame={frame} />
      ) : null}
      {variant === 'ato-soft-panels' ? (
        <AtoSoftPanels samples={samples} energy={energy} frame={frame} />
      ) : null}
      {variant === 'ato-map-lines' ? (
        <AtoMapLines samples={samples} energy={energy} frame={frame} />
      ) : null}
      {variant === 'ato-object-labels' ? (
        <AtoObjectLabels samples={samples} energy={energy} frame={frame} />
      ) : null}
      {variant === 'ato-frame-notes' ? (
        <AtoFrameNotes samples={samples} energy={energy} frame={frame} />
      ) : null}
      {variant === 'ato-diary-card' ? (
        <AtoDiaryCard samples={samples} energy={energy} frame={frame} />
      ) : null}
      {variant === 'ato-window-track' ? (
        <AtoWindowTrack samples={samples} energy={energy} frame={frame} />
      ) : null}
      {variant === 'ato-receipt-route' ? (
        <AtoReceiptRoute samples={samples} energy={energy} frame={frame} />
      ) : null}
      {variant === 'film-contact-sheet' ? (
        <FilmContactSheet samples={samples} energy={energy} frame={frame} />
      ) : null}
      {variant === 'glass-echo' ? (
        <GlassEcho samples={samples} energy={energy} frame={frame} />
      ) : null}
    </>
  );
};
