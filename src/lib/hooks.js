import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

/** Loads a GET endpoint, and again every `every` ms and whenever the person comes back to the tab. */
export function useLoad(path, { token, every } = {}) {
  const [state, setState] = useState({ data: null, error: null });
  const current = useRef(0);
  const reload = useCallback(async () => {
    const call = ++current.current;
    try {
      const data = await api(path, { token });
      if (call === current.current) setState({ data, error: null });
    } catch (error) {
      if (call === current.current) setState((s) => ({ ...s, error }));
    }
  }, [path, token]);

  useEffect(() => {
    setState({ data: null, error: null });
    reload();
    const onShow = () => document.visibilityState === 'visible' && reload();
    document.addEventListener('visibilitychange', onShow);
    const timer = every && setInterval(onShow, every);
    return () => {
      current.current++;
      document.removeEventListener('visibilitychange', onShow);
      clearInterval(timer);
    };
  }, [reload, every]);

  return { ...state, reload };
}

/** Runs one action at a time and keeps its busy, error and success messages. */
export function useAction() {
  const [state, setState] = useState({ busy: '', err: '', msg: '' });
  const running = useRef(false);
  const run = useCallback(async (label, fn) => {
    if (running.current) return;
    running.current = true;
    setState({ busy: label, err: '', msg: '' });
    try {
      const msg = await fn();
      setState({ busy: '', err: '', msg: typeof msg === 'string' ? msg : '' });
    } catch (e) {
      setState({ busy: '', err: e.message, msg: '' });
    } finally {
      running.current = false;
    }
  }, []);
  const fail = useCallback((err) => setState({ busy: '', err, msg: '' }), []);
  return { ...state, run, fail };
}
