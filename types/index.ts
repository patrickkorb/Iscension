export type FrequencyType = 'daily' | 'specific' | 'per_week';

export interface Frequency {
  type: FrequencyType;
  days?: number[];  // 0=Mon … 6=Sun  (used when type='specific')
  times?: number;   // 1–7             (used when type='per_week')
}

export interface BlockData {
  id: string;
  name: string;
  color: string;
  type?: 'goal' | 'action';
  time?: string;
  duration?: number;
  frequency?: Frequency;
}

export interface BlockNodeData extends Record<string, unknown> {
  id: string;
  name: string;
  color: string;
  type?: 'goal' | 'action';
  time?: string;
  duration?: number;
  frequency?: Frequency;
  onEdit: (id: string) => void;
  onAddNext: (id: string) => void;
  hasNext: boolean;
  isSnapTarget?: boolean;
}

export interface PersistedNode {
  id: string;
  position: { x: number; y: number };
  data: BlockData;
}

export interface PersistedEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}
