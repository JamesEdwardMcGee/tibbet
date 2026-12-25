import { describe, expect, it } from 'vitest';
import {
  countOcrWords,
  describeConfidence,
  describeOcrFailure,
  describeOcrProgress,
  looksLikeImageFile,
  normalizeOcrText,
  ocrScale,
} from './grabtext';

describe('image checks and sizing', () => {
  it('accepts image files by type or by name', () => {
    expect(looksLikeImageFile({ type: 'image/png', name: 'shot.png' })).toBe(true);
    expect(looksLikeImageFile({ type: '', name: 'shot.JPG' })).toBe(true);
    expect(looksLikeImageFile({ type: 'application/pdf', name: 'notes.pdf' })).toBe(false);
    expect(looksLikeImageFile({ type: '', name: 'notes.txt' })).toBe(false);
  });

  it('shrinks huge screenshots, enlarges tiny ones, and leaves normal ones alone', () => {
    expect(ocrScale(4800, 3000)).toBeCloseTo(0.5);
    expect(ocrScale(500, 400)).toBe(2);
    expect(ocrScale(700, 500)).toBe(2);
    expect(ocrScale(1600, 900)).toBe(1);
    expect(ocrScale(900, 600)).toBeCloseTo(1400 / 900);
    expect(ocrScale(0, 0)).toBe(1);
  });
});

describe('OCR text clean-up', () => {
  it('removes page breaks, trailing spaces, and extra blank lines', () => {
    expect(normalizeOcrText('  Hello   \r\nworld\t\r\n\r\n\r\n\r\nNext page\f  ')).toBe('Hello\nworld\n\nNext page');
  });

  it('returns an empty string for blank output', () => {
    expect(normalizeOcrText(' \n\f\n ')).toBe('');
  });

  it('counts words from the edited text', () => {
    expect(countOcrWords('')).toBe(0);
    expect(countOcrWords('  one  two\nthree  ')).toBe(3);
  });
});

describe('progress and confidence wording', () => {
  it('maps engine stages onto one steady progress range', () => {
    expect(describeOcrProgress('loading tesseract core', 0.5)).toEqual({
      stage: 'loading',
      label: 'Loading the text reader…',
      progress: 0.125,
    });
    expect(describeOcrProgress('loading language traineddata', 1)).toEqual({
      stage: 'loading',
      label: 'Loading English words…',
      progress: 0.7,
    });
    expect(describeOcrProgress('recognizing text', 0.5)).toEqual({
      stage: 'reading',
      label: 'Reading the words…',
      progress: 0.9,
    });
    expect(describeOcrProgress('something new', 4).progress).toBeLessThanOrEqual(0.75);
    expect(describeOcrProgress('recognizing text', Number.NaN).progress).toBe(0.8);
  });

  it('labels confidence and flags low results', () => {
    expect(describeConfidence(93)).toEqual({ label: 'High confidence · 93%', low: false });
    expect(describeConfidence(72.4)).toEqual({ label: 'Good confidence · 72%', low: false });
    expect(describeConfidence(41).low).toBe(true);
    expect(describeConfidence(0).label).toBe('Confidence unknown');
    expect(describeConfidence(Number.NaN).low).toBe(false);
  });

  it('gives plain-language failure messages', () => {
    expect(describeOcrFailure(new Error('OCR_LOAD_TIMEOUT'))).toContain('too long');
    expect(describeOcrFailure(new Error('NetworkError when attempting to fetch resource'))).toContain('Connect');
    expect(describeOcrFailure(new Error('Failed to load TesseractCore'))).toContain('Connect');
    expect(describeOcrFailure(new Error('unexpected'))).toContain('Could not read');
    expect(describeOcrFailure('plain text')).toContain('Could not read');
  });
});
