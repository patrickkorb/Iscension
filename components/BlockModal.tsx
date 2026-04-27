'use client';

import { useState, useEffect, useRef } from 'react';
import type { BlockData, Frequency, FrequencyType } from '@/types';

interface BlockModalProps {
  initial?: BlockData | null;
  /** True when creating a block chained after an existing one — locks type to 'action' */
  isChained?: boolean;
  onSave: (data: BlockData) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

const ACTION_COLORS = [
  '#f4a261', '#e76f51', '#e9c46a', '#2a9d8f',
  '#264653', '#8ecae6', '#a8dadc', '#c77dff',
  '#f72585', '#4cc9f0', '#b5e48c', '#ffb703',
];

const GOAL_COLORS = [
  '#1a1a2e', '#2d2d44', '#1e3a5f', '#4a1942',
  '#2c3e50', '#34495e', '#1b4332', '#3d405b',
  '#0d1b2a', '#1f2041', '#393e46', '#2b2d42',
];

const DAY_LABELS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export default function BlockModal({
  initial,
  isChained = false,
  onSave,
  onDelete,
  onClose,
}: BlockModalProps) {
  const isEdit = !!initial;

  const startType: 'goal' | 'action' = initial
    ? (initial.type ?? 'action')
    : (isChained ? 'action' : 'goal');

  const [type,      setType]      = useState<'goal' | 'action'>(startType);
  const [name,      setName]      = useState(initial?.name ?? '');
  const [color,     setColor]     = useState(
    initial?.color ?? (startType === 'goal' ? GOAL_COLORS[0] : ACTION_COLORS[0])
  );
  const [time,      setTime]      = useState(initial?.time ?? '');
  const [duration,  setDuration]  = useState<string>(
    initial?.duration !== undefined ? String(initial.duration) : ''
  );

  // Frequency state
  const [freqType,  setFreqType]  = useState<FrequencyType | undefined>(
    initial?.frequency?.type
  );
  const [freqDays,  setFreqDays]  = useState<number[]>(
    initial?.frequency?.days ?? []
  );
  const [freqTimes, setFreqTimes] = useState<number>(
    initial?.frequency?.times ?? 3
  );

  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => { nameRef.current?.focus(); }, []);

  const handleTypeChange = (t: 'goal' | 'action') => {
    setType(t);
    if (!isEdit) setColor(t === 'goal' ? GOAL_COLORS[0] : ACTION_COLORS[0]);
  };

  const toggleDay = (day: number) =>
    setFreqDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const frequency: Frequency | undefined =
      freqType === 'daily'
        ? { type: 'daily' }
        : freqType === 'specific' && freqDays.length > 0
        ? { type: 'specific', days: freqDays }
        : freqType === 'per_week'
        ? { type: 'per_week', times: freqTimes }
        : undefined;

