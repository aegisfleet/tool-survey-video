import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {SE_CHIME, SE_IMPACT, SE_WHOOSH, resolveSeSrc} from '../se';
import {THEME} from '../theme';
import {ToolVideoProps, resolveCharacterAvatar} from '../types';
import {OmniClipLayer} from './OmniClipLayer';

export const OPENER_SILENCE_START = 27; // 0.90s
export const OPENER_SILENCE_END = 35; // 1.17s (~0.3s silence)
export const OPENER_DROP_FRAME = 36; // 1.20s ("ドン！")

const BranchingNodeBg: React.FC<{frame: number}> = ({frame}) => {
  const pulse = interpolate(Math.sin(frame * 0.14), [-1, 1], [0.55, 1]);
  const drift = frame * 1.4;
  return (
    <svg
      width="1920"
      height="1080"
      viewBox="0 0 1920 1080"
      style={{position: 'absolute', inset: 0, opacity: 0.42}}
    >
      <defs>
        <linearGradient id="opLine" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.9" />
          <stop offset="50%" stopColor="#6366F1" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <g stroke="url(#opLine)" strokeWidth="2.5" fill="none">
        <path d={`M ${-80 + drift} 220 Q 420 120 880 340 T 1980 260`} />
        <path d={`M ${-120 + drift * 0.8} 620 Q 520 480 1040 660 T 1980 540`} />
        <path d={`M ${-60 + drift * 1.1} 880 Q 620 720 1240 840 T 1980 780`} />
        <line x1="280" y1="210" x2="540" y2="555" strokeOpacity="0.45" />
        <line x1="880" y1="340" x2="1040" y2="660" strokeOpacity="0.45" />
        <line x1="1240" y1="290" x2="1520" y2="610" strokeOpacity="0.45" />
      </g>
      {[
        [280, 210, 9],
        [540, 555, 11],
        [880, 340, 12],
        [1040, 660, 10],
        [1240, 290, 8],
        [1520, 610, 12],
      ].map(([cx, cy, r], idx) => (
        <g key={idx}>
          <circle cx={cx} cy={cy} r={r * 2.2} fill="#22D3EE" opacity={0.14 * pulse} />
          <circle cx={cx} cy={cy} r={r} fill={idx % 2 === 0 ? '#22D3EE' : '#34D399'} opacity={0.9} />
        </g>
      ))}
    </svg>
  );
};

