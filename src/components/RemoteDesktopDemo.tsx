import type React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {THEME} from '../theme';
import type {RemoteDesktopDemoSpec} from '../types';

export const AnimatedRemoteDesktopDemo: React.FC<{
  spec: RemoteDesktopDemoSpec;
  startFrame?: number;
  compact?: boolean;
}> = ({spec, startFrame = 0, compact = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const local = Math.max(0, frame - startFrame);

  const entrance = spring({
    fps,
    frame: local,
    config: {damping: 18, stiffness: 130, mass: 0.9},
  });

  // Smooth continuous packet loops along P2P lanes
  const videoPhase = (local % 54) / 54;
  const inputPhase = (local % 42) / 42;
  const pulse = 0.5 + 0.5 * Math.sin(local * 0.14);

  // Simulated cursor / touch ripple on the mirrored browser screen
  const cursorT = (local % 90) / 90;
  const cursorX = 0.25 + 0.48 * Math.sin(cursorT * Math.PI * 2) * 0.5 + 0.24;
  const cursorY = 0.36 + 0.26 * Math.cos(cursorT * Math.PI * 2) * 0.5 + 0.14;
  const clickWave = (local % 45) / 45;

  const vw = compact ? 920 : 1720;
  const vh = compact ? 760 : 490;

  if (compact) {
    // 9:16 Vertical stacked flow: Host PC -> Encrypted P2P Tunnel -> Mobile/Tablet Browser
    const vP1 = 228 + videoPhase * 224;
    const vP2 = 228 + ((videoPhase + 0.5) % 1) * 224;
    const iP1 = 452 - inputPhase * 224;

    return (
      <div
        style={{
          width: '100%',
          opacity: interpolate(entrance, [0, 1], [0, 1]),
          transform: `translateY(${interpolate(entrance, [0, 1], [14, 0]).toFixed(1)}px)`,
          background: THEME.bgCard,
          border: `1.5px solid ${THEME.borderStrong}`,
          borderRadius: 20,
          padding: '16px 18px',
          boxShadow: '0 18px 44px rgba(0,0,0,0.45)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 10,
          }}
        >
          <span style={{fontSize: 22, fontWeight: 800, color: THEME.accentText}}>
            {spec.title ?? 'P2P リモート画面配信デモ'}
          </span>
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: 16,
              fontWeight: 800,
              color: '#0D1117',
              background: THEME.emerald,
              padding: '3px 12px',
              borderRadius: 999,
            }}
          >
            {spec.fpsBadge ?? '120fps · HEVC'}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${vw} ${vh}`}
          width="100%"
          style={{display: 'block', overflow: 'visible'}}
        >
          <defs>
            <linearGradient id="tr-tunnel-v" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={THEME.accent} stopOpacity="0.9" />
              <stop offset="100%" stopColor={THEME.emerald} stopOpacity="0.9" />
            </linearGradient>
          </defs>

          {/* Top: Host PC */}
          <rect
            x="30"
            y="16"
            width="860"
            height="212"
            rx="20"
            fill="#111522"
            stroke={THEME.accent}
            strokeWidth="2.5"
          />
          <text x="60" y="58" fill={THEME.accentText} fontSize="24" fontWeight="800">
            {spec.hostLabel}
          </text>
          <rect
            x="650"
            y="30"
            width="212"
            height="36"
            rx="18"
            fill="rgba(245,158,11,0.18)"
            stroke={THEME.accent}
            strokeWidth="1.5"
          />
          <text
            x="756"
            y="54"
            textAnchor="middle"
            fill={THEME.accentText}
            fontSize="18"
            fontWeight="800"
            fontFamily={THEME.monoFamily}
          >
            {spec.hostSizeBadge}
          </text>

          {/* Mini IDE screen inside Host */}
          <rect
            x="60"
            y="80"
            width="470"
            height="122"
            rx="12"
            fill="#0B0E16"
            stroke={THEME.border}
            strokeWidth="1.5"
          />
          <circle cx="82" cy="98" r="5" fill="#F43F5E" />
          <circle cx="98" cy="98" r="5" fill="#F59E0B" />
          <circle cx="114" cy="98" r="5" fill="#10B981" />
          <rect x="78" y="118" width="210" height="10" rx="5" fill="#38BDF8" opacity="0.85" />
          <rect x="78" y="138" width="320" height="10" rx="5" fill={THEME.accent} opacity="0.8" />
          <rect x="78" y="158" width="260" height="10" rx="5" fill={THEME.emerald} opacity="0.8" />
          <rect x="78" y="178" width="180" height="10" rx="5" fill="#94A3B8" opacity="0.6" />

          {/* Host engine badges */}
          <rect
            x="556"
            y="84"
            width="306"
            height="52"
            rx="12"
            fill="#1A1F2E"
            stroke={THEME.borderStrong}
            strokeWidth="1.5"
          />
          <text x="576" y="116" fill={THEME.textPrimary} fontSize="20" fontWeight="700">
            {spec.engineBadge}
          </text>
          <rect
            x="556"
            y="148"
            width="306"
            height="52"
            rx="12"
            fill="#1A1F2E"
            stroke={THEME.emerald}
            strokeWidth="1.5"
          />
          <text
            x="576"
            y="180"
            fill={THEME.emerald}
            fontSize="19"
            fontWeight="700"
            fontFamily={THEME.monoFamily}
          >
            {spec.hostUrl}
          </text>

          {/* Middle: WireGuard P2P Tunnel */}
          <rect
            x="100"
            y="286"
            width="720"
            height="108"
            rx="18"
            fill="rgba(16,185,129,0.09)"
            stroke={THEME.emerald}
            strokeWidth="2"
            strokeDasharray="10 6"
          />
          <text
            x="460"
            y="330"
            textAnchor="middle"
            fill={THEME.emerald}
            fontSize="24"
            fontWeight="800"
          >
            {spec.tunnelLabel}
          </text>
          <text
            x="460"
            y="366"
            textAnchor="middle"
            fill={THEME.textSecondary}
            fontSize="20"
            fontWeight="600"
          >
            {spec.tunnelSublabel}
          </text>

          {/* Dual vertical streams */}
          <line
            x1="280"
            y1="228"
            x2="280"
            y2="452"
            stroke="url(#tr-tunnel-v)"
            strokeWidth="4"
            strokeDasharray="8 6"
          />
          <line
            x1="640"
            y1="228"
            x2="640"
            y2="452"
            stroke="#38BDF8"
            strokeWidth="4"
            strokeDasharray="8 6"
          />
          <circle cx="280" cy={vP1} r="10" fill={THEME.accent} />
          <circle cx="280" cy={vP2} r="8" fill={THEME.emerald} opacity="0.85" />
          <circle cx="640" cy={iP1} r="9" fill="#38BDF8" />

          <rect
            x="130"
            y="240"
            width="230"
            height="32"
            rx="10"
            fill="#161B29"
            stroke={THEME.accent}
            strokeWidth="1.2"
          />
          <text
            x="245"
            y="262"
            textAnchor="middle"
            fill={THEME.accentText}
            fontSize="17"
            fontWeight="800"
          >
            ↓ {spec.videoStreamLabel}
          </text>
          <rect
            x="545"
            y="408"
            width="230"
            height="32"
            rx="10"
            fill="#161B29"
            stroke="#38BDF8"
            strokeWidth="1.2"
          />
          <text x="660" y="430" textAnchor="middle" fill="#7DD3FC" fontSize="17" fontWeight="800">
            ↑ {spec.inputStreamLabel}
          </text>

          {/* Bottom: Client Browser (iPad / Phone) */}
          <rect
            x="30"
            y="452"
            width="860"
            height="288"
            rx="22"
            fill="#111522"
            stroke={THEME.emerald}
            strokeWidth="2.5"
          />
          <text x="60" y="494" fill={THEME.emerald} fontSize="24" fontWeight="800">
            {spec.clientLabel}
          </text>
          <rect
            x="612"
            y="466"
            width="250"
            height="36"
            rx="18"
            fill="rgba(56,189,248,0.16)"
            stroke="#38BDF8"
            strokeWidth="1.5"
          />
          <text x="737" y="490" textAnchor="middle" fill="#7DD3FC" fontSize="18" fontWeight="800">
            {spec.clientBadge}
          </text>

          {/* Mirrored browser viewport with animated touch ripple */}
          <rect
            x="60"
            y="518"
            width="800"
            height="196"
            rx="14"
            fill="#0B0E16"
            stroke={THEME.borderStrong}
            strokeWidth="1.5"
          />
          <rect x="60" y="518" width="800" height="34" rx="14" fill="#181E2E" />
          <text
            x="90"
            y="540"
            fill={THEME.textSecondary}
            fontSize="16"
            fontFamily={THEME.monoFamily}
          >
            TLS · {spec.hostUrl} · No App Needed
          </text>
          <rect x="92" y="574" width="280" height="12" rx="6" fill="#38BDF8" opacity="0.85" />
          <rect x="92" y="600" width="440" height="12" rx="6" fill={THEME.accent} opacity="0.8" />
          <rect x="92" y="626" width="360" height="12" rx="6" fill={THEME.emerald} opacity="0.8" />
          <rect x="92" y="652" width="240" height="12" rx="6" fill="#94A3B8" opacity="0.6" />

          {/* Animated remote touch / cursor ripple */}
          <circle
            cx={92 + cursorX * 660}
            cy={565 + cursorY * 120}
            r={10 + clickWave * 24}
            fill="none"
            stroke={THEME.emerald}
            strokeWidth="2.5"
            opacity={(1 - clickWave) * 0.85}
          />
          <circle
            cx={92 + cursorX * 660}
            cy={565 + cursorY * 120}
            r="8"
            fill={THEME.accent}
            stroke="#FFFFFF"
            strokeWidth="2"
          />
        </svg>
      </div>
    );
  }

  // 16:9 Widescreen 3-column animated P2P demo
  const p1X = 560 + videoPhase * 580;
  const p2X = 560 + ((videoPhase + 0.5) % 1) * 580;
  const in1X = 1140 - inputPhase * 580;
  const in2X = 1140 - ((inputPhase + 0.5) % 1) * 580;

  return (
    <div
      style={{
        width: '100%',
        opacity: interpolate(entrance, [0, 1], [0, 1]),
        transform: `translateY(${interpolate(entrance, [0, 1], [16, 0]).toFixed(1)}px)`,
        background: THEME.bgCard,
        border: `1.5px solid ${THEME.borderStrong}`,
        borderRadius: 22,
        padding: '18px 24px 14px',
        boxShadow: '0 22px 54px rgba(0,0,0,0.48)',
      }}
    >
      {/* Header Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 8,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: THEME.emerald,
              boxShadow: `0 0 ${Math.round(8 + pulse * 10)}px ${THEME.emerald}`,
            }}
          />
          <span style={{fontSize: 22, fontWeight: 800, color: THEME.accentText}}>
            {spec.title ?? 'TailRemote P2P 低遅延画面配信デモ'}
          </span>
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: 16,
              fontWeight: 800,
              color: '#0B0E16',
              background: THEME.emerald,
              padding: '4px 14px',
              borderRadius: 999,
            }}
          >
            {spec.fpsBadge ?? '最大120fps · HW HEVC'}
          </span>
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: 16,
              fontWeight: 800,
              color: THEME.accentText,
              background: 'rgba(245,158,11,0.16)',
              border: `1px solid ${THEME.accent}`,
              padding: '4px 14px',
              borderRadius: 999,
            }}
          >
            {spec.hostSizeBadge}
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${vw} ${vh}`} width="100%" style={{display: 'block'}}>
        <defs>
          <linearGradient id="tr-stream-fwd" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={THEME.accent} />
            <stop offset="100%" stopColor={THEME.emerald} />
          </linearGradient>
          <linearGradient id="tr-stream-rev" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#818CF8" />
          </linearGradient>
        </defs>

        {/* LEFT: Native Host PC */}
        <rect
          x="16"
          y="20"
          width="544"
          height="450"
          rx="22"
          fill="#101420"
          stroke={THEME.accent}
          strokeWidth="2.5"
        />
        <text x="44" y="64" fill={THEME.accentText} fontSize="25" fontWeight="800">
          {spec.hostLabel}
        </text>
        <text x="44" y="94" fill={THEME.textSecondary} fontSize="18" fontWeight="600">
          {spec.engineBadge}
        </text>

        {/* Host Desktop Monitor Preview */}
        <rect
          x="44"
          y="114"
          width="488"
          height="220"
          rx="14"
          fill="#090C14"
          stroke={THEME.borderStrong}
          strokeWidth="1.5"
        />
        <rect x="44" y="114" width="488" height="32" rx="14" fill="#171C2B" />
        <circle cx="68" cy="130" r="5" fill="#F43F5E" />
        <circle cx="86" cy="130" r="5" fill="#F59E0B" />
        <circle cx="104" cy="130" r="5" fill="#10B981" />
        <text
          x="128"
          y="135"
          fill={THEME.textSecondary}
          fontSize="14"
          fontFamily={THEME.monoFamily}
        >
          IDE / Terminal — ScreenCaptureKit · DXGI
        </text>
        {/* Code lines inside Host IDE */}
        <rect x="68" y="166" width="180" height="11" rx="5" fill="#38BDF8" opacity="0.9" />
        <rect x="68" y="190" width="320" height="11" rx="5" fill={THEME.accent} opacity="0.85" />
        <rect x="68" y="214" width="260" height="11" rx="5" fill={THEME.emerald} opacity="0.85" />
        <rect x="68" y="238" width="380" height="11" rx="5" fill="#94A3B8" opacity="0.65" />
        <rect x="68" y="262" width="220" height="11" rx="5" fill="#A78BFA" opacity="0.8" />
        <rect
          x="68"
          y="294"
          width="440"
          height="26"
          rx="8"
          fill="rgba(16,185,129,0.14)"
          stroke={THEME.emerald}
          strokeWidth="1"
        />
        <text
          x="84"
          y="312"
          fill={THEME.emerald}
          fontSize="14"
          fontWeight="700"
          fontFamily={THEME.monoFamily}
        >
          $ tailremote start → HW HEVC 120fps READY
        </text>

        {/* Stylized QR Code & URL Strip */}
        <rect x="44" y="352" width="96" height="96" rx="12" fill="#FFFFFF" />
        {/* Crisp stylized QR finder squares */}
        <rect x="54" y="362" width="24" height="24" rx="3" fill="#0F172A" />
        <rect x="60" y="368" width="12" height="12" rx="1" fill="#FFFFFF" />
        <rect x="63" y="371" width="6" height="6" fill="#0F172A" />
        <rect x="106" y="362" width="24" height="24" rx="3" fill="#0F172A" />
        <rect x="112" y="368" width="12" height="12" rx="1" fill="#FFFFFF" />
        <rect x="115" y="371" width="6" height="6" fill="#0F172A" />
        <rect x="54" y="414" width="24" height="24" rx="3" fill="#0F172A" />
        <rect x="60" y="420" width="12" height="12" rx="1" fill="#FFFFFF" />
        <rect x="63" y="423" width="6" height="6" fill="#0F172A" />
        <rect x="86" y="366" width="12" height="12" fill="#0F172A" />
        <rect x="86" y="388" width="12" height="20" fill="#0F172A" />
        <rect x="106" y="396" width="22" height="12" fill="#0F172A" />
        <rect x="86" y="418" width="16" height="16" fill="#0F172A" />
        <rect x="110" y="418" width="18" height="18" fill="#0F172A" />

        <rect
          x="156"
          y="352"
          width="376"
          height="96"
          rx="14"
          fill="#171C2B"
          stroke={THEME.borderStrong}
          strokeWidth="1.5"
        />
        <text x="176" y="386" fill={THEME.textSecondary} fontSize="16" fontWeight="700">
          QRコード / Tailscale HTTPS URL
        </text>
        <text
          x="176"
          y="424"
          fill={THEME.emerald}
          fontSize="20"
          fontWeight="800"
          fontFamily={THEME.monoFamily}
        >
          {spec.hostUrl}
        </text>

        {/* CENTER: Encrypted P2P WireGuard Tunnel */}
        <rect
          x="594"
          y="74"
          width="532"
          height="344"
          rx="24"
          fill="rgba(16,185,129,0.06)"
          stroke={THEME.emerald}
          strokeWidth="2"
          strokeDasharray="10 7"
        />
        <rect
          x="668"
          y="48"
          width="384"
          height="48"
          rx="24"
          fill="#101A22"
          stroke={THEME.emerald}
          strokeWidth="2"
        />
        <text
          x="860"
          y="79"
          textAnchor="middle"
          fill={THEME.emerald}
          fontSize="21"
          fontWeight="800"
        >
          {spec.tunnelLabel}
        </text>
        <text
          x="860"
          y="132"
          textAnchor="middle"
          fill={THEME.textSecondary}
          fontSize="18"
          fontWeight="700"
        >
          {spec.tunnelSublabel}
        </text>

        {/* Forward lane: Host -> Client (HEVC 120fps SRTP) */}
        <line
          x1="560"
          y1="204"
          x2="1156"
          y2="204"
          stroke="url(#tr-stream-fwd)"
          strokeWidth="5"
          strokeDasharray="12 8"
        />
        <polygon points="1158,204 1138,193 1138,215" fill={THEME.emerald} />
        <rect
          x="688"
          y="156"
          width="344"
          height="36"
          rx="18"
          fill="#181D2B"
          stroke={THEME.accent}
          strokeWidth="1.5"
        />
        <text
          x="860"
          y="180"
          textAnchor="middle"
          fill={THEME.accentText}
          fontSize="18"
          fontWeight="800"
        >
          {spec.videoStreamLabel} →
        </text>
        <circle cx={p1X} cy="204" r="11" fill={THEME.accent} />
        <circle cx={p2X} cy="204" r="9" fill={THEME.emerald} opacity="0.9" />

        {/* Reverse lane: Client -> Host (10B Binary Input) */}
        <line
          x1="564"
          y1="316"
          x2="1160"
          y2="316"
          stroke="url(#tr-stream-rev)"
          strokeWidth="5"
          strokeDasharray="12 8"
        />
        <polygon points="560,316 580,305 580,327" fill="#818CF8" />
        <rect
          x="688"
          y="332"
          width="344"
          height="36"
          rx="18"
          fill="#181D2B"
          stroke="#38BDF8"
          strokeWidth="1.5"
        />
        <text x="860" y="356" textAnchor="middle" fill="#7DD3FC" fontSize="18" fontWeight="800">
          ← {spec.inputStreamLabel}
        </text>
        <circle cx={in1X} cy="316" r="10" fill="#38BDF8" />
        <circle cx={in2X} cy="316" r="8" fill="#818CF8" opacity="0.9" />

        {/* Center P2P Zero-Relay Pill */}
        <rect
          x="694"
          y="236"
          width="332"
          height="48"
          rx="14"
          fill="#131926"
          stroke={THEME.borderStrong}
          strokeWidth="1.5"
        />
        <text
          x="860"
          y="267"
          textAnchor="middle"
          fill={THEME.textPrimary}
          fontSize="19"
          fontWeight="800"
        >
          第三者リレーなし・完全P2P直結
        </text>

        {/* RIGHT: Client Browser (iPad / Smartphone / PC) */}
        <rect
          x="1160"
          y="20"
          width="544"
          height="450"
          rx="22"
          fill="#101420"
          stroke={THEME.emerald}
          strokeWidth="2.5"
        />
        <text x="1188" y="64" fill={THEME.emerald} fontSize="25" fontWeight="800">
          {spec.clientLabel}
        </text>
        <text x="1188" y="94" fill="#7DD3FC" fontSize="18" fontWeight="700">
          {spec.clientBadge}
        </text>

        {/* Mirrored Browser Window */}
        <rect
          x="1188"
          y="114"
          width="488"
          height="256"
          rx="16"
          fill="#090C14"
          stroke={THEME.emerald}
          strokeWidth="1.8"
        />
        <rect x="1188" y="114" width="488" height="36" rx="16" fill="#171C2B" />
        <text
          x="1212"
          y="138"
          fill={THEME.textSecondary}
          fontSize="15"
          fontFamily={THEME.monoFamily}
        >
          TLS · {spec.hostUrl} · WebRTC
        </text>

        {/* Mirrored IDE lines */}
        <rect x="1214" y="170" width="180" height="11" rx="5" fill="#38BDF8" opacity="0.9" />
        <rect x="1214" y="194" width="320" height="11" rx="5" fill={THEME.accent} opacity="0.85" />
        <rect x="1214" y="218" width="260" height="11" rx="5" fill={THEME.emerald} opacity="0.85" />
        <rect x="1214" y="242" width="380" height="11" rx="5" fill="#94A3B8" opacity="0.65" />
        <rect x="1214" y="266" width="220" height="11" rx="5" fill="#A78BFA" opacity="0.8" />

        {/* Animated Remote Cursor / Touch Ripple */}
        <circle
          cx={1220 + cursorX * 380}
          cy={175 + cursorY * 145}
          r={10 + clickWave * 24}
          fill="none"
          stroke={THEME.emerald}
          strokeWidth="2.5"
          opacity={(1 - clickWave) * 0.9}
        />
        <circle
          cx={1220 + cursorX * 380}
          cy={175 + cursorY * 145}
          r="8"
          fill={THEME.accent}
          stroke="#FFFFFF"
          strokeWidth="2"
        />

        {/* Mobile Touch Toolbar Strip */}
        <rect
          x="1214"
          y="316"
          width="436"
          height="38"
          rx="10"
          fill="#171E2E"
          stroke={THEME.borderStrong}
          strokeWidth="1"
        />
        <text
          x="1234"
          y="340"
          fill={THEME.textPrimary}
          fontSize="15"
          fontWeight="700"
          fontFamily={THEME.monoFamily}
        >
          Cmd / Ctrl / Opt / Shift │ Match Screen │ D&D転送
        </text>

        {/* Bottom Client Highlights */}
        <rect
          x="1188"
          y="388"
          width="234"
          height="60"
          rx="14"
          fill="#171C2B"
          stroke={THEME.borderStrong}
          strokeWidth="1.2"
        />
        <text
          x="1305"
          y="414"
          textAnchor="middle"
          fill={THEME.accentText}
          fontSize="16"
          fontWeight="800"
        >
          専用アプリ不要
        </text>
        <text
          x="1305"
          y="436"
          textAnchor="middle"
          fill={THEME.textSecondary}
          fontSize="14"
          fontWeight="600"
        >
          Chrome / Safari / Firefox
        </text>

        <rect
          x="1442"
          y="388"
          width="234"
          height="60"
          rx="14"
          fill="#171C2B"
          stroke={THEME.emerald}
          strokeWidth="1.2"
        />
        <text
          x="1559"
          y="414"
          textAnchor="middle"
          fill={THEME.emerald}
          fontSize="16"
          fontWeight="800"
        >
          仮想HiDPI画面対応
        </text>
        <text
          x="1559"
          y="436"
          textAnchor="middle"
          fill={THEME.textSecondary}
          fontSize="14"
          fontWeight="600"
        >
          スマホ・iPad比率に最適化
        </text>
      </svg>
    </div>
  );
};
