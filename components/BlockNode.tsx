'use client';

import { memo, useState } from 'react';
import { getContrastColor } from '@/lib/storage';
import type { BlockNodeData, Frequency } from '@/types';

// ── Frequency formatting ──────────────────────────────────────────────────────
const DAY_LABELS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export function formatFrequency(f: Frequency): string {
  if (f.type === 'daily') return 'Every day';
  if (f.type === 'specific' && f.days?.length)
    return f.days.map((d) => DAY_LABELS[d]).join(' · ');
  if (f.type === 'per_week' && f.times)
    return `${f.times}× / week`;
  return '';
}

// ── Dimensions ───────────────────────────────────────────────────────────────
export const BLOCK_TAB = 24;               // depth of tab / notch
export const BLOCK_CW  = 180;              // content body width (NOT including tab)
export const BLOCK_H   = 84;               // height
export const BLOCK_W   = BLOCK_CW + BLOCK_TAB; // 204 — total SVG width

const R    = 16;                           // corner radius
const BUMP = 30;                           // vertical span of the tab / notch

const MID  = BLOCK_H / 2;                 // 42
const B2   = BUMP / 2;                    // 15
const B4   = BUMP / 4;                    // 7.5

// ── Smooth bezier puzzle path ─────────────────────────────────────────────────
//
//  Body spans x=[TAB, W], corners rounded with radius R.
//  Left  side: smooth S-curve bump protruding out  to x=0.
//  Right side: smooth S-curve bump indenting inward to x=BLOCK_CW.
//
const P = {
  // shorthand helpers
  W:  BLOCK_W,
  CW: BLOCK_CW,
  T:  BLOCK_TAB,
  H:  BLOCK_H,
};

const PUZZLE_PATH = [
  `M ${P.T + R} 0`,
  `L ${P.W - R} 0`,
  `Q ${P.W} 0 ${P.W} ${R}`,
  `L ${P.W} ${MID - B2}`,
  // right notch: S-curve denting inward to x=BLOCK_CW
  `C ${P.W} ${MID - B4} ${P.CW} ${MID - B4} ${P.CW} ${MID}`,
  `C ${P.CW} ${MID + B4} ${P.W} ${MID + B4} ${P.W} ${MID + B2}`,
  `L ${P.W} ${P.H - R}`,
  `Q ${P.W} ${P.H} ${P.W - R} ${P.H}`,
  `L ${P.T + R} ${P.H}`,
  `Q ${P.T} ${P.H} ${P.T} ${P.H - R}`,
  `L ${P.T} ${MID + B2}`,
  // left tab: S-curve bumping outward to x=0
  `C ${P.T} ${MID + B4} 0 ${MID + B4} 0 ${MID}`,
  `C 0 ${MID - B4} ${P.T} ${MID - B4} ${P.T} ${MID - B2}`,
  `L ${P.T} ${R}`,
  `Q ${P.T} 0 ${P.T + R} 0`,
  'Z',
].join(' ');

interface BlockNodeProps {
  data: BlockNodeData;
  selected: boolean;
}

