import { expect, afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';

// Extend Vitest's expect with jest-dom matchers
expect.extend(matchers);

// Cleanup after each test
afterEach(() => {
  cleanup();
});

// Mock chrome API
global.chrome = {
  runtime: {
    sendMessage: vi.fn(),
    onMessage: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
    getURL: vi.fn((path) => `chrome-extension://mock-id/${path}`),
  },
  storage: {
    local: {
      get: vi.fn((_key: string, callback?: (result: any) => void) => {
        if (callback) callback({});
        return Promise.resolve({});
      }),
      set: vi.fn((_data: any, callback?: () => void) => {
        if (callback) callback();
        return Promise.resolve();
      }),
      remove: vi.fn((_key: string, callback?: () => void) => {
        if (callback) callback();
        return Promise.resolve();
      }),
    },
  },
  sidePanel: {
    open: vi.fn(),
  },
} as any;
