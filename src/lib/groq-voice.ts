export const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models';
export const GROQ_TRANSCRIBE_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
export const GROQ_MODEL = 'whisper-large-v3-turbo';
export const GROQ_SAMPLE_RATE = 16000;

export type GroqKeyCheck = 'valid' | 'invalid' | 'unreachable' | 'error';

export type GroqVoiceErrorKind = 'key' | 'permission' | 'rate' | 'audio' | 'network' | 'mic' | 'server' | 'unknown';

export class GroqVoiceError extends Error {
  readonly kind: GroqVoiceErrorKind;
  readonly status?: number;

  constructor(kind: GroqVoiceErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'GroqVoiceError';
    this.kind = kind;
    this.status = status;
  }
}

/** Keys are pasted with stray spaces or a “Bearer” prefix more often than you would think. */
export function normalizeGroqKey(raw: string): string {
  return raw
    .trim()
    .replace(/^bearer\s+/i, '')
    .replace(/\s+/g, '');
}

/** Groq takes ISO-639-1 codes, such as “en” for “en-GB”. */
export function groqLanguage(code: string): string {
  const base = (code || '').split(/[-_]/)[0].toLowerCase();
  return /^[a-z]{2}$/.test(base) ? base : 'en';
}

export function cleanGroqText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

export function canUseGroqVoice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const scope = window as unknown as { AudioContext?: unknown; webkitAudioContext?: unknown };
  const hasAudio = typeof scope.AudioContext === 'function' || typeof scope.webkitAudioContext === 'function';
  return hasAudio && typeof navigator.mediaDevices?.getUserMedia === 'function';
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

export function groqErrorForStatus(status: number): GroqVoiceError {
  if (status === 401) return new GroqVoiceError('key', 'Groq rejected the key.', status);
  if (status === 403) return new GroqVoiceError('permission', 'Groq refused the key.', status);
  if (status === 429) return new GroqVoiceError('rate', 'Groq rate limit reached.', status);
  if (status === 400 || status === 413 || status === 415 || status === 422) {
    return new GroqVoiceError('audio', 'Groq could not read the audio.', status);
  }
  if (status >= 500) return new GroqVoiceError('server', 'Groq is not available.', status);
  return new GroqVoiceError('unknown', `Groq returned ${status}.`, status);
}

function microphoneError(error: unknown): GroqVoiceError {
  const name =
    typeof error === 'object' && error !== null && 'name' in error
      ? String((error as { name?: unknown }).name ?? '')
      : '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return new GroqVoiceError('mic', 'blocked');
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return new GroqVoiceError('mic', 'missing');
    case 'NotReadableError':
    case 'TrackStartError':
      return new GroqVoiceError('mic', 'busy');
    default:
      return new GroqVoiceError('mic', 'failed');
  }
}

const MIC_MESSAGES: Record<string, string> = {
  blocked: 'Microphone access is blocked. Allow microphone access for Tibbet in your browser settings, then start again.',
  missing: 'No microphone was found. Plug one in or check your sound settings, then start again.',
  busy: 'The microphone is busy in another app. Close it, then try again.',
  ended: 'The microphone stopped. Check that it is still connected, then start again.',
  failed: 'The microphone could not start. Check your sound settings, then try again.',
};

export function describeGroqFailure(error: unknown): string {
  if (error instanceof GroqVoiceError) {
    switch (error.kind) {
      case 'key':
        return 'Groq did not accept that API key. Check the key in the Groq key panel, then try again.';
      case 'permission':
        return 'Groq refused this key for speech to text. Check the key in your Groq account, then try again.';
      case 'rate':
        return 'Groq has too many requests from this key right now. Wait a moment, then try again.';
      case 'audio':
        return 'Groq could not read that audio. Try again, or stop and start listening again.';
      case 'network':
        return 'Could not reach Groq. Check your connection, then try again.';
      case 'mic':
        return MIC_MESSAGES[error.message] ?? MIC_MESSAGES.failed;
      case 'server':
        return 'Groq speech to text is not available right now. Try again in a moment.';
      default:
        return 'Groq voice typing stopped with an error. Press Start listening to try again.';
    }
  }
  return 'Groq voice typing stopped with an error. Press Start listening to try again.';
}

const GROQ_KEY_TIMEOUT_MS = 12000;
const GROQ_TRANSCRIBE_TIMEOUT_MS = 45000;

