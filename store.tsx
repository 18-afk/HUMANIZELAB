import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { getStatus, type AIStatus } from './lib/api';
import { profileToPrompt, type StyleProfile } from './engine/style';

export interface HistoryEntry { id: string; at: string; tool: string; action: string; before: string; after: string }
interface Toast { id: number; kind: 'ok' | 'error' | 'info'; text: string }

interface Ctx {
  status: AIStatus | null;
  refreshStatus: () => void;
  profile: StyleProfile | null;
  setProfile: (p: StyleProfile | null) => void;
  useProfile: boolean;
  setUseProfile: (v: boolean) => void;
  profilePrompt: string;
  history: HistoryEntry[];
  addHistory: (e: Omit<HistoryEntry, 'id' | 'at'>) => void;
  clearHistory: () => void;
  toasts: Toast[];
  toast: (text: string, kind?: Toast['kind']) => void;
  shared: string;
  setShared: (t: string) => void;
}

const AppCtx = createContext<Ctx | null>(null);

export function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(`hl:${key}`);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(`hl:${key}`, JSON.stringify(value));
  } catch {
    /* almacenamiento no disponible */
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AIStatus | null>(null);
  const [profile, setProfileState] = useState<StyleProfile | null>(() => load('profile', null));
  const [useProfile, setUseProfileState] = useState<boolean>(() => load('useProfile', true));
  const [history, setHistory] = useState<HistoryEntry[]>(() => load('history', []));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [shared, setShared] = useState('');
  const n = useRef(0);

  const refreshStatus = useCallback(() => { getStatus().then(setStatus); }, []);
  useEffect(refreshStatus, [refreshStatus]);

  const toast = useCallback((text: string, kind: Toast['kind'] = 'ok') => {
    const id = ++n.current;
    setToasts((t) => [...t, { id, kind, text }].slice(-3));
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 7000 : 3500);
  }, []);

  const addHistory = useCallback((e: Omit<HistoryEntry, 'id' | 'at'>) => {
    setHistory((h) => {
      const next = [{ ...e, id: crypto.randomUUID?.() || String(Date.now()), at: new Date().toISOString() }, ...h].slice(0, 40);
      save('history', next);
      return next;
    });
  }, []);

  const value = useMemo<Ctx>(() => ({
    status, refreshStatus,
    profile,
    setProfile: (p) => { setProfileState(p); save('profile', p); },
    useProfile,
    setUseProfile: (v) => { setUseProfileState(v); save('useProfile', v); },
    profilePrompt: useProfile ? profileToPrompt(profile) : '',
    history, addHistory,
    clearHistory: () => { setHistory([]); save('history', []); },
    toasts, toast, shared, setShared,
  }), [status, refreshStatus, profile, useProfile, history, addHistory, toasts, toast, shared]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp fuera de AppProvider');
  return c;
}

/** Texto con historial de versiones (deshacer/rehacer) y borrador guardado automáticamente. */
export function useDraft(key: string, initial = '') {
  const [stack, setStack] = useState<string[]>(() => [load<string>(`draft:${key}`, initial)]);
  const [pos, setPos] = useState(0);
  const text = stack[pos];
  const timer = useRef<number>();
  useEffect(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => save(`draft:${key}`, text), 400);
  }, [key, text]);
  /** Edición del usuario (tecleo): reemplaza la versión actual. */
  const type = (t: string) => setStack((s) => { const c = s.slice(0, pos + 1); c[pos] = t; return c; });
  /** Cambio significativo: crea una nueva versión que se puede deshacer. */
  const commit = (t: string) => {
    setStack((s) => [...s.slice(0, pos + 1), t].slice(-50));
    setPos((p) => Math.min(p + 1, 49));
  };
  return {
    text, type, commit,
    canUndo: pos > 0,
    canRedo: pos < stack.length - 1,
    undo: () => setPos((p) => Math.max(0, p - 1)),
    redo: () => setPos((p) => Math.min(stack.length - 1, p + 1)),
    original: stack[0],
  };
}
