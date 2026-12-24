export type DictateLanguage = { code: string; label: string };

export const DICTATE_LANGUAGES: DictateLanguage[] = [
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-AU', label: 'English (Australia)' },
  { code: 'en-IN', label: 'English (India)' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'it-IT', label: 'Italian' },
  { code: 'pt-BR', label: 'Portuguese (Brazil)' },
  { code: 'nl-NL', label: 'Dutch' },
];

export const DICTATE_COMMANDS: { say: string; does: string; label: string }[] = [
  { say: 'insert period', does: '.', label: 'Period' },
  { say: 'insert comma', does: ',', label: 'Comma' },
  { say: 'insert question mark', does: '?', label: 'Question mark' },
  { say: 'insert exclamation mark', does: '!', label: 'Exclamation mark' },
  { say: 'insert colon', does: ':', label: 'Colon' },
  { say: 'insert semicolon', does: ';', label: 'Semicolon' },
  { say: 'insert new line', does: 'Line break', label: 'Line break' },
  { say: 'insert new paragraph', does: 'Blank line', label: 'Blank line' },
];

const COMMAND_VALUES: Record<string, string> = {
  'new paragraph': '\n\n',
  'new line': '\n',
  'full stop': '.',
  period: '.',
  comma: ',',
  'question mark': '?',
  'exclamation mark': '!',
  'exclamation point': '!',
  colon: ':',
  semicolon: ';',
};

const COMMAND_PATTERN =
  /\binsert (?:a )?(new paragraph|new line|full stop|period|comma|question mark|exclamation mark|exclamation point|colon|semicolon)\b/gi;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function capitalizeSentences(text: string): string {
  return text.replace(/(^|[.!?]\s+|\n+)([a-z])/g, (_match, lead: string, letter: string) => `${lead}${letter.toUpperCase()}`);
}

/**
 * Turn spoken “insert …” commands into punctuation or line breaks.
 * Normal text is returned unchanged (spaces collapsed), so words like
 * “period” or “comma” inside a sentence keep their normal meaning.
 */
export function applyVoiceCommands(raw: string): string {
  const base = raw.replace(/\s+/g, ' ').trim();
  if (!base) return '';

  let used = false;
  let text = base.replace(COMMAND_PATTERN, (_match, name: string) => {
    used = true;
    return COMMAND_VALUES[name.toLowerCase()] ?? '';
  });

  if (!used) return base;

  text = text
    .replace(/[ \t]+([.,!?;:])/g, '$1')
    .replace(/,\s*,+/g, ',')
    .replace(/,\s*([.!?;:])/g, '$1')
    .replace(/([.!?;:])\s*,+/g, '$1')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/^[ \t]+|[ \t]+$/g, '');

  return capitalizeSentences(text);
}

/** Add a new chunk of speech to the text that is already on the page. */
export function mergeDictation(existing: string, addition: string): string {
  const chunk = addition.replace(/^[ \t]+/, '').replace(/[ \t]+$/, '');
  if (!chunk) return existing;
  if (!existing.trim()) return chunk.replace(/^\n+/, '');
  if (/^\n/.test(chunk)) return existing.replace(/[ \t]+$/, '') + chunk;
  if (/^[.,!?;:]/.test(chunk)) return existing.replace(/[ \t]+$/, '') + chunk;
  // After a full stop or a line break, start the next chunk with a capital letter.
  const next = /(?:[.!?]|\n)[ \t]*$/.test(existing) ? capitalizeSentences(chunk) : chunk;
  if (/\s$/.test(existing)) return existing + next;
  return `${existing} ${next}`;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function makeDictationTitle(text: string, now = new Date()): string {
  const words = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, 6)
    .join(' ')
    .replace(/[.,!?;:]+$/, '');
  if (!words) return `Dictation ${now.getDate()} ${MONTHS[now.getMonth()]}`;
  return words.length > 48 ? `${words.slice(0, 45).trim()}…` : words;
}

/* Minimal local types for the Web Speech API, which TypeScript's DOM lib does not ship. */

export type SpeechRecognitionAlternativeLike = { transcript: string };
export type SpeechRecognitionResultLike = {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
};
export type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
};
export type SpeechRecognitionErrorEventLike = { error?: string; message?: string };

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

type RecognitionWindow = {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
};

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const scope = window as unknown as RecognitionWindow;
  const ctor = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
  return typeof ctor === 'function' ? ctor : null;
}

/** Errors that the browser recovers from on its own; the session keeps listening. */
export function isRecoverableRecognitionError(code: string): boolean {
  return code === 'no-speech' || code === 'aborted';
}

export function describeDictationError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access is blocked. Allow microphone access for Tibbet in your browser settings, then start again.';
    case 'audio-capture':
      return 'No microphone was found. Plug one in or check your sound settings, then start again.';
    case 'network':
      return 'The speech service could not be reached. Check your connection, or try Microsoft Edge or Google Chrome.';
    case 'language-not-supported':
      return 'This language is not ready in your browser. Pick another language, or install its language pack if your browser offers one.';
    default:
      return 'Voice typing stopped with an error. Press Start listening to try again.';
  }
}
