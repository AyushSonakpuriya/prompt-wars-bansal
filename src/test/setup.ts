import '@testing-library/jest-dom/vitest';

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (typeof window !== 'undefined' && !window.ResizeObserver) {
  window.ResizeObserver = ResizeObserverMock;
}

if (typeof window !== 'undefined' && typeof window.localStorage?.getItem !== 'function') {
  const mem: Record<string, string> = {};
  const storageMock: Storage = {
    get length() {
      return Object.keys(mem).length;
    },
    clear() {
      for (const k of Object.keys(mem)) delete mem[k];
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : null;
    },
    key(index: number) {
      return Object.keys(mem)[index] ?? null;
    },
    removeItem(key: string) {
      delete mem[key];
    },
    setItem(key: string, value: string) {
      mem[key] = String(value);
    },
  };
  Object.defineProperty(window, 'localStorage', {
    value: storageMock,
    configurable: true,
    writable: true,
  });
}
