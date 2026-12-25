import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GROQ_MODELS_URL,
  GROQ_SAMPLE_RATE,
  GROQ_TRANSCRIBE_URL,
  SpeechSegmenter,
  checkGroqKey,
  cleanGroqText,
  describeGroqFailure,
  downsampleTo16k,
  groqErrorForStatus,
  groqLanguage,
  normalizeGroqKey,
  transcribeGroqChunk,
  wavBytes,
} from './groq-voice';

describe('Groq key and language helpers', () => {
  it('tidies pasted keys without changing the key itself', () => {
    expect(normalizeGroqKey('  gsk_abc123\n')).toBe('gsk_abc123');
    expect(normalizeGroqKey('Bearer gsk_abc123')).toBe('gsk_abc123');
    expect(normalizeGroqKey('gsk_abc 123')).toBe('gsk_abc123');
    expect(normalizeGroqKey('   ')).toBe('');
  });

  it('turns interface language codes into Groq language codes', () => {
    expect(groqLanguage('en-GB')).toBe('en');
    expect(groqLanguage('pt-BR')).toBe('pt');
    expect(groqLanguage('FR-fr')).toBe('fr');
    expect(groqLanguage('')).toBe('en');
    expect(groqLanguage('not-a-code')).toBe('en');
  });

  it('tidies transcribed text', () => {
    expect(cleanGroqText('  hello   there \n friend ')).toBe('hello there friend');
    expect(cleanGroqText('   ')).toBe('');
  });
});

describe('audio helpers', () => {
  it('keeps samples when the rate is already 16 kHz', () => {
    const input = new Float32Array([0, 0.5, -0.5, 1, -1]);
    const out = downsampleTo16k(input, GROQ_SAMPLE_RATE);
    expect(Array.from(out)).toEqual([0, 16384, -16384, 32767, -32768]);
  });

  it('shrinks 48 kHz audio to a third of the samples', () => {
    const input = new Float32Array(4800).fill(0.5);
    const out = downsampleTo16k(input, 48000);
    expect(out.length).toBe(1600);
    expect(out[0]).toBe(16384);
    expect(out[out.length - 1]).toBe(16384);
  });

  it('returns nothing for empty or invalid input', () => {
    expect(downsampleTo16k(new Float32Array(0), 48000).length).toBe(0);
    expect(downsampleTo16k(new Float32Array(100), 0).length).toBe(0);
    expect(downsampleTo16k(new Float32Array(10), 48000).length).toBe(3);
  });

  it('writes a WAV file header and samples that match', () => {
    const samples = new Int16Array([0, 1234, -1234, 32767]);
    const bytes = wavBytes(samples);
    const view = new DataView(bytes.buffer);
    const ascii = (start: number, length: number) =>
      Array.from(bytes.subarray(start, start + length))
        .map((code) => String.fromCharCode(code))
        .join('');
    expect(bytes.length).toBe(44 + samples.length * 2);
    expect(ascii(0, 4)).toBe('RIFF');
    expect(ascii(8, 4)).toBe('WAVE');
    expect(ascii(12, 4)).toBe('fmt ');
    expect(ascii(36, 4)).toBe('data');
    expect(view.getUint32(4, true)).toBe(36 + samples.length * 2);
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint32(28, true)).toBe(32000);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(samples.length * 2);
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBe(1234);
    expect(view.getInt16(48, true)).toBe(-1234);
    expect(view.getInt16(50, true)).toBe(32767);
  });
});

describe('SpeechSegmenter', () => {
  // 1000 Hz test audio: one 1000-sample frame is one second.
  const options = {
    sampleRate: 1000,
    minSeconds: 10,
    maxSeconds: 15,
    silenceSeconds: 1,
    idleSeconds: 3,
    rmsThreshold: 1000,
  };
  const speech = (count = 1) => Array.from({ length: count }, () => new Int16Array(1000).fill(2000));
  const quiet = (count = 1) => Array.from({ length: count }, () => new Int16Array(1000));

  it('ignores silence and forgets a long quiet lead-in', () => {
    const segmenter = new SpeechSegmenter(options);
    for (const frame of quiet(4)) expect(segmenter.push(frame)).toEqual([]);
    for (const frame of speech(2)) expect(segmenter.push(frame)).toEqual([]);
    const final = segmenter.flush();
    expect(final?.length).toBe(2000);
    expect(segmenter.flush()).toBeNull();
  });

  it('sends a piece at the first pause after ten seconds', () => {
    const segmenter = new SpeechSegmenter(options);
    for (const frame of speech(10)) expect(segmenter.push(frame)).toEqual([]);
    const chunks = segmenter.push(quiet(1)[0]);
    expect(chunks.length).toBe(1);
    expect(chunks[0].length).toBe(10000);
    expect(segmenter.flush()).toBeNull();
  });

  it('sends a piece at fifteen seconds when the speech does not pause', () => {
    const segmenter = new SpeechSegmenter(options);
    for (const frame of speech(14)) expect(segmenter.push(frame)).toEqual([]);
    const chunks = segmenter.push(speech(1)[0]);
    expect(chunks.length).toBe(1);
    expect(chunks[0].length).toBe(15000);
  });

  it('flushes what is left when the speaker stops, without trailing quiet', () => {
    const segmenter = new SpeechSegmenter(options);
    for (const frame of speech(3)) segmenter.push(frame);
    for (const frame of quiet(2)) segmenter.push(frame);
    const final = segmenter.flush();
    expect(final?.length).toBe(3000);
    expect(segmenter.flush()).toBeNull();
  });

  it('returns nothing when the speaker never said anything', () => {
    const segmenter = new SpeechSegmenter(options);
    for (const frame of quiet(1)) segmenter.push(frame);
    expect(segmenter.flush()).toBeNull();
  });

  it('keeps collecting after a piece is sent', () => {
    const segmenter = new SpeechSegmenter(options);
    for (const frame of speech(10)) segmenter.push(frame);
    expect(segmenter.push(quiet(1)[0]).length).toBe(1);
    for (const frame of speech(2)) segmenter.push(frame);
    expect(segmenter.flush()?.length).toBe(2000);
  });
});

