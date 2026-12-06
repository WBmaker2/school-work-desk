import '@testing-library/jest-dom/vitest';

if (!globalThis.crypto?.randomUUID) {
  // jsdom in some Node versions lacks randomUUID; tests only need uniqueness.
  Object.defineProperty(globalThis.crypto, 'randomUUID', {
    value: () => `${Math.random().toString(16).slice(2)}-${Date.now().toString(16)}`,
    configurable: true,
  });
}
