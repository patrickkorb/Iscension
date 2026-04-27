'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  useNodesState,
  useEdgesState,
  ReactFlowProvider,
  useReactFlow,
  useViewport,
  type Node,
  type Edge,
  type NodeChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import BlockNode, { BLOCK_CW, BLOCK_H, BLOCK_TAB, BLOCK_W } from './BlockNode';
import GoalNode, { GOAL_CW, GOAL_H, GOAL_W } from './GoalNode';
import BlockModal from './BlockModal';
import { loadBlocks, saveBlocks, loadEdges, saveEdges } from '@/lib/storage';
import type { BlockData, BlockNodeData, PersistedEdge, PersistedNode } from '@/types';

const nodeTypes = { block: BlockNode, goalBlock: GoalNode };

// Gap between connected blocks
const BLOCK_GAP = 14;

// How close (in flow-space px) the dragged block's tab must be to a notch to snap
const SNAP_DISTANCE = 80;

// Edges are purely logical — no visible stroke
const INVISIBLE_EDGE: React.CSSProperties = { strokeWidth: 0, opacity: 0 };

// ── Chain helpers ──────────────────────────────────────────────────────────
function getChainIds(nodeId: string, edges: Edge[]): Set<string> {
  const nextOf = new Map<string, string>();
  const prevOf = new Map<string, string>();
  edges.forEach((e) => { nextOf.set(e.source, e.target); prevOf.set(e.target, e.source); });

  const chain = new Set<string>();
  let cur: string | undefined = nodeId;
  while (cur && !chain.has(cur)) { chain.add(cur); cur = prevOf.get(cur); }
  cur = nextOf.get(nodeId);
  while (cur && !chain.has(cur)) { chain.add(cur); cur = nextOf.get(cur); }
  return chain;
}

function findSnapTarget(
  draggedNode: Node<BlockNodeData>,
  allNodes: Node<BlockNodeData>[],
  edges: Edge[],
  snapDist: number,
): string | null {
  const hasIncoming = edges.some((e) => e.target === draggedNode.id);
  if (hasIncoming) return null;
  if (draggedNode.data.type === 'goal') return null;

  const sourceIds    = new Set(edges.map((e) => e.source));
  const draggedChain = getChainIds(draggedNode.id, edges);
  const tabX    = draggedNode.position.x;
  const tabMidY = draggedNode.position.y + BLOCK_H / 2;

  let best: string | null = null;
  let bestDist = snapDist;

  for (const node of allNodes) {
    if (node.id === draggedNode.id)   continue;
    if (sourceIds.has(node.id))       continue;
    if (draggedChain.has(node.id))    continue;

    const targetIsGoal = node.data.type === 'goal';
    const notchX = node.position.x + (targetIsGoal ? GOAL_CW : BLOCK_CW);
    const notchY = node.position.y + (targetIsGoal ? GOAL_H / 2 : BLOCK_H / 2);
    const dist = Math.sqrt((tabX - notchX) ** 2 + (tabMidY - notchY) ** 2);
    if (dist < bestDist) { bestDist = dist; best = node.id; }
  }
  return best;
}

// ── Gap insert button overlay ──────────────────────────────────────────────
interface GapZoneProps {
  screenX: number;
  screenY: number;
  screenH: number;
  onInsert: () => void;
}