export const OpenerHookSlide: React.FC<{props: ToolVideoProps}> = ({props}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const opener = props.scenes.opener;
  if (!opener) return null;

  const isPhaseDrop = frame >= OPENER_DROP_FRAME;
  const isInterrupt = frame >= OPENER_SILENCE_START && frame < OPENER_DROP_FRAME;

  // Phase 1 (0..35): 問いかけズーム (1.0x -> 1.18x visual scale, readout ×1.00 -> ×1.45)
  const ngScale = interpolate(frame, [0, OPENER_SILENCE_START], [1.0, 1.15], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const zoomReadout = interpolate(frame, [0, OPENER_SILENCE_START], [1.0, 1.45], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Phase 2 (27..35): 画面割り込み slides sharply from right in <0.25s
  const interruptSpring = spring({
    frame: Math.max(0, frame - OPENER_SILENCE_START),
    fps,
    config: {damping: 14, stiffness: 280},
    durationInFrames: 8,
  });
  const interruptX = interpolate(interruptSpring, [0, 1], [1280, 0]);

  // Phase 3 (36+): 一瞬ズームイン impact bounce (1.24x -> 1.0x) + flash
  const dropLocal = Math.max(0, frame - OPENER_DROP_FRAME);
  const dropSpring = spring({
    frame: dropLocal,
    fps,
    config: {damping: 13, stiffness: 220},
    durationInFrames: 16,
  });
  const okScale = interpolate(dropSpring, [0, 1], [1.22, 1.0]);
  const flashOpacity = interpolate(dropLocal, [0, 7], [0.55, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{backgroundColor: '#070B16', overflow: 'hidden'}}>
      {/* Sound effects: crisp swish on interrupt, punchy low-end IMPACT + CHIME on 1.2s drop */}
      <Sequence from={OPENER_SILENCE_START} durationInFrames={9}>
        <Audio src={resolveSeSrc(props.audio.se?.whoosh, SE_WHOOSH)} volume={0.34} />
      </Sequence>
      <Sequence from={OPENER_DROP_FRAME} durationInFrames={22}>
        <Audio src={resolveSeSrc(props.audio.se?.impact, SE_IMPACT)} volume={0.68} />
      </Sequence>
      <Sequence from={OPENER_DROP_FRAME + 2} durationInFrames={22}>
        <Audio src={resolveSeSrc(props.audio.se?.chime, SE_CHIME)} volume={0.32} />
      </Sequence>

      {!isPhaseDrop ? (
        /* ===== PHASE 1 & 2: NG赤バツ × 問いかけズーム + 0.3秒無音・画面割り込み ===== */
        <AbsoluteFill>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'radial-gradient(circle at 28% 42%, rgba(244,63,94,0.34) 0%, rgba(15,23,42,0.96) 58%, #070B16 100%)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                'linear-gradient(rgba(244,63,94,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(244,63,94,0.08) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
            }}
          />

          {/* Zooming NG Stage */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transform: `scale(${ngScale})`,
              transformOrigin: '42% 48%',
              opacity: isInterrupt ? 0.45 : 1,
              display: 'grid',
              gridTemplateColumns: '1.22fr 0.78fr',
              alignItems: 'center',
              padding: '80px 100px',
              gap: 36,
            }}
          >
            <div style={{display: 'flex', flexDirection: 'column', gap: 28}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 20}}>
                <div
                  style={{
                    width: 108,
                    height: 108,
                    borderRadius: 999,
                    background: 'linear-gradient(135deg, #EF4444, #E11D48)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 64,
                    fontWeight: 900,
                    color: '#FFFFFF',
                    boxShadow: '0 0 42px rgba(244, 63, 94, 0.75)',
                  }}
                >
                  ✕
                </div>
                <span
                  style={{
                    background: 'rgba(244, 63, 94, 0.22)',
                    border: '3px solid #FB7185',
                    color: '#FFE4E6',
                    fontSize: 40,
                    fontWeight: 900,
                    padding: '10px 30px',
                    borderRadius: 999,
                    letterSpacing: '0.06em',
                  }}
                >
                  {opener.ngLabel ?? 'NG パターン'}
                </span>
              </div>

              <div
                style={{
                  fontSize: 80,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  lineHeight: 1.2,
                  textShadow: '0 8px 34px rgba(0,0,0,0.65)',
                }}
              >
                {opener.ngQuestion}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                height: '100%',
              }}
            >
              <Img
                src={staticFile(resolveCharacterAvatar(props.characters.junior, 'thinking'))}
                style={{
                  height: 760,
                  objectFit: 'contain',
                  filter: 'drop-shadow(0 18px 40px rgba(0,0,0,0.65))',
                }}
              />
            </div>
          </div>

          {/* Viewfinder HUD (● REC & ×1.45 zoom readout) */}
          <div
            style={{
              position: 'absolute',
              inset: 42,
              pointerEvents: 'none',
            }}
          >
            {/* Corner brackets */}
            <div style={{position: 'absolute', top: 0, left: 0, width: 54, height: 54, borderTop: '5px solid rgba(248,250,252,0.75)', borderLeft: '5px solid rgba(248,250,252,0.75)'}} />
            <div style={{position: 'absolute', top: 0, right: 0, width: 54, height: 54, borderTop: '5px solid rgba(248,250,252,0.75)', borderRight: '5px solid rgba(248,250,252,0.75)'}} />
            <div style={{position: 'absolute', bottom: 0, left: 0, width: 54, height: 54, borderBottom: '5px solid rgba(248,250,252,0.75)', borderLeft: '5px solid rgba(248,250,252,0.75)'}} />
            <div style={{position: 'absolute', bottom: 0, right: 0, width: 54, height: 54, borderBottom: '5px solid rgba(248,250,252,0.75)', borderRight: '5px solid rgba(248,250,252,0.75)'}} />

            <div
              style={{
                position: 'absolute',
                top: 18,
                left: 28,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                fontSize: 28,
                fontWeight: 900,
                color: '#FDA4AF',
                letterSpacing: '0.1em',
              }}
            >
              <span style={{width: 18, height: 18, borderRadius: 99, background: '#EF4444', boxShadow: '0 0 12px #EF4444'}} />
              REC
            </div>

            <div
              style={{
                position: 'absolute',
                bottom: 18,
                right: 28,
                background: 'rgba(15,23,42,0.85)',
                border: '2px solid rgba(248,250,252,0.35)',
                color: '#F8FAFC',
                fontFamily: THEME.monoFamily,
                fontSize: 30,
                fontWeight: 800,
                padding: '6px 20px',
                borderRadius: 10,
              }}
            >
              ×{zoomReadout.toFixed(2)}
            </div>
          </div>

          {/* Phase 2 Overlay: 画面割り込み ("ちょっと待って！") during 0.3s silence */}
          {isInterrupt ? (
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: 0,
                right: 0,
                transform: `translate(${interruptX}px, -50%) rotate(-2.2deg)`,
                display: 'flex',
                justifyContent: 'center',
                pointerEvents: 'none',
              }}
            >
              <div
                style={{
                  background: 'linear-gradient(135deg, #F97316 0%, #EF4444 100%)',
                  border: '6px solid #FFFFFF',
                  borderRadius: 28,
                  padding: '38px 92px',
                  boxShadow: '0 28px 80px rgba(0,0,0,0.78)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <span
                  style={{
                    background: 'rgba(0,0,0,0.28)',
                    color: '#FEF3C7',
                    fontSize: 28,
                    fontWeight: 900,
                    padding: '4px 22px',
                    borderRadius: 999,
                    letterSpacing: '0.1em',
                  }}
                >
                  {opener.interruptBadge ?? '割り込み'}
                </span>
                <div
                  style={{
                    fontSize: 96,
                    fontWeight: 900,
                    color: '#FFFFFF',
                    letterSpacing: '0.03em',
                    textShadow: '0 6px 20px rgba(0,0,0,0.35)',
                  }}
                >
                  {opener.interruptText}
                </div>
              </div>
            </div>
          ) : null}
        </AbsoluteFill>
      ) : (
        /* ===== PHASE 3 (1.2s–2.8s): ドン！ × OK緑 × 結論先出し ===== */
        <AbsoluteFill>
          <OmniClipLayer videoSrc={opener.omniVideo} accent={THEME.emerald} dimOpacity={0.48} />
          <BranchingNodeBg frame={dropLocal} />

          <div
            style={{
              position: 'absolute',
              inset: 0,
              transform: `scale(${okScale})`,
              transformOrigin: '50% 50%',
              display: 'grid',
              gridTemplateColumns: '1.24fr 0.76fr',
              alignItems: 'center',
              padding: '70px 96px',
              gap: 32,
            }}
          >
            <div style={{display: 'flex', flexDirection: 'column', gap: 24}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap'}}>
                <div
                  style={{
                    width: 100,
                    height: 100,
                    borderRadius: 999,
                    background: 'linear-gradient(135deg, #10B981, #059669)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 60,
                    fontWeight: 900,
                    color: '#FFFFFF',
                    boxShadow: '0 0 42px rgba(16, 185, 129, 0.8)',
                  }}
                >
                  ✓
                </div>
                <span
                  style={{
                    background: 'rgba(16, 185, 129, 0.25)',
                    border: '3px solid #34D399',
                    color: '#A7F3D0',
                    fontSize: 38,
                    fontWeight: 900,
                    padding: '10px 28px',
                    borderRadius: 999,
                  }}
                >
                  {opener.okLabel ?? 'OK！結論から'}
                </span>
                <span
                  style={{
                    background: `linear-gradient(135deg, ${THEME.indigo}, ${THEME.cyan})`,
                    color: '#FFFFFF',
                    fontSize: 34,
                    fontWeight: 900,
                    padding: '10px 26px',
                    borderRadius: 999,
                  }}
                >
                  {props.meta.toolName}（{props.meta.toolReading}）
                </span>
              </div>

              <div
                style={{
                  fontSize: 82,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  lineHeight: 1.18,
                  textShadow: '0 8px 32px rgba(0,0,0,0.65)',
                }}
              >
                {opener.okConclusion}
              </div>

              {opener.okSubtext ? (
                <div
                  style={{
                    alignSelf: 'flex-start',
                    background: 'rgba(15, 23, 42, 0.86)',
                    border: `3px solid ${THEME.cyan}`,
                    borderRadius: 20,
                    padding: '18px 34px',
                    fontSize: 42,
                    fontWeight: 900,
                    color: '#67E8F9',
                    boxShadow: '0 14px 40px rgba(0,0,0,0.45)',
                  }}
                >
                  {opener.okSubtext}
                </div>
              ) : null}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                height: '100%',
              }}
            >
              <Img
                src={staticFile(resolveCharacterAvatar(props.characters.lead, 'explain'))}
                style={{
                  height: 790,
                  objectFit: 'contain',
                  filter: 'drop-shadow(0 0 34px rgba(34, 211, 238, 0.65))',
                }}
              />
            </div>
          </div>

          {/* Crisp impact flash on frame 36 */}
          {flashOpacity > 0 ? (
            <AbsoluteFill
              style={{
                background: 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(34,211,238,0.4) 100%)',
                opacity: flashOpacity,
                pointerEvents: 'none',
              }}
            />
          ) : null}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
