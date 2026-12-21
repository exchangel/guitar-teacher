import { describe, expect, it } from 'vitest';
import { isMainKey, type KeyContext } from './keys';

const free: KeyContext = { typing: false, onControl: false, owned: false, modified: false };

describe('isMainKey', () => {
  it('takes Space, Enter and a pedal, nothing else', () => {
    expect(['Space', 'Enter', 'PageDown'].every((k) => isMainKey(k, free))).toBe(true);
    expect(isMainKey('KeyN', free)).toBe(false);
  });

  it('leaves keys to text fields, shortcuts and tapping', () => {
    expect(isMainKey('Space', { ...free, typing: true })).toBe(false);
    expect(isMainKey('Enter', { ...free, modified: true })).toBe(false);
    expect(isMainKey('Space', { ...free, owned: true })).toBe(false);
  });

  it('lets a button reached with Tab keep Space and Enter, but not the pedal', () => {
    expect(isMainKey('Space', { ...free, onControl: true })).toBe(false);
    expect(isMainKey('PageDown', { ...free, onControl: true })).toBe(true);
  });
});