const GapZone = memo(function GapZone({ screenX, screenY, screenH, onInsert }: GapZoneProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      style={{
        position: 'fixed',
        left: screenX - 24,
        top:  screenY - screenH / 2,
        width:  48,
        height: screenH,
        pointerEvents: 'all',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 999,
      }}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      {hovered && (
        <button
          onClick={onInsert}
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
            <path d="M5 1v8M1 5h8" stroke="white" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </div>
  );
});

// ── Canvas inner (needs ReactFlowProvider context) ─────────────────────────
function CanvasInner() {
  const { screenToFlowPosition } = useReactFlow();
  const { x: vpX, y: vpY, zoom }  = useViewport();

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<BlockNodeData>>([]);
  const [edges, setEdges]               = useEdgesState<Edge>([]);
  const [modalOpen,       setModalOpen]       = useState(false);
  const [editTarget,      setEditTarget]      = useState<BlockData | null>(null);
  const [isInsertBetween, setIsInsertBetween] = useState(false);

  const pendingSourceRef   = useRef<string | null>(null);
  const insertBetweenRef   = useRef<{ sourceId: string; targetId: string } | null>(null);
  const prevDragPosRef     = useRef<{ x: number; y: number } | null>(null);
  const snapTargetRef      = useRef<string | null>(null);
  const saveTimer          = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialized        = useRef(false);

  // ── Persist ──────────────────────────────────────────────────────────────
  const persistNodes = useCallback((nds: Node<BlockNodeData>[]) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveBlocks(nds.map((n) => ({
        id: n.id, position: n.position,
        data: { id: n.data.id, name: n.data.name, color: n.data.color,
                type: n.data.type, time: n.data.time, duration: n.data.duration,
                frequency: n.data.frequency },
      })));
    }, 400);
  }, []);

  const persistEdges = useCallback((eds: Edge[]) => {
    saveEdges(eds.map((e) => ({
      id: e.id, source: e.source, target: e.target,
      sourceHandle: e.sourceHandle, targetHandle: e.targetHandle,
    })));
  }, []);

  // ── Callbacks ────────────────────────────────────────────────────────────
  const openEdit = useCallback((id: string) => {
    setNodes((nds) => {
      const node = nds.find((n) => n.id === id);
      if (node) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { onEdit: _a, onAddNext: _b, hasNext: _c, ...blockData } = node.data as BlockNodeData;
        setEditTarget(blockData as BlockData);
        setModalOpen(true);
      }
      return nds;
    });
  }, [setNodes]);

  const onAddNext = useCallback((id: string) => {
    pendingSourceRef.current = id;
    insertBetweenRef.current = null;
    setIsInsertBetween(false);
    setEditTarget(null);
    setModalOpen(true);
  }, []);

  const triggerInsertBetween = useCallback((sourceId: string, targetId: string) => {
    insertBetweenRef.current = { sourceId, targetId };
    pendingSourceRef.current = null;
    setIsInsertBetween(true);
    setEditTarget(null);
    setModalOpen(true);
  }, []);

  // ── Factories ────────────────────────────────────────────────────────────
  const makeEdge = useCallback(
    (sourceId: string, targetId: string): Edge => ({
      id: `${sourceId}-${targetId}`, source: sourceId, target: targetId, style: INVISIBLE_EDGE,
    }), []
  );

  const makeNode = useCallback(
    (data: BlockData, position: { x: number; y: number }, hasNext = false): Node<BlockNodeData> => ({
      id: data.id, type: data.type === 'goal' ? 'goalBlock' : 'block', position,
      data: { ...data, onEdit: openEdit, onAddNext, hasNext, isSnapTarget: false },
    }), [openEdit, onAddNext]
  );

  // ── Gap zones (insert-between hover targets) ──────────────────────────────
  const gapZones = useMemo(() => {
    return edges.flatMap((edge) => {
      const src = nodes.find((n) => n.id === edge.source);
      const tgt = nodes.find((n) => n.id === edge.target);
      if (!src || !tgt) return [];

      const srcIsGoal = src.data.type === 'goal';
      // Visual center of the interlock zone = middle of the target's left tab
      const midFlowX = tgt.position.x + BLOCK_TAB / 2;
      const midFlowY = src.position.y + (srcIsGoal ? GOAL_H : BLOCK_H) / 2;

      return [{
        id:       edge.id,
        sourceId: edge.source,
        targetId: edge.target,
        screenX:  midFlowX * zoom + vpX,
        screenY:  midFlowY * zoom + vpY,
        screenH:  BLOCK_H * zoom,
      }];
    });
  }, [edges, nodes, vpX, vpY, zoom]);

  // ── Sync hasNext ─────────────────────────────────────────────────────────
  useEffect(() => {
    const sourceIds = new Set(edges.map((e) => e.source));
    setNodes((nds) => {
      const needsUpdate = nds.some((n) => n.data.hasNext !== sourceIds.has(n.id));
      if (!needsUpdate) return nds;
      return nds.map((n) => ({ ...n, data: { ...n.data, hasNext: sourceIds.has(n.id) } }));
    });
  }, [edges, setNodes]);

  // ── Load ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const pNodes = loadBlocks();
    const pEdges = loadEdges();
    const sourceIds = new Set(pEdges.map((e: PersistedEdge) => e.source));
    if (pNodes.length > 0) {
      setNodes(pNodes.map((p: PersistedNode) => makeNode(p.data, p.position, sourceIds.has(p.data.id))));
    }
    if (pEdges.length > 0) {
      setEdges(pEdges.map((e: PersistedEdge) => ({ ...e, style: INVISIBLE_EDGE })));
    }
  }, [setNodes, setEdges, makeNode]);

  // ── CRUD ─────────────────────────────────────────────────────────────────
  const handleNodesChange = useCallback(
    (changes: NodeChange<Node<BlockNodeData>>[]) => {
      onNodesChange(changes);
      setNodes((nds) => { persistNodes(nds); return nds; });
    }, [onNodesChange, setNodes, persistNodes]
  );

  const handleAddBlock = useCallback((data: BlockData) => {
    const sourceId = pendingSourceRef.current;
    pendingSourceRef.current = null;

    setNodes((nds) => {
      let position: { x: number; y: number };
      if (sourceId) {
        const src = nds.find((n) => n.id === sourceId);
        if (src) {
          const srcIsGoal = src.data.type === 'goal';
          position = {
            x: src.position.x + (srcIsGoal ? GOAL_CW : BLOCK_CW) + BLOCK_GAP,
            y: srcIsGoal && data.type !== 'goal'
              ? src.position.y + Math.round((GOAL_H - BLOCK_H) / 2)
              : src.position.y,
          };
        } else {
          const c = screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
          position = { x: c.x - BLOCK_W / 2, y: c.y - BLOCK_H / 2 };
        }
      } else {
        const c = screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
        position = {
          x: c.x - (data.type === 'goal' ? GOAL_W : BLOCK_W) / 2,
          y: c.y - (data.type === 'goal' ? GOAL_H : BLOCK_H) / 2,
        };
      }
      const updated = [...nds, makeNode(data, position, false)];
      persistNodes(updated);
      return updated;
    });

    if (sourceId) {
      setEdges((eds) => {
        const updated = [...eds, makeEdge(sourceId, data.id)];
        persistEdges(updated);
        return updated;
      });
    }
    setModalOpen(false);
  }, [screenToFlowPosition, makeNode, makeEdge, setNodes, persistNodes, setEdges, persistEdges]);

  const handleEditBlock = useCallback((data: BlockData) => {
    setNodes((nds) => {
      const u = nds.map((n) => n.id === data.id ? makeNode(data, n.position, n.data.hasNext) : n);
      persistNodes(u);
      return u;
    });
    setModalOpen(false);
    setEditTarget(null);
  }, [makeNode, setNodes, persistNodes]);

  const handleDeleteBlock = useCallback((id: string) => {
    setEdges((eds) => { const u = eds.filter((e) => e.source !== id && e.target !== id); persistEdges(u); return u; });
    setNodes((nds) => { const u = nds.filter((n) => n.id !== id); persistNodes(u); return u; });
    setModalOpen(false);
    setEditTarget(null);
  }, [setNodes, persistNodes, setEdges, persistEdges]);

  const handleInsertBetween = useCallback((data: BlockData) => {
    const pending = insertBetweenRef.current;
    if (!pending) return;
    insertBetweenRef.current = null;
    const { sourceId, targetId } = pending;

    setNodes((nds) => {
      const targetNode = nds.find((n) => n.id === targetId);
      if (!targetNode) return nds;

      const position = { x: targetNode.position.x, y: targetNode.position.y };
      const nextOf = new Map(edges.map((e) => [e.source, e.target]));
      const shiftIds = new Set<string>();
      let cur: string | undefined = targetId;
      while (cur) { shiftIds.add(cur); cur = nextOf.get(cur); }

      const updated = [
        ...nds.map((n) =>
          shiftIds.has(n.id) ? { ...n, position: { x: n.position.x + BLOCK_CW + BLOCK_GAP, y: n.position.y } } : n
        ),
        makeNode(data, position),
      ];
      persistNodes(updated);
      return updated;
    });

    setEdges((eds) => {
      const updated = [
        ...eds.filter((e) => !(e.source === sourceId && e.target === targetId)),
        makeEdge(sourceId, data.id),
        makeEdge(data.id, targetId),
      ];
      persistEdges(updated);
      return updated;
    });

    setModalOpen(false);
    setIsInsertBetween(false);
  }, [edges, makeNode, makeEdge, setNodes, persistNodes, setEdges, persistEdges]);

  // ── Drag + snap ───────────────────────────────────────────────────────────
  const handleNodeDragStart = useCallback(
    (_event: React.MouseEvent, node: Node<BlockNodeData>) => {
      prevDragPosRef.current = { x: node.position.x, y: node.position.y };
    }, []
  );

  const handleNodeDrag = useCallback(
    (_event: React.MouseEvent, node: Node<BlockNodeData>) => {
      if (!prevDragPosRef.current) return;
      const dx = node.position.x - prevDragPosRef.current.x;
      const dy = node.position.y - prevDragPosRef.current.y;
      prevDragPosRef.current = { x: node.position.x, y: node.position.y };
      if (dx === 0 && dy === 0) return;

      const chainIds = getChainIds(node.id, edges);
      chainIds.delete(node.id);

      setNodes((nds) => {
        const newSnap  = findSnapTarget(node, nds, edges, SNAP_DISTANCE);
        const prevSnap = snapTargetRef.current;
        snapTargetRef.current = newSnap;
        return nds.map((n) => {
          if (chainIds.has(n.id)) return { ...n, position: { x: n.position.x + dx, y: n.position.y + dy } };
          if (n.id === newSnap || n.id === prevSnap) return { ...n, data: { ...n.data, isSnapTarget: n.id === newSnap } };
          return n;
        });
      });
    }, [edges, setNodes]
  );

  const handleNodeDragStop = useCallback(
    (_event: React.MouseEvent, node: Node<BlockNodeData>) => {
      prevDragPosRef.current = null;
      const snapId = snapTargetRef.current;
      snapTargetRef.current = null;

      if (snapId) {
        setNodes((nds) => {
          const targetNode = nds.find((n) => n.id === snapId);
          if (!targetNode) return nds;
          const targetIsGoal   = targetNode.data.type === 'goal';
          const draggedIsAction = node.data.type !== 'goal';
          const snapX  = targetNode.position.x + (targetIsGoal ? GOAL_CW : BLOCK_CW) + BLOCK_GAP;
          const snapY  = targetNode.position.y + (targetIsGoal && draggedIsAction ? Math.round((GOAL_H - BLOCK_H) / 2) : 0);
          const deltaX = snapX - node.position.x;
          const deltaY = snapY - node.position.y;
          const chainIds = getChainIds(node.id, edges);
          const updated = nds.map((n) => {
            if (n.id === snapId) return { ...n, data: { ...n.data, isSnapTarget: false } };
            if (chainIds.has(n.id)) return { ...n, position: { x: n.position.x + deltaX, y: n.position.y + deltaY } };
            return n;
          });
          persistNodes(updated);
          return updated;
        });
        setEdges((eds) => { const u = [...eds, makeEdge(snapId, node.id)]; persistEdges(u); return u; });
      } else {
        setNodes((nds) => { persistNodes(nds); return nds; });
      }
    }, [edges, setNodes, persistNodes, makeEdge, setEdges, persistEdges]
  );

  const handleClose = useCallback(() => {
    setModalOpen(false);
    setEditTarget(null);
    setIsInsertBetween(false);
    pendingSourceRef.current = null;
    insertBetweenRef.current = null;
  }, []);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodesChange}
        onNodeDragStart={handleNodeDragStart}
        onNodeDrag={handleNodeDrag}
        onNodeDragStop={handleNodeDragStop}
        nodeTypes={nodeTypes}
        fitView={false}
        defaultViewport={{ x: 0, y: 0, zoom: 1 }}
        minZoom={0.1}
        maxZoom={4}
        panOnScroll
        selectionOnDrag={false}
        nodesDraggable
        nodesConnectable={false}
        elementsSelectable
        edgesReconnectable={false}
        deleteKeyCode={null}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#cbc9c2" gap={32} size={1} />
      </ReactFlow>

      {/* ── Gap insert zones (rendered over the canvas) ── */}
      {gapZones.map((zone) => (
        <GapZone
          key={zone.id}
          screenX={zone.screenX}
          screenY={zone.screenY}
          screenH={zone.screenH}
          onInsert={() => triggerInsertBetween(zone.sourceId, zone.targetId)}
        />
      ))}

      {/* Add standalone block button */}
      <button
        onClick={() => {
          pendingSourceRef.current = null;
          insertBetweenRef.current = null;
          setIsInsertBetween(false);
          setEditTarget(null);
          setModalOpen(true);
        }}
        aria-label="Add block"
        className="fixed top-[18px] right-5 z-[1000] flex items-center gap-[6px] border-none cursor-pointer transition-all font-sans"
        style={{
          background: 'rgba(16, 16, 16, 0.82)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          color: '#fff',
          borderRadius: '10px',
          padding: '8px 14px',
          fontSize: '13px',
          fontWeight: 500,
          letterSpacing: '-0.1px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.18), 0 1px 2px rgba(0,0,0,0.12)',
          border: '1px solid rgba(255,255,255,0.10)',
        }}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M6 1v10M1 6h10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
        New block
      </button>

      {modalOpen && (
        <BlockModal
          initial={editTarget}
          isChained={!editTarget && (pendingSourceRef.current !== null || isInsertBetween)}
          onSave={editTarget ? handleEditBlock : isInsertBetween ? handleInsertBetween : handleAddBlock}
          onDelete={editTarget ? handleDeleteBlock : undefined}
          onClose={handleClose}
        />
      )}
    </div>
  );
}

export default function Canvas() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}
