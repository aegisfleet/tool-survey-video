import type React from 'react';
import {AbsoluteFill} from 'remotion';
import {ToolShortsVideo} from './ToolShortsVideo';
import type {ToolVideoProps} from './types';

/**
 * QA Still composition overlaying YouTube Shorts UI danger zones
 * (top status bar 108px, right action buttons 92px, bottom title/channel overlay 330px)
 * so text clipping or overlap can be spotted before rendering.
 */
export const SafeZoneShorts: React.FC<ToolVideoProps> = (props) => {
  return (
    <AbsoluteFill>
      <ToolShortsVideo {...props} />

      {/* Top safe zone (108px) */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 108,
          backgroundColor: 'rgba(239, 68, 68, 0.28)',
          borderBottom: '3px dashed rgba(248, 113, 113, 0.95)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#FEE2E2',
          fontSize: 22,
          fontWeight: 800,
          zIndex: 90,
          pointerEvents: 'none',
        }}
      >
        TOP DANGER ZONE (108px)
      </div>

      {/* Right action buttons safe zone (92px) */}
      <div
        style={{
          position: 'absolute',
          top: 108,
          right: 0,
          bottom: 330,
          width: 92,
          backgroundColor: 'rgba(239, 68, 68, 0.24)',
          borderLeft: '3px dashed rgba(248, 113, 113, 0.95)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          writingMode: 'vertical-rl',
          color: '#FEE2E2',
          fontSize: 20,
          fontWeight: 800,
          zIndex: 90,
          pointerEvents: 'none',
        }}
      >
        RIGHT UI (92px)
      </div>

      {/* Bottom title/description safe zone (330px) */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 330,
          backgroundColor: 'rgba(239, 68, 68, 0.28)',
          borderTop: '3px dashed rgba(248, 113, 113, 0.95)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#FEE2E2',
          fontSize: 26,
          fontWeight: 800,
          zIndex: 90,
          pointerEvents: 'none',
        }}
      >
        BOTTOM SHORTS UI DANGER ZONE (330px)
      </div>
    </AbsoluteFill>
  );
};
