import React from 'react';
import {
  AbsoluteFill,
  Audio,
  interpolate,
  Loop,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {ArchitectureStack3D} from './components/ArchitectureStack3D';
import {AudioWave3DStage} from './components/AudioWave3DStage';
import {Bgm, type BgmSectionGain} from './components/Bgm';
import {ChapterTransition3D} from './components/ChapterTransition3D';
import {ComparisonStage3D} from './components/ComparisonStage3D';
import {CutIn3DBurst} from './components/CutIn3DBurst';
import {DeformableCloth3DStage} from './components/DeformableCloth3DStage';
import {CheckIcon, CrossIcon, PlayIcon} from './components/Icons';
import {Live2DAvatar} from './components/Live2DAvatar';
import {MeshPipeline3DViewport} from './components/MeshPipeline3DViewport';
import {
  BlurSplitText,
  BorderBeam,
  BurstAccent,
  ChapterSlideIn,
  DiagonalShapeTransition,
  GlitchEffect,
  KineticSubtitleText,
  MaskRevealText,
  MicroShakeContainer,
  ShineSweep,
  SparkleOverlay,
  TypewriterCommand,
} from './components/MotionEffects';
import {Opener3DStage} from './components/Opener3DStage';
import {AnimatedRemoteDesktopDemo} from './components/RemoteDesktopDemo';
import {SecurityRadar3D} from './components/SecurityRadar3D';
import {VideoShowcaseCard} from './components/VideoShowcaseCard';
import {
  AnimatedArchitectureDiagram,
  AnimatedDiffReview,
  AnimatedFrameSeekDiagram,
  AnimatedSplitComparison,
  CodePreviewCard,
  UiSpotlightFrame,
} from './components/VisualDiagrams';
import {getSeDurationFrames, getSeSource, inferLineSe} from './se';
import {buildPatternOverlayStyle, resolveThemeAccent} from './theme';
import {
  computeLineTimings,
  computeShortsChapterTimings,
  DEFAULT_OPENER_SEC,
  DEFAULT_SHORTS_LINE_PAUSE_SEC,
  filterShortsDialogue,
  totalVideoFrames,
} from './timing';
import {
  type CharacterProfile,
  type DialogueLine,
  FPS,
  type LineTiming,
  type SeAudioConfig,
  type ToolVideoProps,
} from './types';

const FONT = '"Noto Sans JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';
const MONO = '"JetBrains Mono", "Fira Code", ui-monospace, monospace';

const S = {
  bg: '#0F1624',
  surface: '#172133',
  surfaceHigh: '#1F2C44',
  border: '#2A3A55',
  borderBright: '#475D82',
  text: '#F8FAFC',
  textSub: '#CBD5E1',
  textMuted: '#94A3B8',
  accent: '#FFD60A',
  accentSoft: 'rgba(255, 214, 10, 0.14)',
  accentBorder: 'rgba(255, 214, 10, 0.65)',
  ok: '#34D399',
  okSoft: 'rgba(52, 211, 153, 0.14)',
  okBorder: 'rgba(52, 211, 153, 0.5)',
  ng: '#FB7185',
  ngSoft: 'rgba(251, 113, 133, 0.14)',
  ngBorder: 'rgba(251, 113, 133, 0.5)',
  cyan: '#38BDF8',
};

const assetSrc = (p?: string): string | null => {
  if (!p) return null;
  if (p.startsWith('http://') || p.startsWith('https://') || p.startsWith('data:')) return p;
  return staticFile(p.replace(/^\/+/, ''));
};

const resolveSe = (se: SeAudioConfig | undefined, key: keyof SeAudioConfig, fallback: string) =>
  assetSrc(se?.[key] ?? fallback);

const resolveAvatar = (ch: CharacterProfile, emotion?: string): string | null => {
  const byEmo = emotion && ch.avatars ? ch.avatars[emotion] : undefined;
  return assetSrc(byEmo || ch.avatar);
};

const activeLineAt = (
  timings: LineTiming[],
  localFrame: number,
): {index: number; item: LineTiming | null} => {
  for (let i = 0; i < timings.length; i++) {
    const t = timings[i];
    if (localFrame >= t.startFrame && localFrame < t.startFrame + t.durationFrames) {
      return {index: i, item: t};
    }
  }
  if (timings.length > 0 && localFrame >= timings[timings.length - 1].startFrame) {
    return {index: timings.length - 1, item: timings[timings.length - 1]};
  }
  return {index: 0, item: timings[0] ?? null};
};

// Vertical Shorts Background (9:16 Studio Minimal Dark)
const ShortsBackdrop: React.FC<{
  omniVideo?: string;
  omniVideoDurationSec?: number;
  themePreset?: ToolVideoProps['meta']['themePreset'];
}> = ({omniVideo, omniVideoDurationSec = 10, themePreset}) => {
  const {fps} = useVideoConfig();
  const palette = resolveThemeAccent(themePreset);
  const patternStyle = buildPatternOverlayStyle(palette.bgPattern, palette.accent);
  const vSrc = assetSrc(omniVideo);
  const loopDurationInFrames = Math.max(
    1,
    Math.floor(Math.max(0.5, omniVideoDurationSec - 0.15) * fps),
  );
  return (
    <AbsoluteFill style={{backgroundColor: palette.bgTint, overflow: 'hidden'}}>
      {vSrc ? (
        <>
          <Loop durationInFrames={loopDurationInFrames}>
            <OffthreadVideo
              src={vSrc}
              muted
              style={{width: '100%', height: '100%', objectFit: 'cover', opacity: 0.22}}
            />
          </Loop>
          <AbsoluteFill
            style={{
              background:
                'linear-gradient(180deg, rgba(18,19,22,0.88) 0%, rgba(18,19,22,0.78) 55%, rgba(18,19,22,0.96) 100%)',
            }}
          />
        </>
      ) : (
        <>
          <AbsoluteFill
            style={{
              background: `radial-gradient(ellipse at 32% 16%, ${palette.accent}2e 0%, rgba(15,22,36,0) 50%), radial-gradient(ellipse at 76% 78%, rgba(56,189,248,0.12) 0%, rgba(15,22,36,0) 48%), linear-gradient(180deg, ${palette.bgTint} 0%, ${palette.bgTint} 62%, #090E18 100%)`,
            }}
          />
          <AbsoluteFill style={patternStyle} />
        </>
      )}
    </AbsoluteFill>
  );
};

// Top Header inside Shorts Safe Zone (top: 112px)
const ShortsHeader: React.FC<{
  meta: ToolVideoProps['meta'];
  stepLabel: string;
  stepNum: string;
}> = ({meta, stepLabel, stepNum}) => {
  const palette = resolveThemeAccent(meta.themePreset);
  return (
    <div
      style={{
        position: 'absolute',
        top: 114,
        left: 44,
        right: 96,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        zIndex: 10,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'stretch',
          transform: 'skewX(-12deg)',
          border: `2px solid ${palette.accent}`,
          boxShadow: '5px 5px 0 rgba(0, 0, 0, 0.68)',
          backgroundColor: '#0A101E',
        }}
      >
        <div
          style={{
            background: palette.accentGradient,
            color: palette.accentOnSolid,
            textShadow:
              palette.accentOnSolid === '#FFFFFF' ? '0 1px 4px rgba(0, 0, 0, 0.48)' : 'none',
            fontSize: 22,
            fontWeight: 900,
            padding: '7px 14px',
            display: 'flex',
            alignItems: 'center',
            letterSpacing: '0.02em',
          }}
        >
          <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>{stepNum}</span>
        </div>
        <div
          style={{
            background: 'linear-gradient(180deg, #1A2A48 0%, #0D1628 100%)',
            color: '#FFFFFF',
            fontSize: 22,
            fontWeight: 900,
            padding: '7px 18px',
            display: 'flex',
            alignItems: 'center',
            letterSpacing: '0.04em',
            textShadow: '2px 2px 0 rgba(0, 0, 0, 0.85)',
          }}
        >
          <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>{stepLabel}</span>
        </div>
      </div>
      <div style={{textAlign: 'right', opacity: 0.92}}>
        <div
          style={{
            fontSize: 22,
            fontWeight: 900,
            color: S.text,
            borderBottom: `3px solid ${palette.accent}`,
            paddingBottom: 2,
            textShadow: '0 2px 8px rgba(0, 0, 0, 0.85)',
            display: 'inline-block',
          }}
        >
          {meta.toolName}
        </div>
        {meta.isOss && (
          <div
            style={{
              fontSize: 13,
              fontWeight: 800,
              color: S.ok,
              letterSpacing: '0.14em',
              marginTop: 2,
            }}
          >
            OSS · FREE
          </div>
        )}
      </div>
    </div>
  );
};

// Shorts Character + Subtitle Dock (strictly above 320px bottom Shorts UI safe zone!)
const ShortsDialogueDock: React.FC<{
  characters: ToolVideoProps['characters'];
  activeLine: DialogueLine | null;
  localFrame: number;
  lineStartFrame: number;
  audioFrames?: number;
  prevSpeaker?: DialogueLine['speaker'];
  themePreset?: ToolVideoProps['meta']['themePreset'];
}> = ({
  characters,
  activeLine,
  localFrame,
  lineStartFrame,
  audioFrames = 0,
  prevSpeaker,
  themePreset,
}) => {
  const {fps} = useVideoConfig();
  const speaker = activeLine?.speaker ?? 'lead';
  const isLead = speaker === 'lead';
  const ch = isLead ? characters.lead : characters.junior;
  const leadSrc = resolveAvatar(characters.lead, isLead ? activeLine?.emotion : 'normal');
  const juniorSrc = resolveAvatar(characters.junior, !isLead ? activeLine?.emotion : 'normal');

  const pop = spring({
    frame: Math.max(0, localFrame - lineStartFrame),
    fps,
    config: {damping: 16, stiffness: 200},
  });
  const elapsedInLine = Math.max(0, localFrame - lineStartFrame);
  const speakerChanged = prevSpeaker !== undefined && prevSpeaker !== speaker;
  const focusRaw = speakerChanged
    ? interpolate(elapsedInLine, [0, 10], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 1;
  const focusEase = focusRaw * focusRaw * (3 - 2 * focusRaw);
  const leadFocus = isLead ? focusEase : 1 - focusEase;
  const juniorFocus = 1 - leadFocus;

  const leadOpacity = interpolate(leadFocus, [0, 1], [0.68, 1]);
  const juniorOpacity = interpolate(juniorFocus, [0, 1], [0.68, 1]);
  const leadScale = interpolate(leadFocus, [0, 1], [0.94, 1.03]);
  const juniorScale = interpolate(juniorFocus, [0, 1], [0.94, 1.03]);
  const leadY = interpolate(leadFocus, [0, 1], [6, 0]);
  const juniorY = interpolate(juniorFocus, [0, 1], [6, 0]);
  const leadBright = interpolate(leadFocus, [0, 1], [0.78, 1]);
  const juniorBright = interpolate(juniorFocus, [0, 1], [0.78, 1]);
  const palette = resolveThemeAccent(themePreset);
  const accentColor = isLead ? palette.accent : S.cyan;

  return (
    <div
      style={{
        position: 'absolute',
        left: 36,
        right: 92, // keep clear of YouTube Shorts right-side action buttons
        bottom: 430, // keep clear of YouTube Shorts bottom handle/title/description overlay
        zIndex: 25,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      {/* Characters row — wide 460x225 canvases keep outstretched hands unclipped while preserving head X */}
      <div
        style={{
          position: 'relative',
          height: 220,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: -104,
            bottom: 0,
            width: 460,
            height: 225,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            opacity: leadOpacity,
            transform: `translateY(${leadY.toFixed(2)}px) scale(${leadScale.toFixed(3)})`,
            transformOrigin: 'bottom center',
            filter: `brightness(${leadBright.toFixed(3)})`,
          }}
        >
          {leadSrc && (
            <Live2DAvatar
              speakerRole="lead"
              emotion={isLead ? activeLine?.emotion : 'normal'}
              mangaEmote={isLead ? (activeLine?.mangaEmote ?? 'auto') : 'none'}
              gesture={isLead ? (activeLine?.gesture ?? 'auto') : 'none'}
              isSpeaking={isLead}
              elapsedInLine={localFrame - lineStartFrame}
              audioFrames={audioFrames}
              audioSrc={isLead ? assetSrc(activeLine?.audioFile) : undefined}
              width={460}
              height={225}
              fallbackSrc={leadSrc}
            />
          )}
        </div>
        <div
          style={{
            position: 'absolute',
            right: -104,
            bottom: 0,
            width: 460,
            height: 225,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            opacity: juniorOpacity,
            transform: `translateY(${juniorY.toFixed(2)}px) scale(${juniorScale.toFixed(3)})`,
            transformOrigin: 'bottom center',
            filter: `brightness(${juniorBright.toFixed(3)})`,
          }}
        >
          {juniorSrc && (
            <Live2DAvatar
              speakerRole="junior"
              emotion={!isLead ? activeLine?.emotion : 'normal'}
              mangaEmote={!isLead ? (activeLine?.mangaEmote ?? 'auto') : 'none'}
              gesture={!isLead ? (activeLine?.gesture ?? 'auto') : 'none'}
              isSpeaking={!isLead}
              elapsedInLine={localFrame - lineStartFrame}
              audioFrames={audioFrames}
              audioSrc={!isLead ? assetSrc(activeLine?.audioFile) : undefined}
              width={460}
              height={225}
              fallbackSrc={juniorSrc}
            />
          )}
        </div>
      </div>

      {/* Plan A: Sharp TV Variety Zabuton Band + Skewed Metallic Speaker Plate */}
      {activeLine && (
        <div
          style={{
            position: 'relative',
            marginTop: 12,
            display: 'flex',
            flexDirection: 'column',
            alignItems: isLead ? 'flex-start' : 'flex-end',
            transform: `translateY(${interpolate(pop, [0, 1], [10, 0])}px)`,
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'stretch',
              flexDirection: isLead ? 'row' : 'row-reverse',
              marginLeft: isLead ? 12 : 0,
              marginRight: isLead ? 0 : 12,
              marginBottom: -2,
              transform: 'skewX(-12deg)',
              border: '2px solid #080C16',
              boxShadow: '4px 4px 0 rgba(0, 0, 0, 0.78)',
              zIndex: 2,
            }}
          >
            <div
              style={{
                background: isLead
                  ? 'linear-gradient(180deg, #FFE66D 0%, #FFD60A 60%, #D97706 100%)'
                  : 'linear-gradient(180deg, #7DD3FC 0%, #38BDF8 60%, #0284C7 100%)',
                color: '#080C16',
                fontSize: 21,
                fontWeight: 900,
                padding: '3px 16px',
                letterSpacing: '0.03em',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>{ch.name}</span>
            </div>
            <div
              style={{
                background: '#0D1628',
                color: isLead ? '#FDE047' : '#7DD3FC',
                borderLeft: isLead ? `2px solid ${accentColor}` : 'none',
                borderRight: isLead ? 'none' : `2px solid ${accentColor}`,
                fontSize: 17,
                fontWeight: 800,
                padding: '3px 12px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
                {ch.roleLabel}
              </span>
            </div>
          </div>
          <div
            style={{
              position: 'relative',
              width: '100%',
              background:
                'linear-gradient(180deg, rgba(16, 26, 48, 0.96) 0%, rgba(8, 13, 24, 0.98) 100%)',
              borderTop: `4px solid ${accentColor}`,
              borderBottom: '3px solid rgba(255, 255, 255, 0.14)',
              borderLeft: isLead
                ? `7px solid ${accentColor}`
                : '2px solid rgba(255, 255, 255, 0.16)',
              borderRight: isLead
                ? '2px solid rgba(255, 255, 255, 0.16)'
                : `7px solid ${accentColor}`,
              padding: '18px 24px 20px',
              boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 12px 32px rgba(0, 0, 0, 0.72)',
            }}
          >
            <div
              style={{
                fontSize: 35,
                lineHeight: 1.38,
                fontWeight: 900,
                color: '#FFFFFF',
                letterSpacing: '0.01em',
                fontFeatureSettings: '"palt" 1',
                wordBreak: 'auto-phrase',
                overflowWrap: 'anywhere',
                WebkitTextStroke: '5px rgba(6, 10, 18, 0.95)',
                paintOrder: 'stroke fill',
                textShadow: '3px 3px 0 rgba(0, 0, 0, 0.9)',
              }}
            >
              <KineticSubtitleText
                text={activeLine.text}
                localFrame={localFrame}
                lineStartFrame={lineStartFrame}
                audioFrames={audioFrames}
                accentColor={isLead ? palette.accentText : '#7DD3FC'}
                baseColor={S.text}
              />
            </div>
            {audioFrames > 0 ? (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 3,
                  background: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <div
                  style={{
                    width: `${(Math.max(0, Math.min(1, (localFrame - lineStartFrame) / Math.max(1, audioFrames * 0.95))) * 100).toFixed(2)}%`,
                    height: '100%',
                    background: accentColor,
                    boxShadow: `0 0 8px ${accentColor}`,
                  }}
                />
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};

// Shared timing window for ShortsCutIn visual + SE so audio and animation stay frame-locked.
// Shorts body audio runs at 1.10x tempo, so delaySec is scaled by 1/1.10.
const SHORTS_TEMPO_FACTOR = 1.1;
const computeShortsCutInWindow = (
  line: DialogueLine | null,
  lineDurationFrames: number,
  fps: number,
): {delayFrames: number; durationFrames: number} | null => {
  if (!line?.cutIn) return null;
  const maxDelay = Math.max(0, lineDurationFrames - 45);
  const rawDelay = Math.round(((line.cutIn.delaySec ?? 0) / SHORTS_TEMPO_FACTOR) * fps);
  const delayFrames = Math.min(Math.max(0, rawDelay), maxDelay);
  const desiredDur = Math.max(45, Math.round((line.cutIn.durationSec ?? 3.0) * fps));
  const durationFrames = Math.min(desiredDur, Math.max(36, lineDurationFrames - delayFrames));
  return {delayFrames, durationFrames};
};

const SHORTS_CUTIN_TONES = {
  accent: {
    metal:
      'linear-gradient(115deg, #FFF7CC 0%, #FFD60A 24%, #B45309 50%, #FFE66D 76%, #F59E0B 100%)',
    bg: 'linear-gradient(135deg, rgba(24,38,70,0.97) 0%, rgba(10,16,32,0.99) 100%)',
    badgeBg: 'linear-gradient(180deg, #FFF3B0 0%, #FFD60A 50%, #D97706 100%)',
    badgeText: '#080C16',
    glow: 'rgba(255, 214, 10, 0.52)',
    subColor: '#FDE68A',
  },
  ok: {
    metal:
      'linear-gradient(115deg, #D1FAE5 0%, #34D399 24%, #047857 50%, #6EE7B7 76%, #10B981 100%)',
    bg: 'linear-gradient(135deg, rgba(14,44,40,0.97) 0%, rgba(6,18,16,0.99) 100%)',
    badgeBg: 'linear-gradient(180deg, #A7F3D0 0%, #34D399 50%, #059669 100%)',
    badgeText: '#041611',
    glow: 'rgba(52, 211, 153, 0.52)',
    subColor: '#A7F3D0',
  },
  warning: {
    metal:
      'linear-gradient(115deg, #FFE4E6 0%, #FB7185 24%, #9F1239 50%, #FDA4AF 76%, #E11D48 100%)',
    bg: 'linear-gradient(135deg, rgba(54,18,30,0.97) 0%, rgba(18,6,12,0.99) 100%)',
    badgeBg: 'linear-gradient(180deg, #FECDD3 0%, #FB7185 50%, #E11D48 100%)',
    badgeText: '#1A060B',
    glow: 'rgba(251, 113, 133, 0.55)',
    subColor: '#FECDD3',
  },
  surprise: {
    metal:
      'linear-gradient(115deg, #E0F2FE 0%, #38BDF8 24%, #0369A1 50%, #BAE6FD 76%, #0EA5E9 100%)',
    bg: 'linear-gradient(135deg, rgba(16,38,62,0.97) 0%, rgba(6,14,26,0.99) 100%)',
    badgeBg: 'linear-gradient(180deg, #E0F2FE 0%, #38BDF8 50%, #0284C7 100%)',
    badgeText: '#04131E',
    glow: 'rgba(56, 189, 248, 0.55)',
    subColor: '#BAE6FD',
  },
} as const;

// Commercial Broadcast Studio Cut-in overlay for Shorts
const ShortsCutIn: React.FC<{
  line: DialogueLine | null;
  localFrame: number;
  lineStartFrame: number;
  lineDurationFrames: number;
}> = ({line, localFrame, lineStartFrame, lineDurationFrames}) => {
  const {fps} = useVideoConfig();
  const win = computeShortsCutInWindow(line, lineDurationFrames, fps);
  if (!line?.cutIn || !win) return null;
  const rel = localFrame - (lineStartFrame + win.delayFrames);
  if (rel < 0 || rel > win.durationFrames) return null;
  const prog = spring({frame: rel, fps, config: {damping: 15, stiffness: 280, mass: 0.65}});
  const fadeStart = Math.max(10, win.durationFrames - 10);
  const fade = interpolate(rel, [fadeStart, win.durationFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const toneKey = line.cutIn.tone ?? 'accent';
  const palette = SHORTS_CUTIN_TONES[toneKey];

  const rotX = interpolate(prog, [0, 1], [22, 0]);
  const scale = interpolate(prog, [0, 1], [0.84, 1]);
  const sheenX = interpolate(rel, [3, 24], [-35, 135], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const holdPct = interpolate(rel, [0, Math.max(1, win.durationFrames - 10)], [100, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const clip =
    'polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px)';

  return (
    <div
      style={{
        position: 'absolute',
        top: 158,
        left: 0,
        right: 0,
        height: 224,
        zIndex: 40,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 36px',
        pointerEvents: 'none',
      }}
    >
      <CutIn3DBurst
        mode="cutin"
        tone={toneKey}
        fromLeft
        width={1080}
        height={224}
        durationFrames={win.durationFrames}
        relativeFrame={rel}
      />
      <div
        style={{
          position: 'relative',
          opacity: fade,
          transform: `perspective(1000px) rotateX(${rotX}deg) scale(${scale})`,
          filter: `drop-shadow(0 16px 30px rgba(0,0,0,0.78)) drop-shadow(0 0 18px ${palette.glow})`,
          maxWidth: 960,
        }}
      >
        <div style={{padding: 3, background: palette.metal, clipPath: clip}}>
          <div
            style={{
              position: 'relative',
              background: `repeating-linear-gradient(-45deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 2px, transparent 2px, transparent 8px), ${palette.bg}`,
              clipPath: clip,
              padding: '14px 36px 18px 36px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 6,
              overflow: 'hidden',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -8px 20px rgba(0,0,0,0.52)',
            }}
          >
            {/* Diagonal Specular Sheen */}
            <div
              style={{
                position: 'absolute',
                top: -30,
                bottom: -30,
                left: `${sheenX}%`,
                width: 110,
                transform: 'skewX(-28deg)',
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.28) 50%, rgba(255,255,255,0) 100%)',
                pointerEvents: 'none',
              }}
            />
            {line.cutIn.badge ? (
              <span
                style={{
                  display: 'inline-block',
                  background: palette.badgeBg,
                  color: palette.badgeText,
                  fontSize: 18,
                  fontWeight: 900,
                  padding: '2px 14px',
                  transform: 'skewX(-12deg)',
                  border: '1.5px solid rgba(255,255,255,0.65)',
                  letterSpacing: '0.08em',
                  boxShadow: '0 3px 10px rgba(0,0,0,0.55)',
                }}
              >
                <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
                  {line.cutIn.badge}
                </span>
              </span>
            ) : null}
            <div
              style={{
                fontSize: 34,
                fontWeight: 900,
                color: '#FFFFFF',
                textAlign: 'center',
                lineHeight: 1.18,
                letterSpacing: '0.02em',
                WebkitTextStroke: '4px #060913',
                paintOrder: 'stroke fill',
                textShadow: `0 3px 0 rgba(0,0,0,0.92), 0 0 16px ${palette.glow}`,
              }}
            >
              {line.cutIn.text}
            </div>
            {line.cutIn.subtext ? (
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: palette.subColor,
                  textAlign: 'center',
                  textShadow: '0 2px 6px rgba(0,0,0,0.9)',
                }}
              >
                {line.cutIn.subtext}
              </div>
            ) : null}
            {/* Live Hold Rail */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: 4,
                background: 'rgba(255,255,255,0.08)',
              }}
            >
              <div
                style={{
                  width: `${holdPct.toFixed(2)}%`,
                  height: '100%',
                  background: palette.metal,
                  boxShadow: `0 0 10px ${palette.glow}`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Vertical Opener Scene (high-impact 3-zone Shorts hook filling top-to-bottom safe area)
const ShortsOpenerSlide: React.FC<{props: ToolVideoProps; durationInFrames: number}> = ({
  props,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const opener = props.scenes.opener;
  const phase2Start = Math.round(durationInFrames * (opener?.audioSwitchRatio ?? 0.46));
  const isPhase2 = frame >= phase2Start;
  const phaseFrame = isPhase2 ? frame - phase2Start : frame;

  const pop = spring({
    frame: phaseFrame,
    fps,
    config: {damping: 13, stiffness: 220},
  });
  const headerSlide = spring({
    frame,
    fps,
    config: {damping: 16, stiffness: 180},
  });
  const flashOpacity = isPhase2
    ? interpolate(phaseFrame, [0, 8], [0.34, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 0;
  const subtleZoom = interpolate(frame, [0, phase2Start], [1.0, 1.03], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const pulse = interpolate(Math.sin(frame * 0.22), [-1, 1], [0.55, 1]);

  const leadSrc = resolveAvatar(props.characters.lead, isPhase2 ? 'explain' : 'caution');
  const juniorSrc = resolveAvatar(props.characters.junior, isPhase2 ? 'sparkle' : 'thinking');
  const activeSpeaker = isPhase2 ? props.characters.lead : props.characters.junior;
  const activeSpeakerColor = isPhase2 ? S.accent : S.cyan;

  const phaseColor = isPhase2 ? S.ok : S.ng;
  const phaseSoft = isPhase2 ? S.okSoft : S.ngSoft;
  const painChips = (props.scenes.problem?.painPoints ?? []).slice(0, 2);
  const highlightChips = (props.scenes.hook?.highlights ?? []).slice(0, 2);

  const use3D = opener?.enable3D !== false;
  return (
    <AbsoluteFill style={{fontFamily: FONT, overflow: 'hidden'}}>
      {use3D ? (
        <Opener3DStage
          durationInFrames={durationInFrames}
          silenceStart={Math.max(12, phase2Start - 8)}
          dropFrame={phase2Start}
          themePreset={props.meta.themePreset}
          aspect="shorts"
        />
      ) : (
        <>
          <ShortsBackdrop
            omniVideo={opener?.omniVideo}
            omniVideoDurationSec={opener?.omniVideoDurationSec}
            themePreset={props.meta.themePreset}
          />
          <AbsoluteFill
            style={{
              background: isPhase2
                ? 'radial-gradient(circle at 50% 24%, rgba(52,211,153,0.20) 0%, rgba(245,158,11,0.10) 36%, rgba(18,19,22,0) 70%)'
                : 'radial-gradient(circle at 50% 24%, rgba(248,113,113,0.22) 0%, rgba(245,158,11,0.06) 38%, rgba(18,19,22,0) 70%)',
            }}
          />
          <AbsoluteFill
            style={{
              backgroundImage: isPhase2
                ? 'linear-gradient(rgba(52,211,153,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(52,211,153,0.055) 1px, transparent 1px)'
                : 'linear-gradient(rgba(248,113,113,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(248,113,113,0.055) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
            }}
          />
        </>
      )}

      {/* Viewfinder corner brackets framing the active Shorts safe zone */}
      <div
        style={{
          position: 'absolute',
          top: 88,
          left: 30,
          right: 30,
          bottom: 414,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: 34,
            height: 34,
            borderTop: `3px solid ${phaseColor}`,
            borderLeft: `3px solid ${phaseColor}`,
            opacity: 0.65,
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: 34,
            height: 34,
            borderTop: `3px solid ${phaseColor}`,
            borderRight: `3px solid ${phaseColor}`,
            opacity: 0.65,
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            width: 34,
            height: 34,
            borderBottom: `3px solid ${phaseColor}`,
            borderLeft: `3px solid ${phaseColor}`,
            opacity: 0.65,
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            right: 0,
            width: 34,
            height: 34,
            borderBottom: `3px solid ${phaseColor}`,
            borderRight: `3px solid ${phaseColor}`,
            opacity: 0.65,
          }}
        />
      </div>

      {/* Main 3-zone vertical layout inside Shorts safe area (top: 108px, bottom: 430px) */}
      <div
        style={{
          position: 'absolute',
          top: 108,
          left: 44,
          right: 44,
          bottom: 430,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 24,
        }}
      >
        {/* ZONE 1: Top Tool Title Banner & Phase Step Indicator */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            transform: `translateY(${interpolate(headerSlide, [0, 1], [-18, 0])}px)`,
            opacity: interpolate(headerSlide, [0, 1], [0.2, 1]),
          }}
        >
          {/* Status bar row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                backgroundColor: 'rgba(27, 29, 35, 0.92)',
                border: `1.5px solid ${S.accentBorder}`,
                borderRadius: 999,
                padding: '8px 20px',
              }}
            >
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: '50%',
                  backgroundColor: S.accent,
                  opacity: pulse,
                }}
              />
              <span
                style={{
                  fontFamily: MONO,
                  fontSize: 20,
                  fontWeight: 800,
                  color: S.accent,
                  letterSpacing: '0.08em',
                }}
              >
                TOOL SURVEY
              </span>
              {props.meta.isOss && (
                <span
                  style={{
                    fontSize: 18,
                    fontWeight: 900,
                    color: '#111216',
                    backgroundColor: S.ok,
                    padding: '2px 10px',
                    borderRadius: 999,
                  }}
                >
                  OSS
                </span>
              )}
              {props.meta.startingPrice && (
                <span style={{fontSize: 19, fontWeight: 700, color: S.text}}>
                  {props.meta.startingPrice}
                </span>
              )}
            </div>

            {/* 2-step phase switcher pill */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                backgroundColor: 'rgba(27, 29, 35, 0.92)',
                border: `1.5px solid ${S.borderBright}`,
                borderRadius: 999,
                padding: '6px 10px',
              }}
            >
              <span
                style={{
                  fontSize: 18,
                  fontWeight: 900,
                  padding: '4px 14px',
                  borderRadius: 999,
                  backgroundColor: !isPhase2 ? S.ng : 'transparent',
                  color: !isPhase2 ? '#111216' : S.textMuted,
                }}
              >
                01 課題
              </span>
              <span
                style={{
                  fontSize: 18,
                  fontWeight: 900,
                  padding: '4px 14px',
                  borderRadius: 999,
                  backgroundColor: isPhase2 ? S.ok : 'transparent',
                  color: isPhase2 ? '#111216' : S.textMuted,
                }}
              >
                02 結論
              </span>
            </div>
          </div>

          {/* Hero Tool Name Card */}
          <div
            style={{
              backgroundColor: 'rgba(27, 29, 35, 0.92)',
              borderTop: `1.5px solid ${S.borderBright}`,
              borderRight: `1.5px solid ${S.borderBright}`,
              borderBottom: `1.5px solid ${S.borderBright}`,
              borderLeft: `9px solid ${S.accent}`,
              borderRadius: 22,
              padding: '22px 28px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              boxShadow: '0 14px 36px rgba(0,0,0,0.45)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <span
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: S.accent,
                  letterSpacing: '0.03em',
                }}
              >
                {props.meta.category}
              </span>
              {props.meta.developer && (
                <span style={{fontSize: 20, fontWeight: 600, color: S.textMuted}}>
                  by {props.meta.developer}
                </span>
              )}
            </div>
            <div
              style={{
                fontSize: 60,
                fontWeight: 900,
                color: S.text,
                lineHeight: 1.12,
                letterSpacing: '-0.02em',
              }}
            >
              {props.meta.toolName}
            </div>
          </div>
        </div>

        {/* ZONE 2: High-Impact Main Hook Card */}
        <div
          style={{
            position: 'relative',
            background: isPhase2
              ? 'linear-gradient(180deg, rgba(24,38,34,0.94) 0%, rgba(22,25,32,0.96) 100%)'
              : 'linear-gradient(180deg, rgba(42,24,28,0.94) 0%, rgba(22,24,30,0.96) 100%)',
            border: `2.5px solid ${phaseColor}`,
            borderRadius: 28,
            padding: '32px 32px 28px',
            boxShadow: isPhase2
              ? '0 20px 50px rgba(52, 211, 153, 0.16), 0 14px 36px rgba(0, 0, 0, 0.55)'
              : '0 20px 50px rgba(248, 113, 113, 0.16), 0 14px 36px rgba(0, 0, 0, 0.55)',
            transform: `scale(${isPhase2 ? interpolate(pop, [0, 1], [1.06, 1]) : subtleZoom * interpolate(pop, [0, 1], [0.94, 1])})`,
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          <BorderBeam
            borderRadius={28}
            borderWidth={2.8}
            durationFrames={105}
            beamLength={22}
            color={isPhase2 ? S.ok : S.ng}
            secondaryColor={isPhase2 ? S.accent : '#FDA4AF'}
            dual
          />
          {/* Icon + Phase Label + Active Speaker Badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              flexWrap: 'wrap',
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 18,
                  backgroundColor: phaseColor,
                  color: '#111216',
                  fontSize: 38,
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {isPhase2 ? (
                  <CheckIcon size={34} color="#121316" strokeWidth={3.5} />
                ) : (
                  <CrossIcon size={32} color="#121316" strokeWidth={3.5} />
                )}
              </div>
              <div
                style={{
                  backgroundColor: phaseSoft,
                  border: `2px solid ${phaseColor}`,
                  color: phaseColor,
                  fontSize: 28,
                  fontWeight: 900,
                  padding: '8px 24px',
                  borderRadius: 999,
                  letterSpacing: '0.05em',
                }}
              >
                {isPhase2
                  ? (opener?.okLabel ?? 'OK！結論から')
                  : (opener?.ngLabel ?? 'NG パターン')}
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                backgroundColor: 'rgba(18, 20, 26, 0.92)',
                border: `2px solid ${activeSpeakerColor}`,
                borderRadius: 999,
                padding: '8px 20px',
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  backgroundColor: activeSpeakerColor,
                }}
              />
              <span style={{fontSize: 22, fontWeight: 900, color: activeSpeakerColor}}>
                {activeSpeaker.name}
              </span>
            </div>
          </div>

          {/* Main Hook Copy with balanced line wrapping */}
          <div
            style={{
              fontSize: isPhase2 ? 54 : 50,
              lineHeight: 1.32,
              fontWeight: 900,
              color: S.text,
              letterSpacing: '-0.01em',
              textWrap: 'balance',
            }}
          >
            {isPhase2 ? (
              <BlurSplitText
                text={opener?.okConclusion ?? props.meta.toolName}
                startFrame={phase2Start + 2}
                staggerFrames={1.0}
                blurPx={10}
                yOffset={12}
              />
            ) : (
              (opener?.ngQuestion ?? props.scenes.hook.headline)
            )}
          </div>

          {/* Supporting Context Chips */}
          {!isPhase2 ? (
            painChips.length > 0 ? (
              <div style={{display: 'flex', flexDirection: 'column', gap: 12, marginTop: 4}}>
                {painChips.map((pain, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      backgroundColor: 'rgba(248, 113, 113, 0.10)',
                      border: `1.5px solid ${S.ngBorder}`,
                      borderRadius: 14,
                      padding: '12px 18px',
                    }}
                  >
                    <span style={{fontSize: 24, fontWeight: 900, color: S.ng, flexShrink: 0}}>
                      !
                    </span>
                    <span
                      style={{
                        fontSize: 25,
                        fontWeight: 700,
                        color: S.textSub,
                        lineHeight: 1.35,
                      }}
                    >
                      {pain}
                    </span>
                  </div>
                ))}
              </div>
            ) : null
          ) : (
            <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
              <div
                style={{
                  position: 'relative',
                  backgroundColor: S.accentSoft,
                  border: `2px solid ${S.accentBorder}`,
                  borderRadius: 18,
                  padding: '16px 24px',
                  fontSize: 32,
                  fontWeight: 900,
                  color: S.accent,
                  lineHeight: 1.35,
                  textWrap: 'balance',
                }}
              >
                <BorderBeam
                  borderRadius={18}
                  borderWidth={2.0}
                  durationFrames={88}
                  delayFrames={phase2Start}
                  beamLength={20}
                  color={S.accent}
                  dual={false}
                  opacity={0.9}
                />
                {opener?.okSubtext ?? props.scenes.hook.subheadline}
              </div>
              {highlightChips.length > 0 && (
                <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
                  {highlightChips.map((hl, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        backgroundColor: 'rgba(52, 211, 153, 0.09)',
                        border: `1.5px solid ${S.okBorder}`,
                        borderRadius: 14,
                        padding: '10px 18px',
                      }}
                    >
                      <CheckIcon size={22} color={S.ok} strokeWidth={3.2} />
                      <span style={{fontSize: 24, fontWeight: 700, color: S.text, lineHeight: 1.3}}>
                        {hl}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ZONE 3: Bottom Character Stage (anchored right above bottom Shorts UI safe zone) */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          {/* Ambient glow behind characters */}
          <div
            style={{
              position: 'absolute',
              bottom: 18,
              left: '10%',
              right: '10%',
              height: 120,
              borderRadius: '50%',
              background: isPhase2
                ? 'radial-gradient(ellipse at center, rgba(245,158,11,0.22) 0%, rgba(18,19,22,0) 72%)'
                : 'radial-gradient(ellipse at center, rgba(248,113,113,0.20) 0%, rgba(18,19,22,0) 72%)',
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-around',
              alignItems: 'flex-end',
              width: '100%',
              height: 380,
              padding: '0 8px',
              opacity: interpolate(frame, [durationInFrames + 2, durationInFrames + 6], [1, 0], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              }),
            }}
          >
            <div
              style={{
                position: 'relative',
                zIndex: isPhase2 ? 2 : 1,
                width: 760,
                height: 380,
                flexShrink: 0,
                marginLeft: -174,
                marginRight: -150,
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                opacity: interpolate(frame, [phase2Start, phase2Start + 8], [0.55, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                }),
                filter: isPhase2
                  ? 'drop-shadow(0 16px 34px rgba(245,158,11,0.35))'
                  : 'drop-shadow(0 12px 24px rgba(0,0,0,0.6))',
                transform: `scale(${interpolate(
                  frame,
                  [phase2Start, phase2Start + 8],
                  [0.94, 1.03],
                  {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                  },
                ).toFixed(3)}) translateY(${interpolate(
                  frame,
                  [phase2Start, phase2Start + 8],
                  [8, 0],
                  {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                  },
                ).toFixed(2)}px)`,
                transformOrigin: 'bottom center',
              }}
            >
              <Live2DAvatar
                speakerRole="lead"
                emotion={isPhase2 ? 'sparkle' : 'normal'}
                mangaEmote={isPhase2 ? 'lightbulb' : 'none'}
                emotePersist
                gesture={isPhase2 ? 'auto' : 'none'}
                expressiveBoost={1.3}
                isSpeaking={isPhase2}
                elapsedInLine={isPhase2 ? Math.max(0, frame - phase2Start) : -1}
                audioFrames={Math.max(1, durationInFrames - phase2Start)}
                audioSrc={assetSrc(opener?.audioFile)}
                audioFrame={Math.max(0, frame - 2)}
                width={760}
                height={380}
                bustFraction={0.39}
                fallbackSrc={leadSrc ?? ''}
              />
            </div>
            <div
              style={{
                position: 'relative',
                zIndex: !isPhase2 ? 2 : 1,
                width: 760,
                height: 380,
                flexShrink: 0,
                marginLeft: -150,
                marginRight: -174,
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                opacity: interpolate(frame, [phase2Start, phase2Start + 8], [1, 0.72], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                }),
                filter: !isPhase2
                  ? 'drop-shadow(0 16px 34px rgba(56,189,248,0.35))'
                  : 'drop-shadow(0 12px 24px rgba(0,0,0,0.6))',
                transform: `scale(${interpolate(
                  frame,
                  [phase2Start, phase2Start + 8],
                  [1.03, 0.94],
                  {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                  },
                ).toFixed(3)}) translateY(${interpolate(
                  frame,
                  [phase2Start, phase2Start + 8],
                  [0, 6],
                  {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                  },
                ).toFixed(2)}px)`,
                transformOrigin: 'bottom center',
              }}
            >
              <Live2DAvatar
                speakerRole="junior"
                emotion={!isPhase2 ? 'sad' : 'sparkle'}
                mangaEmote={!isPhase2 ? 'gloom' : 'none'}
                emotePersist
                gesture={!isPhase2 ? 'head_tilt' : 'nod'}
                expressiveBoost={1.3}
                isSpeaking={!isPhase2}
                elapsedInLine={isPhase2 ? Math.max(0, frame - phase2Start) : frame}
                audioFrames={isPhase2 ? Math.max(1, durationInFrames - phase2Start) : phase2Start}
                audioSrc={assetSrc(opener?.audioFile)}
                audioFrame={Math.max(0, frame - 2)}
                width={760}
                height={380}
                bustFraction={0.39}
                fallbackSrc={juniorSrc ?? ''}
              />
            </div>
          </div>
          {/* Grounding stage bar with active speaker highlight */}
          <div
            style={{
              width: '100%',
              backgroundColor: 'rgba(20, 22, 28, 0.94)',
              borderRight: `1.5px solid ${S.borderBright}`,
              borderBottom: `1.5px solid ${S.borderBright}`,
              borderLeft: `1.5px solid ${S.borderBright}`,
              borderTop: `3px solid ${phaseColor}`,
              borderRadius: 16,
              padding: '10px 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '4px 14px',
                borderRadius: 10,
                backgroundColor: isPhase2 ? S.accentSoft : 'transparent',
                border: isPhase2 ? `1.5px solid ${S.accentBorder}` : '1.5px solid transparent',
                opacity: isPhase2 ? 1 : 0.5,
              }}
            >
              <span
                style={{width: 10, height: 10, borderRadius: '50%', backgroundColor: S.accent}}
              />
              <span style={{fontSize: 22, fontWeight: 900, color: isPhase2 ? S.accent : S.text}}>
                {props.characters.lead.name}
              </span>
              <span style={{fontSize: 18, fontWeight: 600, color: S.textMuted}}>
                {props.characters.lead.roleLabel}
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '4px 14px',
                borderRadius: 10,
                backgroundColor: !isPhase2 ? 'rgba(56, 189, 248, 0.14)' : 'transparent',
                border: !isPhase2
                  ? '1.5px solid rgba(56, 189, 248, 0.55)'
                  : '1.5px solid transparent',
                opacity: !isPhase2 ? 1 : 0.55,
              }}
            >
              <span style={{fontSize: 18, fontWeight: 600, color: S.textMuted}}>
                {props.characters.junior.roleLabel}
              </span>
              <span style={{fontSize: 22, fontWeight: 900, color: !isPhase2 ? S.cyan : S.text}}>
                {props.characters.junior.name}
              </span>
              <span style={{width: 10, height: 10, borderRadius: '50%', backgroundColor: S.cyan}} />
            </div>
          </div>
        </div>
      </div>

      {/* Phase 2 impact flash */}
      {flashOpacity > 0 && (
        <AbsoluteFill
          style={{backgroundColor: '#FFFFFF', opacity: flashOpacity, pointerEvents: 'none'}}
        />
      )}
    </AbsoluteFill>
  );
};

const shortsHeadingSize = (text = '', base = 44): number => {
  const len = [...text].length;
  if (len >= 22) return Math.max(30, base - 10);
  if (len >= 17) return Math.max(34, base - 6);
  if (len >= 14) return Math.max(38, base - 3);
  return base;
};

// Vertical Hook Slide
const ShortsHookSlide: React.FC<{
  props: ToolVideoProps;
  localFrame?: number;
  narrationFrames?: number;
}> = ({props, localFrame = 0, narrationFrames = 1}) => {
  const {meta, scenes} = props;
  const highlights = (scenes.hook.highlights ?? []).slice(0, 3);
  const hookProgress = Math.min(0.999, Math.max(0, localFrame / Math.max(1, narrationFrames)));
  const activeHighlightIdx = Math.min(
    Math.max(0, highlights.length - 1),
    Math.floor(hookProgress * Math.max(1, highlights.length)),
  );
  return (
    <div
      style={{
        position: 'absolute',
        top: 210,
        left: 44,
        right: 92,
        display: 'flex',
        flexDirection: 'column',
        gap: 24,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
        <MaskRevealText startFrame={8} durationFrames={12}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 900,
              color: S.text,
              lineHeight: 1.15,
              letterSpacing: '-0.02em',
            }}
          >
            {meta.toolName}
          </div>
        </MaskRevealText>
        <BurstAccent startFrame={16} durationFrames={14} size={64} />
      </div>
      <MaskRevealText startFrame={12} durationFrames={12}>
        <div
          style={{
            fontSize: 36,
            fontWeight: 800,
            color: S.accent,
            lineHeight: 1.35,
          }}
        >
          <BlurSplitText
            text={scenes.hook.headline}
            startFrame={4}
            staggerFrames={0.8}
            blurPx={8}
            yOffset={10}
          />
        </div>
      </MaskRevealText>
      <div
        style={{
          fontSize: 26,
          fontWeight: 600,
          color: S.textSub,
          lineHeight: 1.45,
        }}
      >
        {scenes.hook.subheadline}
      </div>
      <div style={{display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8}}>
        {highlights.map((h, i) => {
          const isSpot = i === activeHighlightIdx;
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                backgroundColor: isSpot ? S.surfaceHigh : S.surface,
                borderTop: `1.5px solid ${isSpot ? S.accent : S.border}`,
                borderRight: `1.5px solid ${isSpot ? S.accent : S.border}`,
                borderBottom: `1.5px solid ${isSpot ? S.accent : S.border}`,
                borderLeft: `7px solid ${S.accent}`,
                borderRadius: 16,
                padding: '18px 22px',
                opacity: isSpot ? 1 : 0.62,
                transform: isSpot ? 'scale(1.015)' : 'none',
              }}
            >
              <span style={{fontSize: 28, fontWeight: 900, color: S.accent}}>0{i + 1}</span>
              <span style={{fontSize: 28, fontWeight: 700, color: S.text, lineHeight: 1.35}}>
                {h}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// Vertical Problem -> Solution Slide
const ShortsProblemSlide: React.FC<{
  props: ToolVideoProps;
  activeLine: DialogueLine | null;
  activeIndex: number;
  localFrame?: number;
  lineStartFrame?: number;
  lineDurationFrames?: number;
}> = ({
  props,
  activeLine,
  activeIndex,
  localFrame = 0,
  lineStartFrame = 0,
  lineDurationFrames = 90,
}) => {
  const {problem} = props.scenes;
  const focus = activeLine?.focus;
  const focusPain = focus ? focus === 'pain' || focus === 'left' : activeIndex === 0;
  const focusSolution = focus ? focus === 'solution' || focus === 'right' : activeIndex >= 1;
  const both = focus === 'both' || (!focusPain && !focusSolution);
  const elapsed = Math.max(0, localFrame - lineStartFrame);
  const progress = Math.min(0.999, elapsed / Math.max(1, lineDurationFrames));
  const painList = (problem.painPoints ?? []).slice(0, 3);
  const solList = (problem.solutionSteps ?? []).slice(0, 4);
  const activePainIdx = Math.min(
    Math.max(0, painList.length - 1),
    Math.floor(progress * Math.max(1, painList.length)),
  );
  const activeSolIdx = Math.min(
    Math.max(0, solList.length - 1),
    Math.floor(progress * Math.max(1, solList.length)),
  );

  return (
    <div
      style={{
        position: 'absolute',
        top: 192,
        left: 44,
        right: 92,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      <div
        style={{
          fontSize: shortsHeadingSize(problem.title, 42),
          fontWeight: 900,
          color: S.text,
          lineHeight: 1.2,
          textWrap: 'balance',
        }}
      >
        {problem.title}
      </div>

      {problem.splitComparison ? (
        <AnimatedSplitComparison
          spec={problem.splitComparison}
          activeFocus={activeLine?.focus}
          startFrame={4}
          compact
        />
      ) : (
        <>
          {/* Top card: Pain Points */}
          <div
            style={{
              backgroundColor: S.surface,
              border: `2px solid ${focusPain || both ? S.ng : S.border}`,
              borderRadius: 18,
              padding: '15px 20px',
              opacity: focusPain || both ? 1 : 0.35,
              filter: focusPain || both ? 'none' : 'blur(1.5px)',
            }}
          >
            <div
              style={{
                display: 'inline-block',
                backgroundColor: S.ngSoft,
                border: `1px solid ${S.ngBorder}`,
                color: S.ng,
                fontSize: 19,
                fontWeight: 800,
                padding: '3px 12px',
                borderRadius: 8,
                marginBottom: 10,
              }}
            >
              {problem.ngLabel ?? 'NG · 従来の課題'}
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
              {painList.map((p, i) => {
                const isSpot = focusPain && !both && i === activePainIdx;
                return (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      gap: 10,
                      fontSize: 23,
                      fontWeight: 700,
                      color: S.text,
                      lineHeight: 1.3,
                      backgroundColor: isSpot ? 'rgba(251, 113, 133, 0.14)' : 'transparent',
                      borderLeft: `4px solid ${isSpot ? S.ng : 'transparent'}`,
                      borderRadius: 6,
                      padding: '4px 8px',
                      opacity: focusPain && !both && !isSpot ? 0.58 : 1,
                    }}
                  >
                    <CrossIcon size={18} color={S.ng} strokeWidth={3.2} style={{marginTop: 4}} />
                    <span>{p}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom card: Solution Steps */}
          <div
            style={{
              backgroundColor: S.surface,
              border: `2px solid ${focusSolution || both ? S.ok : S.border}`,
              borderRadius: 18,
              padding: '15px 20px',
              opacity: focusSolution || both ? 1 : 0.35,
              filter: focusSolution || both ? 'none' : 'blur(1.5px)',
            }}
          >
            <div
              style={{
                display: 'inline-block',
                backgroundColor: S.okSoft,
                border: `1px solid ${S.okBorder}`,
                color: S.ok,
                fontSize: 19,
                fontWeight: 800,
                padding: '3px 12px',
                borderRadius: 8,
                marginBottom: 10,
              }}
            >
              OK · {props.meta.toolName} のアプローチ
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 7}}>
              {solList.map((step, i) => {
                const isSpot = focusSolution && !both && i === activeSolIdx;
                return (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      gap: 10,
                      fontSize: 22,
                      fontWeight: 700,
                      color: S.text,
                      lineHeight: 1.3,
                      backgroundColor: isSpot ? 'rgba(52, 211, 153, 0.14)' : 'transparent',
                      borderLeft: `4px solid ${isSpot ? S.ok : 'transparent'}`,
                      borderRadius: 6,
                      padding: '4px 8px',
                      opacity: focusSolution && !both && !isSpot ? 0.58 : 1,
                    }}
                  >
                    <span style={{color: isSpot ? S.ok : S.accent, fontWeight: 900}}>{i + 1}.</span>
                    <span>{step}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

// Vertical Features Slide
const ShortsFeaturesSlide: React.FC<{
  props: ToolVideoProps;
  activeLine: DialogueLine | null;
  activeIndex: number;
  lineStartFrame: number;
}> = ({props, activeLine, activeIndex, lineStartFrame}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const lineDurFrames = Math.max(1, Math.round((activeLine?.durationSec ?? 5) * fps));
  const lineProgress = Math.max(0, Math.min(1, (frame - lineStartFrame) / lineDurFrames));
  const {features} = props.scenes;
  const focus = activeLine?.focus;
  // Map the Shorts-filtered activeIndex back to the unfiltered dialogue index so
  // stepsByLine / stageByLine / spotlights stay synchronized when shortsExclude skips beats.
  const keptSourceIndices = (features.dialogue ?? [])
    .map((line, idx) => (line.shortsExclude ? -1 : idx))
    .filter((idx) => idx >= 0);
  const sourceLineIndex = keptSourceIndices[activeIndex] ?? activeIndex;
  const isActive = (idx: number): boolean => {
    if (focus === 'both') return true;
    if (focus === 'feature-0') return idx === 0;
    if (focus === 'feature-1') return idx === 1;
    if (focus === 'feature-2') return idx === 2;
    if (focus === 'features-0-1') return idx === 0 || idx === 1;
    if (activeIndex === 0) return idx === 0;
    if (activeIndex === 1) return idx === 1;
    return idx === 2 || activeIndex >= 2;
  };

  return (
    <div
      style={{
        position: 'absolute',
        top: 205,
        left: 44,
        right: 92,
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
      }}
    >
      <div
        style={{
          fontSize: shortsHeadingSize(features.title, 44),
          fontWeight: 900,
          color: S.text,
          lineHeight: 1.2,
          textWrap: 'balance',
        }}
      >
        {features.title}
      </div>

      {features.comparisonStage3D && focus === 'compare3d' ? (
        <ComparisonStage3D
          spec={features.comparisonStage3D}
          activeLineIndex={sourceLineIndex}
          startFrame={0}
          compact
        />
      ) : features.architectureStack3D && focus === 'arch3d' ? (
        <ArchitectureStack3D
          spec={features.architectureStack3D}
          activeLineIndex={activeIndex}
          startFrame={0}
          compact
        />
      ) : features.securityRadar3D && focus === 'radar3d' ? (
        <SecurityRadar3D
          spec={features.securityRadar3D}
          activeLineIndex={sourceLineIndex}
          startFrame={0}
          compact
        />
      ) : features.deformableCloth3D && focus === 'cloth3d' ? (
        <DeformableCloth3DStage
          spec={features.deformableCloth3D}
          activeLineIndex={sourceLineIndex}
          startFrame={0}
          compact
        />
      ) : features.audioWave3D && focus === 'audio3d' ? (
        <AudioWave3DStage
          spec={features.audioWave3D}
          activeLineIndex={sourceLineIndex}
          lineProgress={lineProgress}
          startFrame={4}
          compact
        />
      ) : features.meshPipeline3D && focus === 'mesh3d' ? (
        <MeshPipeline3DViewport
          spec={features.meshPipeline3D}
          activeLineIndex={sourceLineIndex}
          startFrame={4}
          compact
        />
      ) : features.remoteDesktopDemo && focus === 'remotedesktop' ? (
        <AnimatedRemoteDesktopDemo spec={features.remoteDesktopDemo} startFrame={4} compact />
      ) : features.diffReview && focus === 'diffreview' ? (
        <AnimatedDiffReview spec={features.diffReview} startFrame={4} compact />
      ) : features.frameSeekDiagram && focus === 'frameseek' ? (
        <AnimatedFrameSeekDiagram spec={features.frameSeekDiagram} startFrame={4} compact />
      ) : features.codePreview && focus === 'code' ? (
        <CodePreviewCard spec={features.codePreview} compact startFrame={lineStartFrame} />
      ) : features.videoShowcase && focus === 'videoshowcase' ? (
        <VideoShowcaseCard
          spec={features.videoShowcase}
          activeLineIndex={sourceLineIndex}
          startFrame={4}
          compact
        />
      ) : features.uiSpotlight && focus === 'uispotlight' ? (
        <UiSpotlightFrame
          spec={features.uiSpotlight}
          activeLineIndex={sourceLineIndex}
          height={500}
          startFrame={4}
        />
      ) : features.layeredArchitecture ? (
        <AnimatedArchitectureDiagram
          spec={features.layeredArchitecture}
          activeLineIndex={sourceLineIndex}
          startFrame={4}
          compact
        />
      ) : features.uiSpotlight ? (
        <UiSpotlightFrame
          spec={features.uiSpotlight}
          activeLineIndex={sourceLineIndex}
          height={500}
          startFrame={4}
        />
      ) : null}

      {!(features.comparisonStage3D && focus === 'compare3d') &&
        !(features.architectureStack3D && focus === 'arch3d') &&
        !(features.securityRadar3D && focus === 'radar3d') &&
        !(features.deformableCloth3D && focus === 'cloth3d') &&
        !(features.audioWave3D && focus === 'audio3d') &&
        !(features.meshPipeline3D && focus === 'mesh3d') &&
        !(features.remoteDesktopDemo && focus === 'remotedesktop') &&
        !(features.diffReview && focus === 'diffreview') &&
        !(features.frameSeekDiagram && focus === 'frameseek') &&
        !(features.codePreview && focus === 'code') &&
        !(features.videoShowcase && focus === 'videoshowcase') &&
        !(features.uiSpotlight && focus === 'uispotlight') &&
        !features.layeredArchitecture &&
        !features.uiSpotlight &&
        (() => {
          const palette = resolveThemeAccent(props.meta.themePreset);
          return (features.items ?? []).slice(0, 3).map((item, i) => {
            const lit = isActive(i);
            return (
              <div
                key={i}
                style={{
                  position: 'relative',
                  overflow: 'hidden',
                  backgroundColor: lit ? palette.surfaceElevated : palette.surfaceCard,
                  border: `2px solid ${lit ? palette.accent : S.border}`,
                  borderRadius: 18,
                  padding: '20px 24px',
                  opacity: lit ? 1 : 0.42,
                  boxShadow: lit
                    ? `0 0 0 2px #0A0B10, 0 0 0 5px ${palette.accent}, inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 14px 32px rgba(0, 0, 0, 0.48)`
                    : 'none',
                }}
              >
                <ShineSweep active={lit} triggerFrame={lineStartFrame} />
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginBottom: 8,
                  }}
                >
                  <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
                    <span
                      style={{
                        backgroundColor: lit ? palette.accent : S.border,
                        color: lit ? '#080C16' : S.textSub,
                        fontSize: 20,
                        fontWeight: 900,
                        padding: '2px 12px',
                        borderRadius: 8,
                      }}
                    >
                      0{i + 1}
                    </span>
                    <span style={{fontSize: 33, fontWeight: 800, color: S.text}}>{item.title}</span>
                  </div>
                  <span
                    aria-hidden="true"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 999,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: lit ? palette.accent : 'transparent',
                      border: `2px solid ${lit ? palette.accent : S.border}`,
                      boxShadow: lit ? `0 0 0 4px ${palette.focusRing}` : 'none',
                      flexShrink: 0,
                    }}
                  >
                    {lit ? (
                      <svg width={16} height={16} viewBox="0 0 14 14" fill="none">
                        <path
                          d="M2.8 7.2L5.8 10.2L11.4 4.2"
                          stroke="#080C16"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : null}
                  </span>
                </div>
                <div style={{fontSize: 27, fontWeight: 600, color: S.textSub, lineHeight: 1.36}}>
                  {item.summary}
                </div>
              </div>
            );
          });
        })()}
    </div>
  );
};

// Vertical Quickstart Slide
const ShortsQuickstartSlide: React.FC<{props: ToolVideoProps; activeLine: DialogueLine | null}> = ({
  props,
  activeLine,
}) => {
  const {quickstart} = props.scenes;
  const focus = activeLine?.focus;
  const focusCmd = focus === 'commands' || focus === 'right';
  const focusPre = focus === 'prerequisites' || focus === 'left';

  return (
    <div
      style={{
        position: 'absolute',
        top: 205,
        left: 44,
        right: 92,
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
      }}
    >
      <div
        style={{
          fontSize: shortsHeadingSize(quickstart.title, 44),
          fontWeight: 900,
          color: S.text,
          lineHeight: 1.2,
          textWrap: 'balance',
        }}
      >
        {quickstart.title}
      </div>

      <div
        style={{
          backgroundColor: S.surface,
          border: `2px solid ${focusPre || !focusCmd ? S.accent : S.border}`,
          borderRadius: 18,
          padding: '18px 24px',
          opacity: focusCmd ? 0.45 : 1,
        }}
      >
        <div style={{fontSize: 20, fontWeight: 800, color: S.accent, marginBottom: 10}}>
          前提条件
        </div>
        {(quickstart.prerequisites ?? []).slice(0, 3).map((p, i) => (
          <div key={i} style={{fontSize: 27, fontWeight: 700, color: S.text, marginBottom: 6}}>
            • {p}
          </div>
        ))}
      </div>

      <div
        style={{
          backgroundColor: '#0D0F14',
          border: `2px solid ${focusCmd || !focusPre ? S.ok : S.border}`,
          borderRadius: 18,
          padding: '20px 24px',
          fontFamily: MONO,
          opacity: focusPre ? 0.45 : 1,
        }}
      >
        {quickstart.steps && quickstart.steps.length > 0 ? (
          <>
            <div style={{fontSize: 19, fontWeight: 800, color: S.ok, marginBottom: 12}}>
              SETUP STEPS
            </div>
            {quickstart.steps.slice(0, 4).map((st, i) => (
              <div key={i} style={{marginBottom: 12, fontFamily: 'sans-serif'}}>
                <div style={{fontSize: 26, fontWeight: 800, color: '#F8FAFC', lineHeight: 1.28}}>
                  <span style={{color: S.accent, marginRight: 8}}>0{i + 1}.</span>
                  {st.title}
                </div>
                {st.detail ? (
                  <div style={{fontSize: 21, color: '#CBD5E1', marginTop: 2, paddingLeft: 36}}>
                    {st.detail}
                  </div>
                ) : null}
              </div>
            ))}
          </>
        ) : (
          <>
            <div style={{fontSize: 19, fontWeight: 800, color: S.ok, marginBottom: 12}}>
              TERMINAL
            </div>
            {(quickstart.commands ?? []).slice(0, 4).map((cmd, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  fontSize: 23,
                  lineHeight: 1.4,
                  color: '#E2E8F0',
                  marginBottom: 12,
                }}
              >
                <span style={{color: S.accent, flexShrink: 0, fontWeight: 700}}>$</span>
                <div style={{flex: 1, minWidth: 0}}>
                  <TypewriterCommand
                    command={cmd}
                    startFrame={6 + i * 16}
                    charsPerFrame={1.6}
                    fontSize={23}
                  />
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
};

// Vertical Evaluation (Pros / Cons) Slide
const ShortsEvaluationSlide: React.FC<{
  props: ToolVideoProps;
  activeLine: DialogueLine | null;
  activeIndex: number;
  lineStartFrame: number;
  localFrame?: number;
  lineDurationFrames?: number;
}> = ({
  props,
  activeLine,
  activeIndex,
  lineStartFrame,
  localFrame = 0,
  lineDurationFrames = 90,
}) => {
  const {evaluation} = props.scenes;
  const elapsed = Math.max(0, localFrame - lineStartFrame);
  const progress = Math.min(0.999, elapsed / Math.max(1, lineDurationFrames));
  const prosList = (evaluation.pros ?? []).slice(0, 3);
  const consList = (evaluation.cons ?? []).slice(0, 3);
  const activeProIdx = Math.min(
    Math.max(0, prosList.length - 1),
    Math.floor(progress * Math.max(1, prosList.length)),
  );
  const activeConIdx = Math.min(
    Math.max(0, consList.length - 1),
    Math.floor(progress * Math.max(1, consList.length)),
  );
  const focus = activeLine?.focus;
  let focusPros = false;
  let focusCons = false;

  if (focus === 'pros' || focus === 'left') {
    focusPros = true;
  } else if (focus === 'cons' || focus === 'right') {
    focusCons = true;
  } else if (focus === 'both') {
    focusPros = true;
    focusCons = true;
  } else {
    const text = activeLine?.text ?? '';
    const isCaution =
      activeLine?.emotion === 'caution' ||
      activeLine?.cutIn?.tone === 'warning' ||
      /注意点|デメリット|弱み|制約|限界|できない/.test(text);
    const isPros = /強み|メリット|魅力|爆速|完全無料|向いている/.test(text);
    if (isCaution && !isPros) focusCons = true;
    else if (isPros && !isCaution) focusPros = true;
    else if (activeIndex === 0) focusPros = true;
    else if (activeIndex === 1) focusCons = true;
    else {
      focusPros = true;
      focusCons = true;
    }
  }

  return (
    <div
      style={{
        position: 'absolute',
        top: 192,
        left: 44,
        right: 92,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      <div
        style={{
          fontSize: shortsHeadingSize(evaluation.title, 42),
          fontWeight: 900,
          color: S.text,
          lineHeight: 1.2,
          textWrap: 'balance',
        }}
      >
        {evaluation.title}
      </div>

      {/* Top card: PROS */}
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: S.surface,
          border: `2px solid ${focusPros ? S.ok : S.border}`,
          borderRadius: 18,
          padding: '15px 20px',
          opacity: focusPros ? 1 : 0.35,
          filter: focusPros ? 'none' : 'blur(1.5px)',
        }}
      >
        <ShineSweep active={focusPros} triggerFrame={lineStartFrame} />
        <div
          style={{
            display: 'inline-block',
            backgroundColor: S.okSoft,
            border: `1px solid ${S.okBorder}`,
            color: S.ok,
            fontSize: 19,
            fontWeight: 800,
            padding: '3px 12px',
            borderRadius: 8,
            marginBottom: 8,
          }}
        >
          PROS · 強み・向いている用途
        </div>
        <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
          {prosList.map((p, i) => {
            const isSpot = focusPros && !focusCons && i === activeProIdx;
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  gap: 10,
                  fontSize: 24,
                  fontWeight: 700,
                  color: S.text,
                  lineHeight: 1.32,
                  backgroundColor: isSpot ? 'rgba(52, 211, 153, 0.14)' : 'transparent',
                  borderLeft: `4px solid ${isSpot ? S.ok : 'transparent'}`,
                  borderRadius: 6,
                  padding: '4px 8px',
                  opacity: focusPros && !focusCons && !isSpot ? 0.58 : 1,
                }}
              >
                <span style={{color: S.ok}}>●</span>
                <span>{p}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom card: CAVEATS */}
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: S.surface,
          border: `2px solid ${focusCons ? S.ng : S.border}`,
          borderRadius: 18,
          padding: '15px 20px',
          opacity: focusCons ? 1 : 0.35,
          filter: focusCons ? 'none' : 'blur(1.5px)',
        }}
      >
        <ShineSweep active={focusCons} triggerFrame={lineStartFrame} />
        <div
          style={{
            display: 'inline-block',
            backgroundColor: S.ngSoft,
            border: `1px solid ${S.ngBorder}`,
            color: S.ng,
            fontSize: 19,
            fontWeight: 800,
            padding: '3px 12px',
            borderRadius: 8,
            marginBottom: 8,
          }}
        >
          CAVEATS · 導入時の注意点
        </div>
        <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
          {consList.map((c, i) => {
            const isSpot = focusCons && !focusPros && i === activeConIdx;
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  gap: 10,
                  fontSize: 24,
                  fontWeight: 700,
                  color: S.text,
                  lineHeight: 1.32,
                  backgroundColor: isSpot ? 'rgba(251, 113, 133, 0.14)' : 'transparent',
                  borderLeft: `4px solid ${isSpot ? S.ng : 'transparent'}`,
                  borderRadius: 6,
                  padding: '4px 8px',
                  opacity: focusCons && !focusPros && !isSpot ? 0.58 : 1,
                }}
              >
                <span style={{color: S.ng}}>●</span>
                <span>{c}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// Vertical Closing Slide (CTA to Full Video & Report)
const ShortsClosingSlide: React.FC<{props: ToolVideoProps}> = ({props}) => {
  const {closing, meta} = {closing: props.scenes.closing, meta: props.meta};
  return (
    <>
      <SparkleOverlay />
      <div
        style={{
          position: 'absolute',
          top: 230,
          left: 44,
          right: 92,
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
        }}
      >
        <div
          style={{
            fontSize: shortsHeadingSize(`${meta.toolName} まとめ`, 48),
            fontWeight: 900,
            color: S.text,
            lineHeight: 1.2,
            textWrap: 'balance',
          }}
        >
          {meta.toolName} まとめ
        </div>
        <div
          style={{
            backgroundColor: S.surface,
            border: `2px solid ${S.borderBright}`,
            borderRadius: 22,
            padding: '28px 28px',
            fontSize: 30,
            fontWeight: 700,
            color: S.text,
            lineHeight: 1.5,
          }}
        >
          {closing.summary}
        </div>
        <div
          style={{
            backgroundColor: S.accentSoft,
            border: `2px solid ${S.accent}`,
            borderRadius: 20,
            padding: '22px 26px',
            fontSize: 28,
            fontWeight: 900,
            color: S.accent,
            lineHeight: 1.4,
          }}
        >
          <span style={{display: 'inline-flex', alignItems: 'center', gap: 10}}>
            <PlayIcon size={20} color={S.accent} />
            <span>{closing.cta}</span>
          </span>
        </div>
      </div>
    </>
  );
};

// Generic chapter wrapper for Shorts
const ShortsChapterView: React.FC<{
  props: ToolVideoProps;
  chapterId: 'hook' | 'problem' | 'features' | 'quickstart' | 'evaluation' | 'closing';
  stepNum: string;
  stepLabel: string;
  dialogue: DialogueLine[];
  narrationOffset: number;
  narrationFrames: number;
  omniVideo?: string;
}> = ({
  props,
  chapterId,
  stepNum,
  stepLabel,
  dialogue,
  narrationOffset,
  narrationFrames,
  omniVideo,
}) => {
  const localFrame = useCurrentFrame();
  const timings = computeLineTimings(
    dialogue,
    narrationOffset,
    narrationFrames,
    DEFAULT_SHORTS_LINE_PAUSE_SEC,
  );
  const {index: activeIndex, item: activeItem} = activeLineAt(timings, localFrame);
  const activeLine = activeItem?.line ?? null;
  const lineStart = activeItem?.startFrame ?? 0;
  const shouldShake =
    activeLine?.emotion === 'surprised' ||
    activeLine?.se === 'alert' ||
    activeLine?.se === 'impact';

  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <GlitchEffect
        active={chapterId === 'problem'}
        triggerFrame={0}
        durationFrames={6}
        intensity={0.75}
      >
        <MicroShakeContainer
          active={shouldShake}
          localFrame={localFrame}
          lineStartFrame={lineStart}
        >
          <ShortsBackdrop omniVideo={omniVideo} themePreset={props.meta.themePreset} />
          <ShortsHeader meta={props.meta} stepNum={stepNum} stepLabel={stepLabel} />

          {chapterId === 'hook' && (
            <ShortsHookSlide
              props={props}
              localFrame={localFrame}
              narrationFrames={narrationFrames}
            />
          )}
          {chapterId === 'problem' && (
            <ShortsProblemSlide
              props={props}
              activeLine={activeLine}
              activeIndex={activeIndex}
              localFrame={localFrame}
              lineStartFrame={lineStart}
              lineDurationFrames={timings[activeIndex]?.durationFrames ?? 90}
            />
          )}
          {chapterId === 'features' && (
            <ShortsFeaturesSlide
              props={props}
              activeLine={activeLine}
              activeIndex={activeIndex}
              lineStartFrame={lineStart}
            />
          )}
          {chapterId === 'quickstart' && (
            <ShortsQuickstartSlide props={props} activeLine={activeLine} />
          )}
          {chapterId === 'evaluation' && (
            <ShortsEvaluationSlide
              props={props}
              activeLine={activeLine}
              activeIndex={activeIndex}
              lineStartFrame={lineStart}
              localFrame={localFrame}
              lineDurationFrames={timings[activeIndex]?.durationFrames ?? 90}
            />
          )}
          {chapterId === 'closing' && <ShortsClosingSlide props={props} />}

          <ShortsCutIn
            line={activeLine}
            localFrame={localFrame}
            lineStartFrame={lineStart}
            lineDurationFrames={timings[activeIndex]?.durationFrames ?? 90}
          />

          <ShortsDialogueDock
            characters={props.characters}
            activeLine={activeLine}
            localFrame={localFrame}
            lineStartFrame={lineStart}
            audioFrames={timings[activeIndex]?.audioFrames ?? 0}
            prevSpeaker={activeIndex > 0 ? timings[activeIndex - 1]?.line?.speaker : undefined}
            themePreset={props.meta.themePreset}
          />
        </MicroShakeContainer>
      </GlitchEffect>

      {chapterId === 'hook' &&
        (props.scenes.hook.kpis ?? []).slice(0, 4).map((_, i) => (
          <Sequence
            key={`shorts-kpi-tick-${i}`}
            from={10 + i * 6}
            durationInFrames={getSeDurationFrames('tick')}
          >
            <Audio src={getSeSource('tick', props.audio?.se)} volume={0.14} />
          </Sequence>
        ))}

      {/* Per-line speech audio + frame-synced SEs (Shorts renders ShortsCutIn, not StampOverlay) */}
      {timings.map((t, i) => {
        const src = assetSrc(t.line.audioFile);
        const cutInWin = computeShortsCutInWindow(t.line, t.durationFrames, FPS);
        const shortsLine = t.line.cutIn ? t.line : {...t.line, stamp: undefined};
        const seSpec = inferLineSe(shortsLine, i, true, chapterId);
        const seDelay = cutInWin ? cutInWin.delayFrames : 0;
        return (
          <React.Fragment key={i}>
            {src && (
              <Sequence from={t.startFrame} durationInFrames={t.audioFrames + 4}>
                <Audio src={src} volume={1.0} />
              </Sequence>
            )}
            {seSpec && (
              <Sequence
                from={t.startFrame + seDelay}
                durationInFrames={getSeDurationFrames(seSpec.kind)}
              >
                <Audio src={getSeSource(seSpec.kind, props.audio?.se)} volume={seSpec.volume} />
              </Sequence>
            )}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};

const SHORTS_WIPE_FRAMES = 12; // 0.40s brisk diagonal sweep for tight Shorts pacing

// Top-left to bottom-right 3-layer diagonal shape transition (Amber -> Emerald -> Slate)
const ShortsWipeIn: React.FC<{enabled: boolean; children: React.ReactNode}> = ({
  enabled,
  children,
}) => (
  <DiagonalShapeTransition enabled={enabled} durationFrames={SHORTS_WIPE_FRAMES}>
    {children}
  </DiagonalShapeTransition>
);

export const ToolShortsVideo: React.FC<ToolVideoProps> = (props) => {
  const frame = useCurrentFrame();
  const dialoguesById = {
    hook: filterShortsDialogue(props.scenes?.hook?.dialogue),
    problem: filterShortsDialogue(props.scenes?.problem?.dialogue),
    features: filterShortsDialogue(props.scenes?.features?.dialogue),
    quickstart: filterShortsDialogue(props.scenes?.quickstart?.dialogue),
    evaluation: filterShortsDialogue(props.scenes?.evaluation?.dialogue),
    closing: filterShortsDialogue(props.scenes?.closing?.dialogue),
  };
  const openerSec = props.scenes?.opener
    ? (props.scenes.opener.durationSec ?? DEFAULT_OPENER_SEC)
    : null;
  const chapters = computeShortsChapterTimings(dialoguesById, {
    openerSec,
    chapterLabels: props.meta?.chapterLabels,
  });
  const totalFrames = totalVideoFrames(chapters);
  const progressPct = Math.min(100, Math.max(0, (frame / Math.max(1, totalFrames - 1)) * 100));

  const whooshSrc = resolveSe(props.audio?.se, 'whoosh', 'media/se/whoosh.mp3');
  const impactSrc = resolveSe(props.audio?.se, 'impact', 'media/se/impact.mp3');
  const alertSrc = resolveSe(props.audio?.se, 'alert', 'media/se/alert.mp3');
  const sparkleSrc = resolveSe(props.audio?.se, 'sparkle', 'media/se/sparkle.mp3');

  const bgmSectionGains: BgmSectionGain[] = [];
  for (const ch of chapters) {
    if (ch.id === 'opener') {
      const switchAt =
        ch.from + Math.round(ch.durationInFrames * (props.scenes.opener?.audioSwitchRatio ?? 0.46));
      bgmSectionGains.push({start: switchAt, end: ch.from + ch.durationInFrames, gain: 1.12});
    } else if (ch.id === 'problem') {
      bgmSectionGains.push({start: ch.from, end: ch.from + ch.durationInFrames, gain: 0.88});
    } else if (ch.id === 'evaluation') {
      bgmSectionGains.push({start: ch.from, end: ch.from + ch.durationInFrames, gain: 0.84});
    } else if (ch.id === 'closing') {
      bgmSectionGains.push({start: ch.from, end: ch.from + ch.durationInFrames, gain: 1.1});
    }
  }

  let stepCounter = 0;

  return (
    <AbsoluteFill style={{backgroundColor: S.bg, fontFamily: FONT}}>
      {props.audio?.bgm && (
        <Bgm src={props.audio.bgm} volume={0.11} sectionGains={bgmSectionGains} />
      )}

      {chapters.map((ch) => {
        if (ch.id === 'opener') {
          const openerVoiceSrc = assetSrc(props.scenes.opener?.audioFile);
          const p2 = Math.round(
            ch.durationInFrames * (props.scenes.opener?.audioSwitchRatio ?? 0.46),
          );
          return (
            <Sequence
              key={ch.id}
              from={ch.from}
              durationInFrames={ch.durationInFrames + SHORTS_WIPE_FRAMES}
            >
              <GlitchEffect triggerFrame={Math.max(0, p2 - 4)} durationFrames={7} intensity={1.05}>
                <ShortsOpenerSlide props={props} durationInFrames={ch.durationInFrames} />
              </GlitchEffect>
              {alertSrc && (
                <Sequence from={0} durationInFrames={24}>
                  <Audio src={alertSrc} volume={0.28} />
                </Sequence>
              )}
              {openerVoiceSrc && (
                <Sequence from={2} durationInFrames={Math.max(1, ch.durationInFrames - 2)}>
                  <Audio src={openerVoiceSrc} volume={1.0} />
                </Sequence>
              )}
              {impactSrc && (
                <Sequence from={p2} durationInFrames={30}>
                  <Audio src={impactSrc} volume={0.38} />
                </Sequence>
              )}
              {sparkleSrc && (
                <Sequence from={Math.min(ch.durationInFrames - 10, p2 + 8)} durationInFrames={30}>
                  <Audio src={sparkleSrc} volume={0.24} />
                </Sequence>
              )}
            </Sequence>
          );
        }
        if (
          ch.id !== 'hook' &&
          ch.id !== 'problem' &&
          ch.id !== 'features' &&
          ch.id !== 'quickstart' &&
          ch.id !== 'evaluation' &&
          ch.id !== 'closing'
        ) {
          return null;
        }
        stepCounter += 1;
        const stepNum = `0${stepCounter}`;
        const dialogue = dialoguesById[ch.id] ?? [];
        const omniVideo =
          ch.id === 'hook'
            ? props.scenes.hook.omniVideo
            : ch.id === 'closing'
              ? props.scenes.closing.omniVideo
              : undefined;

        const isFirstAfterOpener = stepCounter === 1 && chapters[0]?.id === 'opener';
        return (
          <Sequence
            key={ch.id}
            from={ch.from}
            durationInFrames={ch.durationInFrames}
            style={{isolation: 'isolate', zIndex: stepCounter + 2}}
          >
            <ShortsWipeIn enabled={isFirstAfterOpener}>
              <ChapterSlideIn enabled={!isFirstAfterOpener && stepCounter > 1}>
                <ShortsChapterView
                  props={props}
                  chapterId={ch.id}
                  stepNum={stepNum}
                  stepLabel={ch.label}
                  dialogue={dialogue}
                  narrationOffset={ch.narrationOffset + (isFirstAfterOpener ? 2 : 0)}
                  narrationFrames={ch.narrationFrames}
                  omniVideo={omniVideo}
                />
              </ChapterSlideIn>
            </ShortsWipeIn>
            <ChapterTransition3D
              width={1080}
              height={1920}
              accentHex={S.accent}
              secondaryHex={S.cyan}
              durationFrames={18}
            />
            {whooshSrc && (
              <Sequence from={0} durationInFrames={FPS}>
                <Audio src={whooshSrc} volume={isFirstAfterOpener ? 0.3 : 0.22} />
              </Sequence>
            )}
          </Sequence>
        );
      })}

      {/* Continuous top progress bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 8,
          backgroundColor: 'rgba(255,255,255,0.08)',
          zIndex: 50,
        }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: '100%',
            backgroundColor: S.accent,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
