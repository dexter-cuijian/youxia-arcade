export const libraryProgressKey = 'arcade-catalog-v1';
const launchPrefix = libraryProgressKey + ':recent:';

export function isGameLaunchStorageKey(key) {
  return Boolean(key?.startsWith(launchPrefix));
}

export function readGameLaunch(id) {
  try {
    const saved = localStorage.getItem(launchPrefix + id);
    if (!saved?.trim()) return undefined;
    const at = Number(saved);
    if (Number.isFinite(new Date(at).getTime())) return at;
  } catch {}
  return undefined;
}

export function recordGameLaunch(id) {
  const at = Math.max(Date.now(), readGameLaunch(id) ?? -Infinity);
  try { localStorage.setItem(launchPrefix + id, String(at)); } catch {}
  return at;
}

export function isGameLaunchClick(event) {
  const link = event.currentTarget;
  return !event.defaultPrevented && !event.altKey && link.hasAttribute('href') && !link.hasAttribute('download') &&
    (event.type === 'auxclick' ? event.button === 1 : event.button === 0);
}
