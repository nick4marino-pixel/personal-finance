import { useRegisterSW } from 'virtual:pwa-register/react';

/** Shows "A new version is ready" when an update has downloaded. Never reloads on its own. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (reg) setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    },
  });
  if (!needRefresh) return null;
  return (
    <div className="toast" role="status">
      <span>A new version is ready.</span>
      <button className="primary small" onClick={() => updateServiceWorker(true)}>Update</button>
      <button className="link small" onClick={() => setNeedRefresh(false)}>Later</button>
    </div>
  );
}
