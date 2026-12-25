import { describe, expect, it, beforeEach } from 'vitest';
import {
  clearGeminiKey,
  getGeminiKey,
  isValidGeminiKeyFormat,
  maskGeminiKey,
  setGeminiKey,
  subscribeGeminiKey,
} from './byok';

describe('BYOK Gemini key storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('keeps keys separated by user account', () => {
    setGeminiKey('user-a', 'AIza-user-a-key-1234567890');
    setGeminiKey('user-b', 'AIza-user-b-key-1234567890');
    expect(getGeminiKey('user-a')).toBe('AIza-user-a-key-1234567890');
    expect(getGeminiKey('user-b')).toBe('AIza-user-b-key-1234567890');
    clearGeminiKey('user-a');
    expect(getGeminiKey('user-a')).toBe('');
    expect(getGeminiKey('user-b')).toBe('AIza-user-b-key-1234567890');
  });

  it('validates key format loosely and masks most of the key', () => {
    expect(isValidGeminiKeyFormat('AIza-valid-key-1234567890')).toBe(true);
    expect(isValidGeminiKeyFormat('short')).toBe(false);
    expect(isValidGeminiKeyFormat('has space inside key 1234567890')).toBe(false);
    expect(maskGeminiKey('AIza-valid-key-1234567890')).toBe('AIza••••••••7890');
  });

  it('notifies subscribers when a key changes', () => {
    let calls = 0;
    const unsubscribe = subscribeGeminiKey(() => {
      calls += 1;
    });
    setGeminiKey('user-a', 'AIza-user-a-key-1234567890');
    clearGeminiKey('user-a');
    unsubscribe();
    setGeminiKey('user-a', 'AIza-user-a-key-1234567890');
    expect(calls).toBe(2);
  });
});
