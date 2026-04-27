'use client';

import { memo, useState } from 'react';
import { EdgeLabelRenderer, type EdgeProps } from '@xyflow/react';
import { BLOCK_H } from './BlockNode';

interface InsertEdgeData {
  onInsert: (sourceId: string, targetId: string) => void;
}

export default memo(function InsertEdge({
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  data,
}: EdgeProps) {
  const [hovered, setHovered] = useState(false);

  const midX = (sourceX + targetX) / 2;
  const midY = (sourceY + targetY) / 2;
  const edgeData = data as unknown as InsertEdgeData;

  return (
    <EdgeLabelRenderer>
      {/* Invisible hover zone centered in the gap */}
      <div
        className="nodrag nopan"
        style={{
          position: 'absolute',
          transform: `translate(-50%, -50%) translate(${midX}px, ${midY}px)`,
          pointerEvents: 'all',
          width: 48,
          height: BLOCK_H,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        {hovered && (
          <button
            onClick={() => edgeData.onInsert(source, target)}
            aria-label="Insert block between"
            className="hover:scale-110"
            style={{
              width: 28,
              height: 28,
              borderRadius: '50%',
              background: 'rgba(16, 16, 16, 0.82)',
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
              transition: 'transform 140ms ease',
              animation: 'tooltipFadeIn 120ms ease forwards',
            }}
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path
                d="M5 1v8M1 5h8"
                stroke="white"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )}
      </div>
    </EdgeLabelRenderer>
  );
});