export default memo(function BlockNode({ data, selected }: BlockNodeProps) {
  const textColor  = getContrastColor(data.color);
  const isLight    = textColor === '#1a1a1a';
  const [hovered, setHovered] = useState(false);

  // Derive a slightly darker shade for the left accent stripe
  const shadowColor = isLight ? 'rgba(0,0,0,0.14)' : 'rgba(0,0,0,0.22)';

  return (
    <div
      className="relative select-none"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ width: BLOCK_W, height: BLOCK_H, overflow: 'visible' }}
    >
      {/* ── Custom tooltip ── */}
      {hovered && (
        <div
          style={{
            position: 'absolute',
            bottom: BLOCK_H + 10,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(16, 16, 16, 0.88)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            border: '1px solid rgba(255,255,255,0.10)',
            color: '#fff',
            padding: '6px 14px',
            minWidth: '200px',
            borderRadius: '8px',
            fontSize: '12.5px',
            fontWeight: 500,
            lineHeight: 1.4,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            pointerEvents: 'none',
            zIndex: 9999,
            boxShadow: '0 4px 16px rgba(0,0,0,0.30), 0 1px 3px rgba(0,0,0,0.18)',
            animation: 'tooltipFadeIn 120ms ease forwards',
          }}
        >
          {data.name}
          {/* Arrow pointing down */}
          <div
            style={{
              position: 'absolute',
              bottom: -4,
              left: '50%',
              transform: 'translateX(-50%) rotate(45deg)',
              width: 7,
              height: 7,
              background: 'rgba(16, 16, 16, 0.88)',
              borderRight: '1px solid rgba(255,255,255,0.10)',
              borderBottom: '1px solid rgba(255,255,255,0.10)',
            }}
          />
        </div>
      )}
      {/* ── SVG puzzle piece ── */}
      <svg
        width={BLOCK_W}
        height={BLOCK_H}
        viewBox={`0 0 ${BLOCK_W} ${BLOCK_H}`}
        onClick={() => data.onEdit(data.id)}
        style={{
          overflow: 'visible',
          cursor: 'pointer',
          filter: data.isSnapTarget
            ? 'drop-shadow(0 0 0 3px rgba(52,211,153,0.90)) drop-shadow(0 0 18px rgba(52,211,153,0.40))'
            : selected
            ? `drop-shadow(0 0 0 2.5px ${isLight ? 'rgba(0,0,0,0.50)' : 'rgba(255,255,255,0.70)'}) drop-shadow(0 8px 32px ${shadowColor})`
            : `drop-shadow(0 1px 2px rgba(0,0,0,0.06)) drop-shadow(0 3px 10px rgba(0,0,0,0.09)) drop-shadow(0 8px 24px ${shadowColor})`,
          transition: 'filter 140ms ease',
          display: 'block',
        }}
      >
        {/* Main shape */}
        <path d={PUZZLE_PATH} fill={data.color} />

        {/* Subtle inner highlight along top edge — gives depth without border */}
        <path
          d={`M ${P.T + R} 1 L ${P.W - R} 1 Q ${P.W - 1} 1 ${P.W - 1} ${R}`}
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.5"
          strokeLinecap="round"
          style={{ pointerEvents: 'none' }}
        />

        {/* Text content */}
        <foreignObject
          x={P.T + 16}
          y={15}
          width={P.CW - 32}
          height={P.H - 30}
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
            <span
              style={{
                fontSize: '13.5px',
                fontWeight: 600,
                lineHeight: 1.25,
                overflow: 'hidden',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                whiteSpace: 'normal',
                letterSpacing: '-0.25px',
              }}
            >
              {data.name}
            </span>

            {(data.time || data.duration !== undefined) && (
              <div
                style={{
                  marginTop: '5px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '11px',
                  fontWeight: 450,
                  opacity: 0.62,
                  lineHeight: 1,
                }}
              >
                {data.time && <span>{data.time}</span>}
                {data.time && data.duration !== undefined && (
                  <svg width="2" height="2" viewBox="0 0 2 2">
                    <circle cx="1" cy="1" r="1" fill="currentColor" />
                  </svg>
                )}
                {data.duration !== undefined && (
                  <span>{data.duration} min</span>
                )}
              </div>
            )}

            {data.frequency && (
              <div
                style={{
                  marginTop: '4px',
                  fontSize: '11px',
                  fontWeight: 500,
                  opacity: 0.55,
                  lineHeight: 1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {formatFrequency(data.frequency)}
              </div>
            )}
          </div>
        </foreignObject>
      </svg>

      {/* ── Floating "+" button — always shown when no next block ── */}
      {!data.hasNext && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            data.onAddNext(data.id);
          }}
          aria-label="Add next block"
          style={{
            position: 'absolute',
            left: BLOCK_W + 10,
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
          className="hover:scale-110 hover:!bg-[rgba(30,30,30,0.92)]"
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
