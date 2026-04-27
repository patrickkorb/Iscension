'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { loadBlocks, loadEdges, loadDailyCompletions, saveDailyCompletions } from '@/lib/storage';
import { formatFrequency } from '@/components/BlockNode';
import type { PersistedNode, PersistedEdge, Frequency } from '@/types';

// ── Helpers ───────────────────────────────────────────────────────────────────

function getTodayKey() { return new Date().toISOString().slice(0, 10); }
function getTodayDayIndex() { const d = new Date().getDay(); return d === 0 ? 6 : d - 1; }
function isScheduledToday(n: PersistedNode): boolean {
  const f = n.data.frequency;
  if (!f || f.type === 'daily') return true;
  if (f.type === 'specific') return f.days?.includes(getTodayDayIndex()) ?? false;
  return true;
}
function formatDate() {
  return new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

type Chain = { goal: PersistedNode | null; actions: PersistedNode[] };

function buildChains(nodes: PersistedNode[], edges: PersistedEdge[]): Chain[] {
  const nextOf = new Map<string, string>();
  const hasIncoming = new Set<string>();
  edges.forEach((e) => { nextOf.set(e.source, e.target); hasIncoming.add(e.target); });
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const visited = new Set<string>();
  return nodes.filter((n) => !hasIncoming.has(n.id)).reduce<Chain[]>((acc, root) => {
    if (visited.has(root.id)) return acc;
    const seq: PersistedNode[] = [];
    let cur: string | undefined = root.id;
    while (cur && !visited.has(cur)) {
      const node = nodeMap.get(cur);
      if (node) { seq.push(node); visited.add(cur); }
      cur = nextOf.get(cur);
    }
    const goal = seq[0]?.data.type === 'goal' ? seq[0] : null;
    const actions = (goal ? seq.slice(1) : seq).filter(isScheduledToday);
    if (actions.length > 0) acc.push({ goal, actions });
    return acc;
  }, []);
}

// ── Chain slot — shows one block at a time, replaces inline ──────────────────

type SlotPhase = 'visible' | 'exiting' | 'entering';

interface ChainSlotProps {
  chain: Chain;
  preCompleted: Set<string>;
  onMarkDone: (id: string) => void;
}

function ChainSlot({ chain, preCompleted, onMarkDone }: ChainSlotProps) {
  const allDone = chain.actions.every((a) => preCompleted.has(a.id));
  // -1 = show goal block, 0..N = show action block, length = done
  const [idx, setIdx] = useState(allDone ? chain.actions.length : chain.goal ? -1 : 0);
  const [phase, setPhase] = useState<SlotPhase>('visible');

  useEffect(() => {
    if (phase !== 'entering') return;
    const id = requestAnimationFrame(() => setPhase('visible'));
    return () => cancelAnimationFrame(id);
  }, [phase]);

  const advance = () => {
    if (phase !== 'visible') return;
    if (idx >= 0 && idx < chain.actions.length) onMarkDone(chain.actions[idx].id);
    setPhase('exiting');
    setTimeout(() => { setIdx((i) => i + 1); setPhase('entering'); }, 180);
  };

  const tr = 'transition-[opacity,transform] duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)]';
  const pc = phase === 'visible' ? 'opacity-100 translate-y-0 scale-100'
    : phase === 'exiting' ? 'opacity-0 -translate-y-4 scale-[0.97]'
    : 'opacity-0 translate-y-4 scale-[0.97]';

  // ── Done state ──
  if (idx >= chain.actions.length) {
    const label = chain.goal?.data.name ?? chain.actions[0]?.data.name ?? 'Done';
    return (
      <div className={`${tr} ${pc} flex items-center gap-3 px-5 py-4 rounded-2xl bg-foreground/[0.03]`}>
        <svg width="15" height="15" viewBox="0 0 15 15" fill="none" className="text-muted shrink-0" aria-hidden="true">
          <path d="M2.5 7.5l3.5 3.5 6.5-7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="text-[14px] text-muted line-through truncate">{label}</span>
      </div>
    );
  }

  // ── Goal block ──
  if (idx === -1) {
    const goal = chain.goal!;
    return (
      <button onClick={advance} className={`${tr} ${pc} flex items-stretch w-full text-left overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_1px_4px_rgba(0,0,0,0.05)] cursor-pointer active:scale-[0.99] hover:border-foreground/[0.18]`}>
        {/* Color ribbon — dynamic, inline style required */}
        <div className="w-[7px] shrink-0" style={{ background: goal.data.color }} />
        <div className="flex-1 px-5 py-5 min-w-0">
          <p className="text-[18px] font-medium text-foreground tracking-tight leading-snug truncate">{goal.data.name}</p>
          <p className="text-[12px] text-muted mt-1">{chain.actions.length} block{chain.actions.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex items-center pr-5 text-muted shrink-0">
          <svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true">
            <path d="M4.5 2l4.5 4.5-4.5 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </button>
    );
  }

  // ── Action block ──
  const block = chain.actions[idx];
  const { name, color, time, duration, frequency } = block.data;
  const hasMeta = time || duration !== undefined || frequency;

  return (
    <button onClick={advance} className={`${tr} ${pc} w-full text-left overflow-hidden rounded-2xl border border-border bg-surface cursor-pointer active:scale-[0.99] shadow-[0_2px_16px_rgba(0,0,0,0.07)]`}>
      {/* Top color strip — dynamic, inline style required */}
      <div className="h-[8px] w-full" style={{ background: color }} />
      <div className="px-5 py-6">
        <p className="text-[22px] sm:text-[24px] font-medium text-foreground tracking-tight leading-snug mb-2">{name}</p>
        {hasMeta && (
          <div className="flex items-center gap-1.5 text-[13px] text-muted">
            {time && <span>{time}</span>}
            {time && duration !== undefined && <span>·</span>}
            {duration !== undefined && <span>{duration} min</span>}
            {frequency && <span>{formatFrequency(frequency as Frequency)}</span>}
          </div>
        )}
      </div>
    </button>
  );
}

// ── Main view ─────────────────────────────────────────────────────────────────

export default function DailyView() {
  const todayKey = useMemo(() => getTodayKey(), []);
  const [chains, setChains] = useState<Chain[]>([]);
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setChains(buildChains(loadBlocks(), loadEdges()));
    setCompleted(new Set(loadDailyCompletions(todayKey)));
    setLoaded(true);
  }, [todayKey]);

  const markDone = (id: string) => {
    setCompleted((prev) => {
      const next = new Set(prev);
      next.add(id);
      saveDailyCompletions(todayKey, [...next]);
      return next;
    });
  };

  const totalActions = chains.reduce((s, c) => s + c.actions.length, 0);
  const doneCount = chains.reduce((s, c) => s + c.actions.filter((a) => completed.has(a.id)).length, 0);
  const progress = totalActions > 0 ? doneCount / totalActions : 0;

  return (
    <div className="h-screen overflow-y-auto bg-background pb-20 md:pb-0 md:pl-[52px]">
      <div className="max-w-[520px] mx-auto px-4 sm:px-6 py-10 md:py-14">

        <div className="mb-8 md:mb-10">
          <h1 className="font-serif text-[38px] sm:text-[44px] font-normal text-foreground tracking-tight leading-none mb-1.5">Today</h1>
          <p className="text-[13px] text-muted">{formatDate()}</p>
        </div>

        {totalActions > 0 && (
          <div className="mb-10">
            <div className="flex justify-between mb-2">
              <span className="text-xs text-muted font-medium">{doneCount} of {totalActions} done</span>
              <span className="text-xs text-muted">{Math.round(progress * 100)}%</span>
            </div>
            <div className="h-[3px] bg-border rounded-full overflow-hidden">
              {/* Width is dynamic — inline style required */}
              <div className="h-full bg-foreground rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]" style={{ width: `${progress * 100}%` }} />
            </div>
          </div>
        )}

        {loaded && chains.length === 0 && (
          <div className="flex flex-col items-center text-center py-16 gap-4">
            <p className="text-sm text-muted">No blocks scheduled for today.</p>
            <Link href="/" className="text-[13.5px] font-medium text-foreground border-b border-foreground pb-px no-underline">Open Canvas →</Link>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {chains.map((chain, i) => (
            <ChainSlot
              key={chain.goal?.id ?? `chain-${i}`}
              chain={chain}
              preCompleted={completed}
              onMarkDone={markDone}
            />
          ))}
        </div>

      </div>
    </div>
  );
}
