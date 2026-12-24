export type CleanOptions = {
  smartQuotes: boolean;
  dashes: boolean;
  hiddenChars: boolean;
  tidySpaces: boolean;
  stripListMarkers: boolean;
  removeEmptyLines: boolean;
};

export const DEFAULT_CLEAN_OPTIONS: CleanOptions = {
  smartQuotes: true,
  dashes: true,
  hiddenChars: true,
  tidySpaces: true,
  stripListMarkers: false,
  removeEmptyLines: false,
};

export type CleanOptionKey = keyof CleanOptions;

export const CLEAN_OPTIONS: { key: CleanOptionKey; label: string; hint: string }[] = [
  { key: 'smartQuotes', label: 'Straight quotes', hint: 'Change curly quotes to plain " and \'.' },
  { key: 'dashes', label: 'Plain dashes', hint: 'Change — – … to - and ...' },
  { key: 'hiddenChars', label: 'Hidden characters', hint: 'Remove zero-width characters and odd spaces.' },
  { key: 'tidySpaces', label: 'Tidy spacing', hint: 'Collapse extra spaces. Trim each line.' },
  { key: 'stripListMarkers', label: 'Bullets and numbers', hint: 'Remove list markers from the start of lines.' },
  { key: 'removeEmptyLines', label: 'Empty lines', hint: 'Remove every blank line.' },
];

export type CleanResult = {
  text: string;
  fixes: number;
  inputLength: number;
  outputLength: number;
  removed: number;
  lineCount: number;
  wordCount: number;
};

export const SAMPLE_MESSY = `“Here’s the thing…” she said — it’s   not   hard.

• First   item
• Second item
1. Third item

Zero\u200Bwidth characters hide in here.
Contact:\u00A0alex@example.com`;

const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF\u00AD\u180E\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
const ODD_SPACES = /[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g;
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const DOUBLE_QUOTES = /[\u201C\u201D\u201E\u201F\u2033\u301D\u301E]/g;
const SINGLE_QUOTES = /[\u2018\u2019\u201A\u201B\u2032\u02BC]/g;
const EM_DASH = /\s*[\u2014\u2015]\s*/g;
const EN_DASH = /[\u2013\u2212]/g;
const ELLIPSIS = /\u2026/g;
const NB_HYPHEN = /\u2011/g;
const LIST_MARKER = /^[ \t]*(?:[-*+•‣◦▪●○]\s+|\d{1,3}[.)]\s+)/gm;

function countMatches(text: string, pattern: RegExp): number {
  return text.match(pattern)?.length ?? 0;
}

export function cleanText(input: string, options: CleanOptions = DEFAULT_CLEAN_OPTIONS): CleanResult {
  const inputLength = input.length;
  if (input.length === 0) {
    return { text: '', fixes: 0, inputLength: 0, outputLength: 0, removed: 0, lineCount: 0, wordCount: 0 };
  }

  let text = input.replace(/\r\n?/g, '\n');
  let fixes = 0;

  if (options.hiddenChars) {
    const invisibleCount = countMatches(text, INVISIBLE);
    text = text.replace(INVISIBLE, '');
    const oddSpaceCount = countMatches(text, ODD_SPACES);
    text = text.replace(ODD_SPACES, ' ');
    const controlCount = countMatches(text, CONTROL_CHARS);
    text = text.replace(CONTROL_CHARS, '');
    fixes += invisibleCount + oddSpaceCount + controlCount;
  }

  if (options.smartQuotes) {
    const doubleCount = countMatches(text, DOUBLE_QUOTES);
    text = text.replace(DOUBLE_QUOTES, '"');
    const singleCount = countMatches(text, SINGLE_QUOTES);
    text = text.replace(SINGLE_QUOTES, "'");
    fixes += doubleCount + singleCount;
  }

  if (options.dashes) {
    const emCount = countMatches(text, EM_DASH);
    text = text.replace(EM_DASH, ' - ');
    const enCount = countMatches(text, EN_DASH);
    text = text.replace(EN_DASH, '-');
    const ellipsisCount = countMatches(text, ELLIPSIS);
    text = text.replace(ELLIPSIS, '...');
    const hyphenCount = countMatches(text, NB_HYPHEN);
    text = text.replace(NB_HYPHEN, '-');
    fixes += emCount + enCount + ellipsisCount + hyphenCount;
  }

  if (options.tidySpaces) {
    const wideGaps = countMatches(text, / {2,}/g);
    const tabs = countMatches(text, /\t/g);
    text = text.replace(/\t/g, ' ').replace(/ {2,}/g, ' ');
    let trimmedLines = 0;
    text = text
      .split('\n')
      .map((line) => {
        const tidy = line.trim();
        if (tidy !== line) trimmedLines += 1;
        return tidy;
      })
      .join('\n');
    const extraBlankRuns = countMatches(text, /\n{3,}/g);
    text = text.replace(/\n{3,}/g, '\n\n');
    fixes += wideGaps + tabs + trimmedLines + extraBlankRuns;
  }

  if (options.stripListMarkers) {
    let stripped = 0;
    text = text.replace(LIST_MARKER, () => {
      stripped += 1;
      return '';
    });
    fixes += stripped;
  }

  if (options.removeEmptyLines) {
    const blankLines = countMatches(text, /\n[ \t]*(?=\n)/g);
    text = text.replace(/\n[ \t]*(?=\n)/g, '');
    text = text.replace(/^\n+/, '').replace(/\n+$/, '');
    fixes += blankLines;
  }

  const outputLength = text.length;
  const trimmed = text.trim();
  return {
    text,
    fixes,
    inputLength,
    outputLength,
    removed: Math.max(0, inputLength - outputLength),
    lineCount: text.length === 0 ? 0 : text.split('\n').length,
    wordCount: trimmed === '' ? 0 : trimmed.split(/\s+/).length,
  };
}
