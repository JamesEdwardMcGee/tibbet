import { describe, expect, it } from 'vitest';
import { SAMPLE_READ, splitIntoChunks } from './speech';

describe('splitIntoChunks', () => {
  it('returns nothing for blank text', () => {
    expect(splitIntoChunks('   \n  ')).toEqual([]);
  });

  it('keeps short text in one chunk', () => {
    const chunks = splitIntoChunks('Hello there. How are you?');
    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toBe('Hello there. How are you?');
    expect(chunks[0].start).toBe(0);
  });

  it('splits the sample into chunks under the limit', () => {
    const chunks = splitIntoChunks(SAMPLE_READ, 120);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.text.length).toBeLessThanOrEqual(120);
      expect(SAMPLE_READ.slice(chunk.start, chunk.end)).toBe(chunk.text);
    }
  });

  it('reassembles to the original text', () => {
    const text = 'First sentence here. Second sentence follows! A third one? And a fourth.';
    const chunks = splitIntoChunks(text, 36);
    expect(chunks.map((chunk) => chunk.text).join('')).toBe(text);
  });

  it('splits a very long word without losing characters', () => {
    const text = 'a'.repeat(250);
    const chunks = splitIntoChunks(text, 100);
    expect(chunks.map((chunk) => chunk.text).join('')).toBe(text);
    expect(chunks.every((chunk) => chunk.text.length <= 100)).toBe(true);
  });

  it('keeps offsets aligned after line breaks', () => {
    const text = 'Line one.\n\nLine two is here.';
    const chunks = splitIntoChunks(text, 20);
    for (const chunk of chunks) {
      expect(text.slice(chunk.start, chunk.end)).toBe(chunk.text);
    }
    expect(chunks[chunks.length - 1].end).toBe(text.length);
  });
});