function hangingFetch() {
  return vi.fn(
    (_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted) {
          reject(new DOMException('Aborted', 'AbortError'));
          return;
        }
        signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      }),
  );
}

describe('Groq key check', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the key to the models endpoint and reads the answer', async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> => new Response('{"data":[]}', { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    await expect(checkGroqKey('  Bearer gsk_test  ')).resolves.toBe('valid');
    expect(String(fetchMock.mock.calls[0][0])).toBe(GROQ_MODELS_URL);
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Authorization).toBe('Bearer gsk_test');
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 401 }));
    await expect(checkGroqKey('gsk_bad')).resolves.toBe('invalid');
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 403 }));
    await expect(checkGroqKey('gsk_bad')).resolves.toBe('invalid');
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 500 }));
    await expect(checkGroqKey('gsk_bad')).resolves.toBe('error');
    await expect(checkGroqKey('   ')).resolves.toBe('invalid');
  });

  it('reports a network failure and gives up on a silent server', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(checkGroqKey('gsk_test')).resolves.toBe('unreachable');
    vi.stubGlobal('fetch', hangingFetch());
    await expect(checkGroqKey('gsk_test', 20)).resolves.toBe('unreachable');
  });
});

describe('transcribeGroqChunk', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts a multipart WAV request with the model, language, and key', async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> =>
        new Response('{"text":"  hello there "}', { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const text = await transcribeGroqChunk('  gsk_test  ', new Blob(['RIFF']), 'en-GB');
    expect(text).toBe('  hello there ');
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(GROQ_TRANSCRIBE_URL);
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer gsk_test');
    const form = init?.body as FormData;
    expect(form.get('model')).toBe('whisper-large-v3-turbo');
    expect(form.get('language')).toBe('en');
    expect(form.get('response_format')).toBe('json');
    expect(form.get('temperature')).toBe('0');
    const file = form.get('file');
    expect(file).toBeInstanceOf(Blob);
    expect((file as File).name).toBe('dictation.wav');
  });

  it('maps HTTP errors, external cancel, and timeouts', async () => {
    const errorFetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> => new Response('{}', { status: 429 }));
    vi.stubGlobal('fetch', errorFetch);
    await expect(transcribeGroqChunk('gsk_test', new Blob(['x']), 'en-GB')).rejects.toMatchObject({
      kind: 'rate',
      status: 429,
    });

    vi.stubGlobal('fetch', hangingFetch());
    const aborted = new AbortController();
    aborted.abort();
    await expect(transcribeGroqChunk('gsk_test', new Blob(['x']), 'en-GB', aborted.signal, 20)).rejects.toMatchObject({
      name: 'AbortError',
    });
    await expect(transcribeGroqChunk('gsk_test', new Blob(['x']), 'en-GB', undefined, 20)).rejects.toMatchObject({
      kind: 'network',
    });
  });
});

describe('Groq error messages', () => {
  it('maps status codes to kinds', () => {
    expect(groqErrorForStatus(401).kind).toBe('key');
    expect(groqErrorForStatus(403).kind).toBe('permission');
    expect(groqErrorForStatus(429).kind).toBe('rate');
    expect(groqErrorForStatus(413).kind).toBe('audio');
    expect(groqErrorForStatus(400).kind).toBe('audio');
    expect(groqErrorForStatus(503).kind).toBe('server');
    expect(groqErrorForStatus(418).kind).toBe('unknown');
  });

  it('writes plain words for the common failures', () => {
    expect(describeGroqFailure(groqErrorForStatus(401))).toContain('did not accept that API key');
    expect(describeGroqFailure(groqErrorForStatus(429))).toContain('Wait a moment');
    expect(describeGroqFailure(groqErrorForStatus(503))).toContain('not available');
    expect(describeGroqFailure(new Error('mystery'))).toContain('stopped with an error');
  });
});
