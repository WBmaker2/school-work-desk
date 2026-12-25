const KEY_PREFIX = 'school-work-desk:gemini-api-key:';
const GUEST_SCOPE = 'guest';
const listeners = new Set<() => void>();

function storageKey(uid?: string | null): string {
  const scope = typeof uid === 'string' && uid.trim() ? uid.trim() : GUEST_SCOPE;
  return `${KEY_PREFIX}${scope}`;
}

function notify(): void {
  for (const listener of listeners) listener();
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key?.startsWith(KEY_PREFIX)) notify();
  });
}

export function subscribeGeminiKey(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getGeminiKey(uid?: string | null): string {
  try {
    return localStorage.getItem(storageKey(uid))?.trim() ?? '';
  } catch {
    return '';
  }
}

export function setGeminiKey(uid: string | null | undefined, rawKey: string): string {
  const key = rawKey.trim();
  if (!key) {
    clearGeminiKey(uid);
    return '';
  }
  try {
    localStorage.setItem(storageKey(uid), key);
  } catch {
    // 저장소를 쓸 수 없으면 이번 세션에서는 연결되지 않는다.
  }
  notify();
  return key;
}

export function clearGeminiKey(uid?: string | null): void {
  try {
    localStorage.removeItem(storageKey(uid));
  } catch {
    // 이미 없거나 저장소를 쓸 수 없는 경우 무시한다.
  }
  notify();
}

export function isValidGeminiKeyFormat(rawKey: string): boolean {
  const key = rawKey.trim();
  return key.length >= 20 && key.length <= 300 && !/\s/.test(key);
}

export function maskGeminiKey(rawKey: string): string {
  const key = rawKey.trim();
  if (!key) return '';
  if (key.length <= 10) return `${key.slice(0, 2)}••••••`;
  return `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
}
