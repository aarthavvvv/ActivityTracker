import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState as RNAppState } from 'react-native';
import { AppState, initialState, materialize, todayStr, widgetSnapshot } from './logic';
import { setWidgetSnapshot } from '../modules/tempo-widget-bridge';
import { loadState, saveState } from './storage';

type Store = {
  state: AppState;
  today: string;
  update: (fn: (s: AppState) => AppState) => void;
  replace: (s: AppState) => void;
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [today, setToday] = useState(todayStr());
  const [state, setState] = useState<AppState>(() => {
    const t = todayStr();
    return materialize(loadState() ?? initialState(t), t);
  });

  // Save on every change (and on first load, so a fresh install is persisted immediately).
  useEffect(() => {
    try {
      saveState(state);
    } catch (e) {
      console.warn('Save failed', e);
    }
  }, [state]);

  // Refresh the iOS widgets shortly after changes settle (and when the day rolls over).
  useEffect(() => {
    const id = setTimeout(() => setWidgetSnapshot(JSON.stringify(widgetSnapshot(state, today))), 1200);
    return () => clearTimeout(id);
  }, [state, today]);

  // Keep "today" correct when the app comes back from the background or crosses midnight.
  useEffect(() => {
    const refresh = () => {
      const t = todayStr();
      setToday((old) => (old === t ? old : t));
      setState((s) => materialize(s, t));
    };
    const sub = RNAppState.addEventListener('change', (st) => st === 'active' && refresh());
    const timer = setInterval(refresh, 60_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  const update = useCallback((fn: (s: AppState) => AppState) => {
    setState((s) => fn(materialize(s, todayStr())));
  }, []);
  const replace = useCallback((s: AppState) => setState(materialize(s, todayStr())), []);

  return <Ctx.Provider value={{ state, today, update, replace }}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside provider');
  return v;
}
