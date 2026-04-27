'use client';

import { memo } from 'react';
import { getContrastColor } from '@/lib/storage';
import { BLOCK_TAB } from './BlockNode';
import type { BlockNodeData } from '@/types';

// ── Dimensions ───────────────────────────────────────────────────────────────
export const GOAL_W  = 234;                    // total width
export const GOAL_H  = 112;                    // height — chosen so (GOAL_H - BLOCK_H)/2 = 14,
                                               //   which perfectly centers action blocks (H=84)
export const GOAL_CW = GOAL_W - BLOCK_TAB;    // 210 — notch connection width (same BLOCK_TAB=24
                                               //   so the tab of the next action block fits)
const R    = 20;                               // corner radius
const BUMP = 30;                               // bump span — same as BlockNode for alignment
const MID  = GOAL_H / 2;                       // 56
const B2   = BUMP / 2;                        // 15
const B4   = BUMP / 4;                        // 7.5

// ── SVG path: flat left side (no tab) + right notch ──────────────────────────
const GOAL_PATH = [
  `M ${R} 0`,
  `L ${GOAL_W - R} 0`,
  `Q ${GOAL_W} 0 ${GOAL_W} ${R}`,
  `L ${GOAL_W} ${MID - B2}`,
  // smooth S-curve notch denting inward to x=GOAL_CW
  `C ${GOAL_W} ${MID - B4} ${GOAL_CW} ${MID - B4} ${GOAL_CW} ${MID}`,
  `C ${GOAL_CW} ${MID + B4} ${GOAL_W} ${MID + B4} ${GOAL_W} ${MID + B2}`,
  `L ${GOAL_W} ${GOAL_H - R}`,
  `Q ${GOAL_W} ${GOAL_H} ${GOAL_W - R} ${GOAL_H}`,
  `L ${R} ${GOAL_H}`,
  `Q 0 ${GOAL_H} 0 ${GOAL_H - R}`,
  `L 0 ${R}`,
  `Q 0 0 ${R} 0`,
  'Z',
].join(' ');

interface GoalNodeProps {
  data: BlockNodeData;
  selected: boolean;
}

export default memo(function GoalNode({ data, selected }: GoalNodeProps) {
  const textColor = getContrastColor(data.color);
  const isLight   = textColor === '#1a1a1a';

  return (
    <div
      className="relative select-none"
      style={{ width: GOAL_W, height: GOAL_H, overflow: 'visible' }}
    >
      {/* ── SVG shape ── */}
      <svg
        width={GOAL_W}
        height={GOAL_H}
        viewBox={`0 0 ${GOAL_W} ${GOAL_H}`}
        onClick={() => data.onEdit(data.id)}
        style={{
          overflow: 'visible',
          cursor: 'pointer',
          filter: data.isSnapTarget
            ? 'drop-shadow(0 0 0 3px rgba(52,211,153,0.90)) drop-shadow(0 0 18px rgba(52,211,153,0.40))'
            : selected
            ? `drop-shadow(0 0 0 2.5px ${isLight ? 'rgba(0,0,0,0.50)' : 'rgba(255,255,255,0.70)'}) drop-shadow(0 10px 36px rgba(0,0,0,0.22))`
            : 'drop-shadow(0 2px 4px rgba(0,0,0,0.08)) drop-shadow(0 6px 22px rgba(0,0,0,0.13)) drop-shadow(0 14px 40px rgba(0,0,0,0.08))',
          transition: 'filter 140ms ease',
          display: 'block',
        }}
      >
        <path d={GOAL_PATH} fill={data.color} />

        {/* Top highlight for depth */}
        <path
          d={`M ${R} 1 L ${GOAL_W - R} 1 Q ${GOAL_W - 1} 1 ${GOAL_W - 1} ${R}`}
          fill="none"
          stroke="rgba(255,255,255,0.20)"
          strokeWidth="1.5"
          strokeLinecap="round"
          style={{ pointerEvents: 'none' }}
        />

        {/* Content */}
        <foreignObject
          x={22}
          y={18}
          width={GOAL_CW - 44}
          height={GOAL_H - 36}
          style={{ pointerEvents: 'none' }}
        >
          <div
            style={{
              color: textColor,
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              overflow: 'hidden',
              fontFamily: 'inherit',
            }}
          >
            {/* Label */}
            <span
              style={{
                fontSize: '9px',
                fontWeight: 700,
                letterSpacing: '1.8px',
                textTransform: 'uppercase',
                opacity: 0.50,
                display: 'block',
                marginBottom: '7px',
              }}
            >
              Goal
            </span>
            {/* Name */}
            <span
              style={{
                fontSize: '20px',
                fontWeight: 700,
                lineHeight: 1.15,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                letterSpacing: '-0.5px',
              }}
            >
              {data.name}
            </span>
          </div>
        </foreignObject>
      </svg>

      {/* ── Floating "+" button ── */}
      {!data.hasNext && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            data.onAddNext(data.id);
          }}
          aria-label="Add first action"
          className="hover:scale-110 hover:!bg-[rgba(30,30,30,0.92)]"
          style={{
            position: 'absolute',
            left: GOAL_W + 10,
            top: MID - 15,
            width: 30,
            height: 30,
            borderRadius: '50%',
            background: 'rgba(16, 16, 16, 0.78)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            border: '1px solid rgba(255,255,255,0.12)',
            color: '#fff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0,
            boxShadow: '0 2px 8px rgba(0,0,0,0.22), 0 1px 2px rgba(0,0,0,0.14)',
            transition: 'transform 140ms ease, background 140ms ease',
          }}
        >
          <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
            <path
              d="M5.5 1v9M1 5.5h9"
              stroke="white"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}
    </div>
  );
});
