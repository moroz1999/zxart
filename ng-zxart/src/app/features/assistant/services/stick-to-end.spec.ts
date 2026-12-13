import {describe, expect, it} from 'vitest';
import {isAtEnd} from './stick-to-end';

describe('isAtEnd', () => {
  it('holds when the reader sees the end of the conversation', () => {
    expect(isAtEnd({scrollTop: 600, scrollHeight: 1000, clientHeight: 400})).toBe(true);
  });

  it('holds a few pixels short of the end, where fractional scrolling stops', () => {
    expect(isAtEnd({scrollTop: 590, scrollHeight: 1000, clientHeight: 400})).toBe(true);
  });

  it('does not hold once the reader has scrolled up to read', () => {
    expect(isAtEnd({scrollTop: 300, scrollHeight: 1000, clientHeight: 400})).toBe(false);
  });
});
