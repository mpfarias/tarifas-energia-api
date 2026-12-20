// Coalesce scheduled and manual refreshes to avoid overlapping downloads.
export function coalesceRefresh(refresh) {
  let pending;
  return () => {
    if (!pending) {
      pending = Promise.resolve().then(refresh).finally(() => { pending = undefined; });
    }
    return pending;
  };
}

// Start immediately and retry periodically, even after an upstream error.
export function startCacheRefresh(refresh, {
  intervalMs = 60 * 60 * 1000,
  retryMs = 60 * 1000,
  scheduleRetry = setTimeout,
  cancelRetry = clearTimeout,
  onError = error => console.error('Cache refresh failed:', error.message),
  schedule = setInterval,
  cancel = clearInterval,
} = {}) {
  let retry, stopped = false;
  const run = () => {
    if (stopped) return Promise.resolve();
    if (retry !== undefined) { cancelRetry(retry); retry = undefined; }
    return Promise.resolve().then(refresh).catch(error => {
      onError(error);
      if (!stopped && retry === undefined) {
        retry = scheduleRetry(() => { retry = undefined; return run(); }, retryMs);
        retry?.unref?.();
      }
    });
  };
  const timer = schedule(run, intervalMs);
  timer?.unref?.();
  const initial = run();
  return { initial, stop: () => { stopped = true; cancel(timer); if (retry !== undefined) cancelRetry(retry); } };
}