    onSave({
      id:        initial?.id ?? crypto.randomUUID(),
      name:      name.trim(),
      color,
      type,
      time:      type === 'action' ? (time || undefined) : undefined,
      duration:  type === 'action' && duration !== '' ? Number(duration) : undefined,
      frequency: type === 'action' ? frequency : undefined,
    });
  };

  const showToggle = !isEdit && !isChained;
  const colors     = type === 'goal' ? GOAL_COLORS : ACTION_COLORS;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/20 backdrop-blur-sm flex items-center justify-center animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-[360px] max-w-[calc(100vw-40px)] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18),0_4px_16px_rgba(0,0,0,0.08)] animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-medium text-foreground tracking-tight m-0">
            {isEdit
              ? (type === 'goal' ? 'Edit goal' : 'Edit block')
              : (type === 'goal' ? 'New goal'  : 'New block')}
          </h2>
          <button
            className="flex items-center justify-center w-7 h-7 rounded-md text-[#888] hover:bg-[#f0f0f0] hover:text-foreground transition-colors cursor-pointer border-none bg-transparent"
            onClick={onClose}
            aria-label="Close"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M2 2l12 12M14 2L2 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* ── Goal / Action toggle ── */}
        {showToggle && (
          <div className="flex gap-1 p-1 rounded-xl mb-5" style={{ background: '#f2f1ee' }}>
            {(['goal', 'action'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeChange(t)}
                className="flex-1 py-[7px] text-[13px] rounded-[10px] transition-all cursor-pointer border-none font-sans"
                style={{
                  background: type === t ? '#fff' : 'transparent',
                  color:      type === t ? '#111' : '#888',
                  fontWeight: type === t ? 500 : 400,
                  boxShadow:  type === t ? '0 1px 4px rgba(0,0,0,0.10)' : 'none',
                }}
              >
                {t === 'goal' ? 'Goal' : 'Action'}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* ── Name ── */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-foreground tracking-widest uppercase">
              Name
            </label>
            <input
              ref={nameRef}
              className="w-full px-3 py-2 bg-[#f7f7f7] border-[1.5px] border-transparent rounded-lg text-sm text-foreground outline-none focus:bg-white focus:border-foreground transition-colors placeholder:text-[#bbb]"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={type === 'goal' ? 'Good Body, Morning Person…' : 'Block name…'}
              required
            />
          </div>

          {/* ── Color ── */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-foreground tracking-widest uppercase">
              Color
            </label>
            <div className="flex flex-wrap gap-[7px] items-center">
              {colors.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={c}
                  style={{ backgroundColor: c }}
                  className={`w-[26px] h-[26px] rounded-md border-2 cursor-pointer transition-transform hover:scale-110 ${
                    color === c ? 'border-foreground scale-110' : 'border-transparent'
                  }`}
                />
              ))}
              <div className="relative w-[26px] h-[26px]">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="absolute inset-0 opacity-0 w-full h-full cursor-pointer border-none p-0"
                  aria-label="Custom color"
                />
                <div
                  className="w-[26px] h-[26px] rounded-md border-2 border-dashed border-[#ccc] pointer-events-none flex items-center justify-center text-[13px] text-black/30 font-medium"
                  style={{ backgroundColor: colors.includes(color) ? 'transparent' : color }}
                >
                  {colors.includes(color) ? '+' : ''}
                </div>
              </div>
            </div>
          </div>

          {/* ── Action-only fields ── */}
          {type === 'action' && (
            <>
              {/* Time + Duration */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-medium text-foreground tracking-widest uppercase">
                    Time{' '}
                    <span className="text-[#aaa] normal-case tracking-normal font-normal text-[11px]">opt.</span>
                  </label>
                  <input
                    type="time"
                    className="w-full px-3 py-2 bg-[#f7f7f7] border-[1.5px] border-transparent rounded-lg text-sm text-foreground outline-none focus:bg-white focus:border-foreground transition-colors"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-medium text-foreground tracking-widest uppercase">
                    Duration{' '}
                    <span className="text-[#aaa] normal-case tracking-normal font-normal text-[11px]">min</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="9999"
                    className="w-full px-3 py-2 bg-[#f7f7f7] border-[1.5px] border-transparent rounded-lg text-sm text-foreground outline-none focus:bg-white focus:border-foreground transition-colors placeholder:text-[#bbb]"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="—"
                  />
                </div>
              </div>

              {/* ── Frequency ── */}
              <div className="flex flex-col gap-2.5">
                <label className="text-[11px] font-medium text-foreground tracking-widest uppercase">
                  Frequency{' '}
                  <span className="text-[#aaa] normal-case tracking-normal font-normal text-[11px]">opt.</span>
                </label>

                {/* Type pills */}
                <div className="flex gap-1.5">
                  {([
                    { value: 'daily',    label: 'Daily'    },
                    { value: 'specific', label: 'Specific' },
                    { value: 'per_week', label: '×/week'   },
                  ] as { value: FrequencyType; label: string }[]).map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setFreqType(freqType === value ? undefined : value)}
                      className="px-3 py-1.5 text-[12px] rounded-lg transition-all cursor-pointer font-sans border"
                      style={{
                        background:  freqType === value ? '#111' : 'transparent',
                        color:       freqType === value ? '#fff' : '#666',
                        borderColor: freqType === value ? '#111' : '#e0e0e0',
                        fontWeight:  freqType === value ? 500 : 400,
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Specific days */}
                {freqType === 'specific' && (
                  <div className="flex gap-1">
                    {DAY_LABELS.map((label, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => toggleDay(i)}
                        className="flex-1 h-8 text-[11px] font-medium rounded-lg transition-all cursor-pointer border font-sans"
                        style={{
                          background:  freqDays.includes(i) ? '#111' : 'transparent',
                          color:       freqDays.includes(i) ? '#fff' : '#666',
                          borderColor: freqDays.includes(i) ? '#111' : '#e0e0e0',
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}

                {/* ×/week stepper */}
                {freqType === 'per_week' && (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setFreqTimes((t) => Math.max(1, t - 1))}
                      className="w-8 h-8 rounded-lg border border-[#e0e0e0] text-[#666] hover:border-[#999] transition-all cursor-pointer font-sans text-base flex items-center justify-center bg-transparent"
                    >
                      −
                    </button>
                    <span className="text-[15px] font-semibold text-foreground w-6 text-center tabular-nums">
                      {freqTimes}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFreqTimes((t) => Math.min(7, t + 1))}
                      className="w-8 h-8 rounded-lg border border-[#e0e0e0] text-[#666] hover:border-[#999] transition-all cursor-pointer font-sans text-base flex items-center justify-center bg-transparent"
                    >
                      +
                    </button>
                    <span className="text-[12px] text-[#888]">times / week</span>
                  </div>
                )}
              </div>
            </>
          )}

          {/* ── Actions ── */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#f0f0f0]">
            {isEdit && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(initial!.id)}
                className="mr-auto bg-transparent text-[#e53e3e] border-[1.5px] border-[#fecaca] rounded-lg px-3 py-2 text-[13px] cursor-pointer hover:bg-[#fff5f5] hover:border-[#f87171] transition-colors font-sans"
              >
                Delete
              </button>
            )}
            <button
              type="submit"
              className="bg-foreground text-white border-none rounded-lg px-[18px] py-2 text-[13px] cursor-pointer hover:bg-[#2a2a2a] hover:-translate-y-px transition-all font-sans"
            >
              {isEdit ? 'Save' : type === 'goal' ? 'Create goal' : 'Add block'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