/** Ask Groq for the model list with the key. It costs nothing and checks the key before a read. */
export async function checkGroqKey(rawKey: string, timeoutMs = GROQ_KEY_TIMEOUT_MS): Promise<GroqKeyCheck> {
  const key = normalizeGroqKey(rawKey);
  if (!key) return 'invalid';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(GROQ_MODELS_URL, {
      headers: { Authorization: `Bearer ${key}` },
      signal: controller.signal,
    });
    if (response.ok) return 'valid';
    if (response.status === 401 || response.status === 403) return 'invalid';
    return 'error';
  } catch {
    return 'unreachable';
  } finally {
    clearTimeout(timer);
  }
}

function floatToInt16(value: number): number {
  const safe = Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
  return safe < 0 ? Math.round(safe * 0x8000) : Math.round(safe * 0x7fff);
}

/** Mix the input audio down to 16 kHz mono, the rate Whisper prefers. */
export function downsampleTo16k(input: Float32Array, inputRate: number, outputRate = GROQ_SAMPLE_RATE): Int16Array {
  if (input.length === 0 || inputRate <= 0) return new Int16Array(0);
  if (inputRate === outputRate) {
    const same = new Int16Array(input.length);
    for (let index = 0; index < input.length; index += 1) same[index] = floatToInt16(input[index]);
    return same;
  }
  const ratio = inputRate / outputRate;
  const outLength = Math.floor(input.length / ratio);
  const out = new Int16Array(outLength);
  for (let index = 0; index < outLength; index += 1) {
    const start = Math.floor(index * ratio);
    const end = Math.min(input.length, Math.max(start + 1, Math.floor((index + 1) * ratio)));
    let sum = 0;
    for (let cursor = start; cursor < end; cursor += 1) sum += input[cursor];
    out[index] = floatToInt16(sum / (end - start));
  }
  return out;
}

function writeAscii(bytes: Uint8Array, offset: number, text: string): void {
  for (let index = 0; index < text.length; index += 1) bytes[offset + index] = text.charCodeAt(index);
}

