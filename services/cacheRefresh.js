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
  onError = error => console.error('Cache refresh failed:', error.message),
  schedule = setInterval,
  cancel = clearInterval,
} = {}) {
  const run = () => Promise.resolve().then(refresh).catch(onError);
  const timer = schedule(run, intervalMs);
  timer?.unref?.();
  const initial = run();
  return { initial, stop: () => cancel(timer) };
}
