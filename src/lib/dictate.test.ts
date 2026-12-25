import { describe, expect, it } from 'vitest';
import {
  DICTATE_COMMANDS,
  DICTATE_LANGUAGES,
  applyVoiceCommands,
  countWords,
  describeDictationError,
  isRecoverableRecognitionError,
  makeDictationTitle,
  mergeDictation,
} from './dictate';

describe('applyVoiceCommands', () => {
  it('leaves normal speech alone, even when it contains command-like words', () => {
    expect(applyVoiceCommands('The period of the course ends in May comma and then we rest')).toBe(
      'The period of the course ends in May comma and then we rest',
    );
    expect(applyVoiceCommands('  hello   world  ')).toBe('hello world');
  });

  it('turns insert commands into punctuation and tidies spacing', () => {
    expect(applyVoiceCommands('hello insert period how are you insert question mark')).toBe('Hello. How are you?');
    expect(applyVoiceCommands('one insert comma two insert comma three')).toBe('One, two, three');
  });

  it('handles line breaks and paragraphs', () => {
    expect(applyVoiceCommands('first line insert new line second line')).toBe('First line\nSecond line');
    expect(applyVoiceCommands('first part insert new paragraph second part')).toBe('First part\n\nSecond part');
    expect(applyVoiceCommands('insert new paragraph')).toBe('\n\n');
  });

  it('pairs a spoken full stop with engine-added commas', () => {
    expect(applyVoiceCommands('we are done, insert period,')).toBe('We are done.');
  });

  it('handles sentence punctuation that Groq or another engine adds around commands', () => {
    expect(applyVoiceCommands('Hello world insert period.')).toBe('Hello world.');
    expect(applyVoiceCommands('Are you ready insert question mark.')).toBe('Are you ready?');
    expect(applyVoiceCommands('Nice insert exclamation mark.')).toBe('Nice!');
    expect(applyVoiceCommands('Hello insert comma.')).toBe('Hello,');
    expect(applyVoiceCommands('Hello, insert comma.')).toBe('Hello,');
    expect(applyVoiceCommands('Hello insert comma? Next')).toBe('Hello? Next');
    expect(applyVoiceCommands('First line insert new line. Second line')).toBe('First line\nSecond line');
    expect(applyVoiceCommands('First line insert new line, second line')).toBe('First line\nSecond line');
    expect(applyVoiceCommands('First part insert new paragraph. Second part')).toBe('First part\n\nSecond part');
  });

  it('supports every listed command', () => {
    for (const command of DICTATE_COMMANDS) {
      expect(applyVoiceCommands(`test ${command.say}`).length).toBeGreaterThan('test'.length);
    }
    expect(applyVoiceCommands('a insert colon b insert semicolon c insert exclamation mark')).toBe('A: b; c!');
  });
});

describe('mergeDictation', () => {
  it('joins chunks with a single space', () => {
    expect(mergeDictation('Hello', 'world')).toBe('Hello world');
    expect(mergeDictation('', 'Hello')).toBe('Hello');
  });

  it('attaches punctuation to the previous chunk', () => {
    const withStop = applyVoiceCommands('insert period');
    expect(withStop).toBe('.');
    const sentence = mergeDictation('Hello', withStop);
    expect(sentence).toBe('Hello.');
    expect(mergeDictation(sentence, applyVoiceCommands('how are you insert question mark'))).toBe(
      'Hello. How are you?',
    );
    expect(mergeDictation('Hello.', 'how are you')).toBe('Hello. How are you');
    expect(mergeDictation('Hello. ', 'how are you')).toBe('Hello. How are you');
    expect(mergeDictation('Hello,', 'how are you')).toBe('Hello, how are you');
  });

  it('keeps line breaks without adding spaces around them', () => {
    expect(mergeDictation('First', applyVoiceCommands('insert new line'))).toBe('First\n');
    expect(mergeDictation('First\n', 'Second')).toBe('First\nSecond');
    expect(mergeDictation('', '\n\nHello')).toBe('Hello');
  });
});

describe('dictation helpers', () => {
  it('counts words and builds a short snippet title', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('  one two\nthree  ')).toBe(3);
    expect(makeDictationTitle('Meet Sam at the station on Friday morning for coffee')).toBe('Meet Sam at the station on');
    expect(makeDictationTitle('   ', new Date(2026, 11, 24))).toBe('Dictation 24 Dec');
  });

  it('describes errors and knows which ones recover on their own', () => {
    expect(isRecoverableRecognitionError('no-speech')).toBe(true);
    expect(isRecoverableRecognitionError('not-allowed')).toBe(false);
    expect(describeDictationError('not-allowed')).toContain('Microphone');
    expect(describeDictationError('audio-capture')).toContain('No microphone');
    expect(describeDictationError('language-not-supported')).toContain('language pack');
    expect(describeDictationError('whatever')).toContain('try again');
  });

  it('offers a few common languages', () => {
    expect(DICTATE_LANGUAGES.some((lang) => lang.code === 'en-GB')).toBe(true);
    expect(new Set(DICTATE_LANGUAGES.map((lang) => lang.code)).size).toBe(DICTATE_LANGUAGES.length);
  });
});
