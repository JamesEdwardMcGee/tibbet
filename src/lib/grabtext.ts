export type OcrProgress = { status: string; progress: number };

export const OCR_ASSETS = {
  worker: '/ocr/worker.min.js',
  core: '/ocr/tesseract-core-simd-lstm.wasm.js',
  langPath: '/ocr',
  language: '/ocr/eng.traineddata.gz',
} as const;

export function looksLikeImageFile(file: { type?: string; name?: string }): boolean {
  const type = file.type ?? '';
  const name = file.name ?? '';
  return type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(name);
}

/** Pick a sensible pixel size for the reader: shrink huge screenshots, gently enlarge tiny ones. */
export function ocrScale(width: number, height: number): number {
  const maxSide = Math.max(width, height);
  if (!Number.isFinite(maxSide) || maxSide <= 0) return 1;
  if (maxSide > 2400) return 2400 / maxSide;
  if (maxSide < 1000) return Math.min(2, 1400 / maxSide);
  return 1;
}

/** Tidy the raw text the reader returns before it is shown to the person. */
export function normalizeOcrText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/\f/g, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export type OcrStage = 'loading' | 'reading';
export type OcrStatusInfo = { stage: OcrStage; label: string; progress: number };

/** Turn engine status messages into plain words with one overall progress value from 0 to 1. */
export function describeOcrProgress(status: string, progress: number): OcrStatusInfo {
  const value = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  switch (status) {
    case 'loading tesseract core':
      return { stage: 'loading', label: 'Loading the text reader…', progress: value * 0.25 };
    case 'initializing tesseract':
      return { stage: 'loading', label: 'Starting the text reader…', progress: 0.25 + value * 0.15 };
    case 'loading language traineddata':
      return { stage: 'loading', label: 'Loading English words…', progress: 0.4 + value * 0.3 };
    case 'initializing api':
      return { stage: 'loading', label: 'Getting ready to read…', progress: 0.7 + value * 0.1 };
    case 'recognizing text':
      return { stage: 'reading', label: 'Reading the words…', progress: 0.8 + value * 0.2 };
    default:
      return { stage: 'loading', label: 'Getting the text reader ready…', progress: 0.05 + value * 0.7 };
  }
}

export type OcrConfidence = { label: string; low: boolean };

export function describeConfidence(confidence: number): OcrConfidence {
  if (!Number.isFinite(confidence) || confidence <= 0) return { label: 'Confidence unknown', low: false };
  if (confidence >= 85) return { label: `High confidence · ${Math.round(confidence)}%`, low: false };
  if (confidence >= 65) return { label: `Good confidence · ${Math.round(confidence)}%`, low: false };
  return { label: `Low confidence · ${Math.round(confidence)}%`, low: true };
}

export function describeOcrFailure(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (/timeout/i.test(message)) {
    return 'The text reader took too long to start. Check your connection and try again.';
  }
  if (/network|fetch|load|failed/i.test(message)) {
    return 'The text reader could not load. Connect to the internet once so Tibbet can save the reader, then try again.';
  }
  return 'Could not read that image. Try a sharper PNG or JPEG screenshot with clear text.';
}

export function countOcrWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}
