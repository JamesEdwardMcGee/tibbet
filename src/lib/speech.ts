export type SpeechChunk = { text: string; start: number; end: number };

export const SAMPLE_READ = `Small tools are easy to overlook. A timer you can turn by hand. A button that tidies a messy paragraph. A soft chime that says: that is enough for now.

None of them asks for an account. None of them wants your attention for longer than it takes to do one small thing well. That is the whole idea behind Tibbet: tiny helpers, close at hand, ready when you are.`;

const SEGMENT = /[^.!?\n]*[.!?]+["')\]]*\s*|[^.!?\n]+\s*|\n+\s*/g;

/** Split text into short pieces so browsers do not cut off a long utterance. */
export function splitIntoChunks(text: string, maxLength = 170): SpeechChunk[] {
  if (!text.trim()) return [];

  const pieces: { start: number; end: number }[] = [];
  SEGMENT.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = SEGMENT.exec(text)) !== null) {
    if (match[0].length === 0) {
      SEGMENT.lastIndex += 1;
      continue;
    }
    const start = match.index;
    const end = start + match[0].length;

    if (end - start <= maxLength) {
      pieces.push({ start, end });
      continue;
    }

    let cursor = start;
    while (cursor < end) {
      let limit = Math.min(end, cursor + maxLength);
      if (limit < end) {
        const space = text.lastIndexOf(' ', limit);
        if (space > cursor + Math.floor(maxLength * 0.4)) limit = space + 1;
      }
      if (limit <= cursor) limit = Math.min(end, cursor + 1);
      pieces.push({ start: cursor, end: limit });
      cursor = limit;
    }
  }

  if (pieces.length === 0) return [{ start: 0, end: text.length, text }];

  const chunks: SpeechChunk[] = [];
  let chunkStart = pieces[0].start;
  let chunkEnd = pieces[0].end;

  for (let index = 1; index < pieces.length; index += 1) {
    const piece = pieces[index];
    if (piece.end - chunkStart <= maxLength) {
      chunkEnd = piece.end;
    } else {
      chunks.push({ start: chunkStart, end: chunkEnd, text: text.slice(chunkStart, chunkEnd) });
      chunkStart = piece.start;
      chunkEnd = piece.end;
    }
  }
  chunks.push({ start: chunkStart, end: chunkEnd, text: text.slice(chunkStart, chunkEnd) });
  return chunks;
}

/** Favour English, on-device voices, and the system default. */
export function scoreVoice(voice: SpeechSynthesisVoice): number {
  let score = 0;
  if (voice.lang.toLowerCase().startsWith('en')) score += 4;
  if (voice.localService) score += 2;
  if (voice.default) score += 1;
  if (/natural|neural|premium|enhanced/i.test(voice.name)) score += 2;
  return score;
}

export function sortVoices(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  return [...voices].sort((a, b) => {
    const aEnglish = a.lang.toLowerCase().startsWith('en') ? 0 : 1;
    const bEnglish = b.lang.toLowerCase().startsWith('en') ? 0 : 1;
    if (aEnglish !== bEnglish) return aEnglish - bEnglish;
    if (a.lang !== b.lang) return a.lang.localeCompare(b.lang);
    return a.name.localeCompare(b.name);
  });
}