/** Wrap 16-bit mono samples in a small WAV file that Groq accepts. */
export function wavBytes(samples: Int16Array, sampleRate = GROQ_SAMPLE_RATE): Uint8Array {
  const dataLength = samples.length * 2;
  const bytes = new Uint8Array(44 + dataLength);
  const view = new DataView(bytes.buffer);
  writeAscii(bytes, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(bytes, 8, 'WAVE');
  writeAscii(bytes, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(bytes, 36, 'data');
  view.setUint32(40, dataLength, true);
  for (let index = 0; index < samples.length; index += 1) view.setInt16(44 + index * 2, samples[index], true);
  return bytes;
}

export function wavBlob(samples: Int16Array, sampleRate = GROQ_SAMPLE_RATE): Blob {
  const bytes = wavBytes(samples, sampleRate);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/wav' });
}

export function rmsOf(samples: Int16Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let index = 0; index < samples.length; index += 1) sum += samples[index] * samples[index];
  return Math.sqrt(sum / samples.length);
}

export type SpeechSegmenterOptions = {
  sampleRate?: number;
  minSeconds?: number;
  maxSeconds?: number;
  silenceSeconds?: number;
  idleSeconds?: number;
  rmsThreshold?: number;
};

const SEGMENT_DEFAULTS = {
  sampleRate: GROQ_SAMPLE_RATE,
  minSeconds: 10,
  maxSeconds: 15,
  silenceSeconds: 0.4,
  idleSeconds: 3,
  rmsThreshold: 400,
};

/**
 * Gather audio into pieces that are big enough to be worth sending.
 * A piece ends at the first short pause after ten seconds, at fifteen seconds even without a pause,
 * or when the speaker presses Stop. Quiet time with no speech is dropped.
 */
export class SpeechSegmenter {
  private readonly minSamples: number;
  private readonly maxSamples: number;
  private readonly silenceSamples: number;
  private readonly idleSamples: number;
  private readonly threshold: number;
  private frames: Int16Array[] = [];
  private length = 0;
  private silenceRun = 0;
  private hadSpeech = false;

  constructor(options: SpeechSegmenterOptions = {}) {
    const sampleRate = options.sampleRate ?? SEGMENT_DEFAULTS.sampleRate;
    this.minSamples = Math.round((options.minSeconds ?? SEGMENT_DEFAULTS.minSeconds) * sampleRate);
    this.maxSamples = Math.round((options.maxSeconds ?? SEGMENT_DEFAULTS.maxSeconds) * sampleRate);
    this.silenceSamples = Math.round((options.silenceSeconds ?? SEGMENT_DEFAULTS.silenceSeconds) * sampleRate);
    this.idleSamples = Math.round((options.idleSeconds ?? SEGMENT_DEFAULTS.idleSeconds) * sampleRate);
    this.threshold = options.rmsThreshold ?? SEGMENT_DEFAULTS.rmsThreshold;
  }

  private reset(): void {
    this.frames = [];
    this.length = 0;
    this.silenceRun = 0;
    this.hadSpeech = false;
  }

  private take(count: number): Int16Array {
    const out = new Int16Array(count);
    let offset = 0;
    for (const frame of this.frames) {
      if (offset >= count) break;
      const room = count - offset;
      const part = frame.length <= room ? frame : frame.subarray(0, room);
      out.set(part, offset);
      offset += part.length;
    }
    return out;
  }

  push(frame: Int16Array): Int16Array[] {
    const chunks: Int16Array[] = [];
    if (frame.length === 0) return chunks;

    if (rmsOf(frame) >= this.threshold) {
      if (!this.hadSpeech) {
        // Drop any quiet lead-in so the request starts with the first spoken sound.
        this.frames = [];
        this.length = 0;
        this.silenceRun = 0;
      }
      this.hadSpeech = true;
      this.silenceRun = 0;
    } else {
      this.silenceRun += frame.length;
    }

    this.frames.push(frame);
    this.length += frame.length;

    if (!this.hadSpeech) {
      if (this.length >= this.idleSamples) this.reset();
      return chunks;
    }

    if (this.length >= this.minSamples && this.silenceRun >= this.silenceSamples) {
      const cut = this.length - this.silenceRun;
      if (cut > 0) chunks.push(this.take(cut));
      this.reset();
    } else if (this.length >= this.maxSamples) {
      chunks.push(this.take(this.length));
      this.reset();
    }
    return chunks;
  }

  /** Send what is left when the speaker presses Stop. */
  flush(): Int16Array | null {
    if (!this.hadSpeech) {
      this.reset();
      return null;
    }
    const cut = this.length - this.silenceRun;
    const chunk = cut > 0 ? this.take(cut) : null;
    this.reset();
    return chunk;
  }
}

/** Turn one WAV piece into text with the person's own Groq key. */
export async function transcribeGroqChunk(
  apiKey: string,
  wav: Blob,
  languageCode: string,
  signal?: AbortSignal,
  timeoutMs = GROQ_TRANSCRIBE_TIMEOUT_MS,
): Promise<string> {
  const form = new FormData();
  form.append('model', GROQ_MODEL);
  form.append('language', groqLanguage(languageCode));
  form.append('response_format', 'json');
  form.append('temperature', '0');
  form.append('file', wav, 'dictation.wav');

  const controller = new AbortController();
  const forwardAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', forwardAbort, { once: true });
  }
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const abortFailure = (error: unknown): never => {
    if (signal?.aborted) throw error;
    if (timedOut) throw new GroqVoiceError('network', 'timeout');
    if (isAbortError(error)) throw error;
    throw new GroqVoiceError('network', 'fetch failed');
  };

  try {
    let response: Response;
    try {
      response = await fetch(GROQ_TRANSCRIBE_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${normalizeGroqKey(apiKey)}` },
        body: form,
        signal: controller.signal,
      });
    } catch (error) {
      return abortFailure(error);
    }

    if (!response.ok) throw groqErrorForStatus(response.status);
    try {
      const data = (await response.json()) as { text?: unknown } | null;
      return typeof data?.text === 'string' ? data.text : '';
    } catch (error) {
      if (timedOut) throw new GroqVoiceError('network', 'timeout');
      if (signal?.aborted || isAbortError(error)) throw error;
      return '';
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}

export type GroqSessionOptions = {
  apiKey: string;
  language: string;
  onText: (rawText: string) => void;
  onPending: (count: number) => void;
  onError: (error: unknown) => void;
};

export type GroqSessionHandle = {
  stop: () => Promise<void>;
  cancel: () => void;
};

type AudioWindow = { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };

function stopStream(stream: MediaStream): void {
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // The track may already be closed.
    }
  }
}

/**
 * Record the microphone in small WAV pieces and send them to Groq in order.
 * The microphone closes as soon as Stop is pressed; the last piece finishes in the background.
 */
export async function startGroqDictation(options: GroqSessionOptions): Promise<GroqSessionHandle> {
  const apiKey = normalizeGroqKey(options.apiKey);
  if (!apiKey) throw new GroqVoiceError('key', 'missing');
  const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
  if (!media || typeof media.getUserMedia !== 'function') throw new GroqVoiceError('mic', 'failed');
  const scope = typeof window !== 'undefined' ? (window as unknown as AudioWindow) : {};
  const AudioCtor = scope.AudioContext ?? scope.webkitAudioContext;
  if (!AudioCtor) throw new GroqVoiceError('mic', 'failed');

  let stream: MediaStream;
  try {
    stream = await media.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch (error) {
    throw microphoneError(error);
  }

  let context: AudioContext;
  try {
    context = new AudioCtor();
  } catch {
    stopStream(stream);
    throw new GroqVoiceError('mic', 'failed');
  }

  let source: MediaStreamAudioSourceNode;
  let processor: ScriptProcessorNode;
  let mute: GainNode;
  try {
    await context.resume().catch(() => undefined);
    if (context.state === 'suspended') {
      await new Promise((resolve) => setTimeout(resolve, 100));
      await context.resume().catch(() => undefined);
    }
    if (context.state !== 'running') throw new Error('Audio context is not running.');
    source = context.createMediaStreamSource(stream);
    processor = context.createScriptProcessor(4096, 1, 1);
    mute = context.createGain();
    mute.gain.value = 0;
    source.connect(processor);
    processor.connect(mute);
    mute.connect(context.destination);
  } catch {
    void context.close().catch(() => undefined);
    stopStream(stream);
    throw new GroqVoiceError('mic', 'failed');
  }

  const segmenter = new SpeechSegmenter();
  const abort = new AbortController();
  let cancelled = false;
  let failed = false;
  let stopped = false;
  let captureClosed = false;
  let pending = 0;
  let queue: Promise<void> = Promise.resolve();

  const stopCapture = () => {
    if (captureClosed) return;
    captureClosed = true;
    processor.onaudioprocess = null;
    try {
      source.disconnect();
      processor.disconnect();
      mute.disconnect();
    } catch {
      // Nodes may already be disconnected.
    }
    stopStream(stream);
    void context.close().catch(() => undefined);
  };

  const fail = (error: unknown) => {
    if (cancelled || failed) return;
    failed = true;
    stopped = true;
    stopCapture();
    pending = 0;
    options.onPending(0);
    options.onError(error);
  };

  const emit = (samples: Int16Array) => {
    if (cancelled || failed || samples.length === 0) return;
    const wav = wavBlob(samples);
    pending += 1;
    options.onPending(pending);
    queue = queue.then(async () => {
      if (cancelled || failed) return;
      try {
        const raw = await transcribeGroqChunk(apiKey, wav, options.language, abort.signal);
        if (!cancelled && !failed) {
          const text = cleanGroqText(raw);
          if (text) options.onText(text);
        }
      } catch (error) {
        if (!cancelled && !isAbortError(error)) fail(error);
      } finally {
        if (!cancelled && !failed) {
          pending = Math.max(0, pending - 1);
          options.onPending(pending);
        }
      }
    });
  };

  processor.onaudioprocess = (event: AudioProcessingEvent) => {
    if (stopped || cancelled || failed || captureClosed) return;
    const input = event.inputBuffer.getChannelData(0);
    const pcm = downsampleTo16k(input, context.sampleRate);
    if (pcm.length === 0) return;
    for (const chunk of segmenter.push(pcm)) emit(chunk);
  };

  const audioTrack = stream.getAudioTracks()[0];
  if (audioTrack) {
    audioTrack.addEventListener('ended', () => {
      if (!stopped && !cancelled) fail(new GroqVoiceError('mic', 'ended'));
    });
  }

  const stop = async (): Promise<void> => {
    if (!stopped && !cancelled) {
      stopped = true;
      const finalChunk = segmenter.flush();
      stopCapture();
      if (finalChunk && finalChunk.length > 0) emit(finalChunk);
    }
    await queue.catch(() => undefined);
  };

  const cancel = () => {
    if (cancelled) return;
    cancelled = true;
    stopped = true;
    abort.abort();
    stopCapture();
  };

  return { stop, cancel };
}
