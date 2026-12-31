import { readJSON, writeJSON } from '@/lib/storage';

export type HistoryItem = {
  id: string;
  command: string;
  result: string;
  ok: boolean;
  at: number;
};

const KEY = 'agent-history';
const MAX_ITEMS = 50;

export async function loadHistory(): Promise<HistoryItem[]> {
  return readJSON<HistoryItem[]>(KEY, []);
}

export async function addHistory(item: Omit<HistoryItem, 'id' | 'at'>): Promise<HistoryItem[]> {
  const current = await loadHistory();
  const entry: HistoryItem = {
    ...item,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at: Date.now(),
  };
  const next = [entry, ...current].slice(0, MAX_ITEMS);
  await writeJSON(KEY, next);
  return next;
}

export async function clearHistory(): Promise<void> {
  await writeJSON(KEY, []);
}
