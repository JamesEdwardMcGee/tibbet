import { describe, expect, it } from 'vitest';
import { cleanText, DEFAULT_CLEAN_OPTIONS, SAMPLE_MESSY, type CleanOptions } from './clean';

const noOptions: CleanOptions = {
  smartQuotes: false,
  dashes: false,
  hiddenChars: false,
  tidySpaces: false,
  stripListMarkers: false,
  removeEmptyLines: false,
};

describe('cleanText', () => {
  it('returns an empty result for empty input', () => {
    const result = cleanText('');
    expect(result.text).toBe('');
    expect(result.fixes).toBe(0);
    expect(result.wordCount).toBe(0);
    expect(result.lineCount).toBe(0);
  });

  it('leaves text alone when every option is off', () => {
    const input = '“Hello” — world  \n\n  next';
    expect(cleanText(input, noOptions).text).toBe(input);
  });

  it('straightens curly quotes and apostrophes', () => {
    const result = cleanText('“It’s fine,” she said.', { ...noOptions, smartQuotes: true });
    expect(result.text).toBe('"It\'s fine," she said.');
    expect(result.fixes).toBe(3);
  });

  it('turns em dashes, en dashes and ellipses into plain text', () => {
    const result = cleanText('Wait—what? 10–20… really', { ...noOptions, dashes: true });
    expect(result.text).toBe('Wait - what? 10-20... really');
    expect(result.fixes).toBe(3);
  });

  it('removes hidden characters and normalises odd spaces', () => {
    const result = cleanText('zero\u200Bwidth\u00A0gap\u00ADs', { ...noOptions, hiddenChars: true });
    expect(result.text).toBe('zerowidth gaps');
    expect(result.fixes).toBe(3);
  });

  it('tidies extra spaces and trims lines but keeps paragraphs', () => {
    const result = cleanText('  one   two  \n\n\n\n  three\tfour ', { ...noOptions, tidySpaces: true });
    expect(result.text).toBe('one two\n\nthree four');
    expect(result.fixes).toBeGreaterThan(0);
  });

  it('strips bullets and numbered list markers only when asked', () => {
    const input = '• first\n* second\n1. third\n2) fourth\n- fifth';
    expect(cleanText(input, { ...noOptions, stripListMarkers: true }).text).toBe(
      'first\nsecond\nthird\nfourth\nfifth',
    );
    expect(cleanText(input, noOptions).text).toBe(input);
  });

  it('removes empty lines and leading or trailing blank lines', () => {
    const result = cleanText('\n\nalpha\n\n\nbeta\n\n', { ...noOptions, removeEmptyLines: true });
    expect(result.text).toBe('alpha\nbeta');
  });

  it('cleans the built-in sample with default options', () => {
    const result = cleanText(SAMPLE_MESSY);
    expect(result.text).not.toMatch(/[\u2018\u2019\u201C\u201D\u2014\u2013\u2026\u200B\u00A0]/);
    expect(result.text).toContain('"Here\'s the thing..." she said - it\'s not hard.');
    expect(result.text).toContain('• First item');
    expect(result.text).toContain('Contact: alex@example.com');
    expect(result.fixes).toBeGreaterThan(8);
    expect(result.wordCount).toBeGreaterThan(15);
  });

  it('is idempotent with default options', () => {
    const once = cleanText(SAMPLE_MESSY, { ...DEFAULT_CLEAN_OPTIONS, stripListMarkers: true });
    const twice = cleanText(once.text, { ...DEFAULT_CLEAN_OPTIONS, stripListMarkers: true });
    expect(twice.text).toBe(once.text);
    expect(twice.fixes).toBe(0);
  });

  it('normalises Windows and old Mac line endings', () => {
    const result = cleanText('a\r\nb\rc', noOptions);
    expect(result.text).toBe('a\nb\nc');
  });
});
