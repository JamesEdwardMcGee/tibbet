import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Eye, EyeOff, Info, KeyRound, Mic, ShieldCheck, Square, StickyNote, Trash2 } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { useToast } from '../components/Toast';
import { TOOL_BY_ID } from '../tools';
import { copyText } from '../lib/clipboard';
import { formatClock, pluralize } from '../lib/format';
import { loadJSON, saveJSON } from '../lib/storage';
import { useRouter } from '../lib/router';
import {
  DICTATE_COMMANDS,
  DICTATE_LANGUAGES,
  applyVoiceCommands,
  countWords,
  describeDictationError,
  getSpeechRecognitionCtor,
  isRecoverableRecognitionError,
  makeDictationTitle,
  mergeDictation,
  type SpeechRecognitionLike,
} from '../lib/dictate';
import {
  canUseGroqVoice,
  checkGroqKey,
  cleanGroqText,
  describeGroqFailure,
  normalizeGroqKey,
  startGroqDictation,
  type GroqSessionHandle,
} from '../lib/groq-voice';

const DRAFT_KEY = 'tibbet.dictate.draft.v1';
const LANG_KEY = 'tibbet.dictate.lang.v1';
const COMMANDS_KEY = 'tibbet.dictate.commands.v1';
const SNIPPETS_KEY = 'tibbet.snippets.v1';
const GROQ_KEY = 'tibbet.dictate.groq.v1';
const GROQ_KEYS_URL = 'https://console.groq.com/keys';
const GROQ_PRIVACY_URL = 'https://groq.com/privacy-policy';

type Status = 'idle' | 'listening';
type StoredSnippet = { id: string; title: string; body: string; updatedAt: number };
type KeyNotice = { tone: 'ok' | 'bad'; text: string };

function loadDraft(): string {
  const stored = loadJSON<unknown>(DRAFT_KEY, '');
  return typeof stored === 'string' ? stored : '';
}

function loadLang(): string {
  const stored = loadJSON<unknown>(LANG_KEY, 'en-GB');
  return typeof stored === 'string' && DICTATE_LANGUAGES.some((lang) => lang.code === stored) ? stored : 'en-GB';
}

function loadCommands(): boolean {
  const stored = loadJSON<unknown>(COMMANDS_KEY, true);
  return typeof stored === 'boolean' ? stored : true;
}

function loadGroqKey(): string {
  const stored = loadJSON<unknown>(GROQ_KEY, '');
  return typeof stored === 'string' ? normalizeGroqKey(stored) : '';
}

function loadStoredSnippets(): StoredSnippet[] {
  const stored = loadJSON<unknown>(SNIPPETS_KEY, null);
  if (!Array.isArray(stored)) return [];
  return stored.filter((item): item is StoredSnippet => {
    if (typeof item !== 'object' || item === null) return false;
    const record = item as Record<string, unknown>;
    return typeof record.id === 'string' && typeof record.title === 'string' && typeof record.body === 'string';
  });
}

/** Remove every handler from a session and close it, so an old session can never append text again. */
function detachRecognition(recognition: SpeechRecognitionLike): void {
  recognition.onresult = null;
  recognition.onerror = null;
  recognition.onend = null;
  try {
    recognition.abort();
  } catch {
    // The session may already be closed.
  }
}

export function Dictate() {
  const tool = TOOL_BY_ID.get('dictate')!;
  const showToast = useToast();
  const router = useRouter();

  const [supported] = useState(() => getSpeechRecognitionCtor() !== null);
  const [groqCapable] = useState(() => canUseGroqVoice());
  const [groqKey, setGroqKey] = useState<string>(loadGroqKey);
  const [keyPanelOpen, setKeyPanelOpen] = useState<boolean>(() => !supported && !groqKey);
  const [keyInput, setKeyInput] = useState('');
  const [keyVisible, setKeyVisible] = useState(false);
  const [keyChecking, setKeyChecking] = useState(false);
  const [keyNotice, setKeyNotice] = useState<KeyNotice | null>(null);
  const [starting, setStarting] = useState(false);
  const [groqPending, setGroqPending] = useState(0);
  const [text, setText] = useState<string>(loadDraft);
  const [interim, setInterim] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [lang, setLang] = useState<string>(loadLang);
  const [commandsOn, setCommandsOn] = useState<boolean>(loadCommands);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const groqMode = groqKey.length > 0;
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldListenRef = useRef(false);
  const commandsRef = useRef(commandsOn);
  const langRef = useRef(lang);
  const groqKeyRef = useRef(groqKey);
  const groqSessionRef = useRef<{ id: number; handle: GroqSessionHandle } | null>(null);
  const groqSeqRef = useRef(0);
  const startLockRef = useRef(false);
  const keyInputRef = useRef<HTMLInputElement>(null);
  const removeKeyRef = useRef<HTMLButtonElement>(null);
  const panelFocusRef = useRef<'remove' | 'input' | null>(null);
  const transcriptRef = useRef<HTMLTextAreaElement>(null);
  const copiedTimer = useRef<number | null>(null);

  useEffect(() => {
    saveJSON(DRAFT_KEY, text);
  }, [text]);

  useEffect(() => {
    langRef.current = lang;
    saveJSON(LANG_KEY, lang);
  }, [lang]);

  useEffect(() => {
    commandsRef.current = commandsOn;
    saveJSON(COMMANDS_KEY, commandsOn);
  }, [commandsOn]);

  useEffect(() => {
    groqKeyRef.current = groqKey;
  }, [groqKey]);

  // The key panel swaps between a form and a saved state. Keep keyboard focus inside it.
  useEffect(() => {
    if (keyChecking || !keyPanelOpen) return;
    const target = panelFocusRef.current;
    if (!target) return;
    panelFocusRef.current = null;
    if (target === 'remove') removeKeyRef.current?.focus();
    else keyInputRef.current?.focus();
  }, [keyChecking, groqMode, keyPanelOpen]);

  useEffect(() => {
    if (status !== 'listening') return;
    const node = transcriptRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [text, interim, status, groqPending]);

  useEffect(() => {
    if (status !== 'listening') return;
    const id = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, [status]);

  useEffect(
    () => () => {
      shouldListenRef.current = false;
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (recognition) detachRecognition(recognition);
      groqSeqRef.current += 1;
      const session = groqSessionRef.current;
      groqSessionRef.current = null;
      session?.handle.cancel();
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
    },
    [],
  );

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError('Voice typing is not built into this browser. Open Tibbet in Microsoft Edge or Google Chrome.');
      return;
    }

    // Close any session left from before, so a late end event cannot wake it up again.
    const previous = recognitionRef.current;
    if (previous) {
      shouldListenRef.current = false;
      recognitionRef.current = null;
      detachRecognition(previous);
    }

    let recognition: SpeechRecognitionLike;
    try {
      recognition = new Ctor();
    } catch {
      setError(describeDictationError('unknown'));
      return;
    }

    recognition.lang = langRef.current;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    shouldListenRef.current = true;
    setError(null);
    setElapsed(0);
    setStatus('listening');

    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      let interimText = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) {
          const cleaned = commandsRef.current
            ? applyVoiceCommands(transcript)
            : transcript.replace(/\s+/g, ' ').trim();
          if (cleaned) setText((previous) => mergeDictation(previous, cleaned));
        } else {
          interimText += transcript;
        }
      }
      setInterim(interimText.replace(/\s+/g, ' ').trim());
    };

    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return;
      const code = event.error ?? 'unknown';
      if (isRecoverableRecognitionError(code)) return;
      shouldListenRef.current = false;
      recognitionRef.current = null;
      setStatus('idle');
      setInterim('');
      setError(describeDictationError(code));
    };

    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      if (!shouldListenRef.current) {
        setStatus('idle');
        return;
      }
      // Browsers end a session after a pause. Start a new one so hands-free dictation keeps going.
      window.setTimeout(() => {
        if (recognitionRef.current !== recognition || !shouldListenRef.current) return;
        try {
          recognition.start();
        } catch {
          shouldListenRef.current = false;
          if (recognitionRef.current === recognition) recognitionRef.current = null;
          setStatus('idle');
          setInterim('');
          setError(describeDictationError('unknown'));
        }
      }, 140);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      shouldListenRef.current = false;
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      detachRecognition(recognition);
      setStatus('idle');
      setError(describeDictationError('unknown'));
    }
  }, []);

  const stopListening = useCallback(() => {
    shouldListenRef.current = false;
    setStatus('idle');
    setInterim('');
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (!recognition) return;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try {
      recognition.stop();
    } catch {
      detachRecognition(recognition);
    }
  }, []);

  const startGroqListening = useCallback(async () => {
    // A quick second click can arrive before React disables the button.
    if (startLockRef.current) return;
    const key = groqKeyRef.current;
    if (!key) {
      setKeyPanelOpen(true);
      return;
    }
    startLockRef.current = true;

    const id = groqSeqRef.current + 1;
    groqSeqRef.current = id;
    const previous = groqSessionRef.current;
    groqSessionRef.current = null;
    previous?.handle.cancel();

    setError(null);
    setStarting(true);
    setGroqPending(0);
    try {
      const handle = await startGroqDictation({
        apiKey: key,
        language: langRef.current,
        onText: (raw) => {
          if (groqSeqRef.current !== id) return;
          const cleaned = commandsRef.current ? applyVoiceCommands(raw) : cleanGroqText(raw);
          if (cleaned) setText((current) => mergeDictation(current, cleaned));
        },
        onPending: (count) => {
          if (groqSeqRef.current === id) setGroqPending(count);
        },
        onError: (failure) => {
          if (groqSeqRef.current !== id) return;
          groqSessionRef.current = null;
          setStatus('idle');
          setInterim('');
          setGroqPending(0);
          setError(describeGroqFailure(failure));
        },
      });
      if (groqSeqRef.current !== id) {
        handle.cancel();
        return;
      }
      groqSessionRef.current = { id, handle };
      setElapsed(0);
      setStatus('listening');
    } catch (failure) {
      if (groqSeqRef.current === id) setError(describeGroqFailure(failure));
    } finally {
      if (groqSeqRef.current === id) {
        startLockRef.current = false;
        setStarting(false);
      }
    }
  }, []);

  const stopGroqListening = useCallback(() => {
    setStatus('idle');
    setInterim('');
    const session = groqSessionRef.current;
    if (!session) return;
    // The microphone closes at once. The last piece keeps uploading and lands when Groq answers.
    void session.handle.stop();
  }, []);

  /** Stop whichever engine is running. Used before the key changes or is removed. */
  const haltVoice = () => {
    stopListening();
    setStatus('idle');
    startLockRef.current = false;
    setStarting(false);
    groqSeqRef.current += 1;
    const session = groqSessionRef.current;
    groqSessionRef.current = null;
    session?.handle.cancel();
    setGroqPending(0);
  };

  const handleSaveKey = async () => {
    if (keyChecking) return;
    const key = normalizeGroqKey(keyInput);
    if (!key) {
      setKeyNotice({ tone: 'bad', text: 'Paste your Groq key first.' });
      return;
    }
    panelFocusRef.current = null;
    setKeyChecking(true);
    setKeyNotice(null);
    const result = await checkGroqKey(key);
    setKeyChecking(false);
    if (result === 'valid') {
      haltVoice();
      setError(null);
      groqKeyRef.current = key;
      setGroqKey(key);
      saveJSON(GROQ_KEY, key);
      setKeyInput('');
      setKeyVisible(false);
      setKeyNotice({ tone: 'ok', text: 'Key saved. Groq voice is on.' });
      panelFocusRef.current = 'remove';
      return;
    }
    panelFocusRef.current = 'input';
    if (result === 'invalid') {
      setKeyNotice({ tone: 'bad', text: 'Groq did not accept that key. Check it, then try again.' });
    } else if (result === 'unreachable') {
      setKeyNotice({ tone: 'bad', text: 'Could not reach Groq to check the key. Check your connection, then try again.' });
    } else {
      setKeyNotice({ tone: 'bad', text: 'Groq could not check the key right now. Try again in a moment.' });
    }
  };

  const handleRemoveKey = () => {
    haltVoice();
    setError(null);
    groqKeyRef.current = '';
    setGroqKey('');
    saveJSON(GROQ_KEY, '');
    setKeyInput('');
    setKeyVisible(false);
    setKeyNotice({ tone: 'ok', text: 'Key removed. Dictate uses browser speech again.' });
    panelFocusRef.current = 'input';
  };

  const toggleListening = () => {
    // Wait while the final piece from the last session is still on its way to Groq.
    if (starting || (groqMode && groqPending > 0 && status !== 'listening')) return;
    if (status === 'listening') {
      if (groqMode) stopGroqListening();
      else stopListening();
    } else if (groqMode) {
      void startGroqListening();
    } else {
      startListening();
    }
  };

  const handleCopy = async () => {
    if (!text.trim()) {
      showToast('Nothing to copy yet. Speak first, then copy.');
      return;
    }
    const ok = await copyText(text);
    if (!ok) {
      showToast('Copy was blocked. Select the text and copy it by hand.');
      return;
    }
    setCopied(true);
    if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(false), 1600);
    showToast({ message: 'Copied your dictation.', tone: 'success' });
  };

  const handleSave = () => {
    const body = text.trim();
    if (!body) {
      showToast('Nothing to save yet. Speak first, then save.');
      return;
    }
    const now = Date.now();
    const snippet: StoredSnippet = {
      id: `dictation-${now}-${Math.random().toString(36).slice(2, 8)}`,
      title: makeDictationTitle(body, new Date(now)),
      body,
      updatedAt: now,
    };
    saveJSON(SNIPPETS_KEY, [snippet, ...loadStoredSnippets()]);
    showToast({
      message: 'Saved to Snippets.',
      tone: 'success',
      action: { label: 'Open Snippets', onClick: () => router.navigate('/tools/snippets') },
    });
  };

  const handleClear = () => {
    if (!text && !interim) return;
    const previous = text;
    setText('');
    showToast({
      message: 'Cleared the transcript.',
      action: {
        label: 'Undo',
        onClick: () => setText((current) => (current.trim() ? mergeDictation(previous, current) : previous)),
      },
    });
  };

  const listening = status === 'listening';
  const transcribing = groqMode && groqPending > 0;
  const finishing = transcribing && !listening;
  const voiceAvailable = groqMode ? groqCapable : supported;
  const words = countWords(text);
  const hasText = text.trim().length > 0;
  const groqHint = groqMode && listening ? (groqPending > 0 ? 'Transcribing…' : 'Listening… speak now.') : '';
  const ghost = interim || groqHint;
  const statusLabel = listening ? 'Listening' : transcribing ? 'Transcribing…' : 'Ready';
  const micLabel = starting
    ? 'Starting…'
    : listening
      ? 'Stop listening'
      : finishing
        ? 'Transcribing…'
        : 'Start listening';

  return (
    <div className="tool-page dictate-page">
      <ToolHeader tool={tool} />

      {!groqMode && !supported && (
        <div className="notice notice--warn" role="status">
          <Info size={18} aria-hidden="true" />
          Voice typing is not built into this browser. Open Tibbet in Microsoft Edge, Google Chrome, Firefox 160+, or
          Safari on a device with a microphone. Or add your own Groq key to record and transcribe here.
        </div>
      )}
      {groqMode && !groqCapable && (
        <div className="notice notice--warn" role="status">
          <Info size={18} aria-hidden="true" />
          Groq voice needs microphone recording, which this browser does not offer. Remove the key to use browser speech,
          or open Tibbet in a newer browser.
        </div>
      )}
      {error && (
        <div className="notice notice--warn dictate-error" role="alert">
          <Info size={18} aria-hidden="true" />
          {error}
        </div>
      )}

      <div className="dictate-layout">
        <section className="paper-card dictate-stage" aria-label="Dictation">
          <div className="dictate-bar">
            <span
              className={`status-pill ${listening || transcribing ? 'status-pill--speaking' : ''}`}
              role="status"
              aria-live="polite"
            >
              {statusLabel}
            </span>
            <div className="dictate-bar-tools">
              <select
                className="select dictate-lang"
                value={lang}
                onChange={(event) => setLang(event.target.value)}
                disabled={listening}
                aria-label="Language"
                title={listening ? 'Stop listening to change the language' : 'Language'}
              >
                {DICTATE_LANGUAGES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                role="switch"
                aria-checked={commandsOn}
                className={`dictate-switch ${commandsOn ? 'is-on' : ''}`}
                onClick={() => setCommandsOn((value) => !value)}
                title="Say “insert comma”, “insert period”, or “insert new line”"
              >
                <span className="dictate-switch-dot" aria-hidden="true" />
                Voice commands
              </button>
              <button
                type="button"
                className={`dictate-groq-toggle ${groqMode ? 'is-on' : ''}`}
                aria-expanded={keyPanelOpen}
                aria-controls="dictate-groq-panel"
                onClick={() => {
                  setKeyPanelOpen((value) => !value);
                  setKeyNotice(null);
                }}
                title={groqMode ? 'Groq voice is on. Open settings.' : 'Use your own Groq API key for dictation'}
              >
                <KeyRound size={15} aria-hidden="true" />
                {groqMode ? 'Groq voice on' : 'Add Groq key'}
              </button>
            </div>
          </div>

          {keyPanelOpen && (
            <section id="dictate-groq-panel" className="dictate-groq-panel" aria-label="Groq voice settings">
              {groqMode ? (
                <>
                  <div className="dictate-groq-head">
                    <span className="dictate-groq-on">
                      <ShieldCheck size={16} aria-hidden="true" />
                      Groq voice is on
                    </span>
                    <button ref={removeKeyRef} type="button" className="btn btn--ghost btn--small" onClick={handleRemoveKey}>
                      Remove key
                    </button>
                  </div>
                  <p className="dictate-groq-copy">
                    While you listen, Tibbet records audio and sends it to Groq to become text. Your key is saved in this
                    browser and is sent only to Groq. Audio is handled under{' '}
                    <a className="dictate-groq-link" href={GROQ_PRIVACY_URL} target="_blank" rel="noreferrer">
                      Groq’s privacy policy
                    </a>
                    .
                  </p>
                </>
              ) : (
                <>
                  <div className="dictate-groq-head">
                    <div>
                      <h2>Use your own Groq key</h2>
                      <p className="dictate-groq-copy">
                        With a Groq key, Dictate records while you speak and sends the audio to Groq to become text.
                        Words appear about every 10 seconds as you pause, and right away when you stop. Your key stays
                        in this browser.
                      </p>
                    </div>
                    <a className="dictate-groq-link" href={GROQ_KEYS_URL} target="_blank" rel="noreferrer">
                      Get a Groq key ↗
                    </a>
                  </div>
                  <form
                    className="dictate-groq-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void handleSaveKey();
                    }}
                  >
                    <label className="sr-only" htmlFor="dictate-groq-key">
                      Groq API key
                    </label>
                    <div className="dictate-key-field">
                      <input
                        ref={keyInputRef}
                        id="dictate-groq-key"
                        className="dictate-key-input"
                        type={keyVisible ? 'text' : 'password'}
                        value={keyInput}
                        onChange={(event) => {
                          setKeyInput(event.target.value);
                          if (keyNotice?.tone === 'bad') setKeyNotice(null);
                        }}
                        placeholder="gsk_…"
                        autoComplete="off"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck={false}
                        disabled={keyChecking}
                        aria-describedby="dictate-groq-note"
                      />
                      <button
                        type="button"
                        className="btn btn--icon-ghost dictate-key-eye"
                        onClick={() => setKeyVisible((value) => !value)}
                        aria-label={keyVisible ? 'Hide key' : 'Show key'}
                        title={keyVisible ? 'Hide key' : 'Show key'}
                      >
                        {keyVisible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                      </button>
                    </div>
                    <button
                      type="submit"
                      className="btn btn--dark btn--small"
                      disabled={keyChecking || keyInput.trim().length === 0}
                    >
                      {keyChecking ? 'Checking…' : 'Save key'}
                    </button>
                  </form>
                  <p id="dictate-groq-note" className="dictate-groq-note">
                    Your key is stored only in this browser and is sent only to Groq. Groq bills each request to your
                    Groq account, with a 10-second minimum. Groq handles the audio under{' '}
                    <a className="dictate-groq-link" href={GROQ_PRIVACY_URL} target="_blank" rel="noreferrer">
                      Groq’s privacy policy
                    </a>
                    .
                  </p>
                </>
              )}
              {keyNotice && (
                <p
                  className={`dictate-groq-notice ${keyNotice.tone === 'ok' ? 'is-ok' : 'is-bad'}`}
                  role={keyNotice.tone === 'bad' ? 'alert' : 'status'}
                >
                  {keyNotice.text}
                </p>
              )}
              {groqMode && !groqCapable && (
                <p className="dictate-groq-notice is-bad" role="alert">
                  This browser cannot record audio, so Groq voice cannot run here.
                </p>
              )}
            </section>
          )}

          <div className={`dictate-paper ${listening ? 'is-live' : ''}`} role="region" aria-label="Transcript">
            {hasText ? (
              <>
                <textarea
                  ref={transcriptRef}
                  className="dictate-transcript"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  aria-label="Transcript text. You can edit it."
                  spellCheck
                />
                {ghost && (
                  <p className="dictate-interim" aria-hidden="true">
                    {!/\s$/.test(text) && !/^[.,!?;:]/.test(ghost) ? ' ' : ''}
                    {ghost}
                  </p>
                )}
              </>
            ) : ghost ? (
              <p className="dictate-interim dictate-interim--solo" aria-hidden="true">
                {ghost}
              </p>
            ) : (
              <div className="dictate-placeholder">
                <span className="dictate-placeholder-icon" aria-hidden="true">
                  <Mic size={25} strokeWidth={2} />
                </span>
                <h2>{listening ? 'Listening…' : transcribing ? 'Transcribing…' : 'What you say shows up here.'}</h2>
                <p>
                  {listening
                    ? 'Speak at a normal pace. Pause between sentences for the best results.'
                    : transcribing
                      ? 'Groq is turning your words into text. They will show up here in a moment.'
                      : groqMode
                        ? 'Press Start listening and speak. Groq writes the words as you pause, and right away when you stop.'
                        : 'Press Start listening, allow the microphone, and speak at a normal pace.'}
                </p>
              </div>
            )}
          </div>

          <div className="dictate-controls">
            <button
              type="button"
              className={`btn btn--large dictate-mic-btn ${listening ? 'is-live' : 'btn--dark'}`}
              onClick={toggleListening}
              disabled={!voiceAvailable || starting || finishing}
              aria-pressed={listening}
            >
              {listening ? (
                <Square size={15} fill="currentColor" aria-hidden="true" />
              ) : (
                <Mic size={18} aria-hidden="true" />
              )}
              {micLabel}
            </button>
            <div className="dictate-action-row">
              <button type="button" className="btn btn--ghost btn--small" onClick={() => void handleCopy()} disabled={!hasText}>
                {copied ? <Check size={15} strokeWidth={2.8} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                {copied ? 'Copied!' : 'Copy text'}
              </button>
              <button type="button" className="btn btn--ghost btn--small" onClick={handleSave} disabled={!hasText}>
                <StickyNote size={15} aria-hidden="true" />
                Save to Snippets
              </button>
              <button
                type="button"
                className="btn btn--icon-ghost"
                onClick={handleClear}
                disabled={!hasText && !interim}
                aria-label="Clear transcript"
                title="Clear transcript"
              >
                <Trash2 size={17} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="dictate-foot">
            <span aria-live="off">
              {words} {pluralize(words, 'word', 'words')} · {formatClock(elapsed)}
            </span>
            <span className="kbd-hint">Draft saved on this device</span>
          </div>
        </section>

        <aside className="dictate-side">
          <section className={`paper-card dictate-cheats ${commandsOn ? '' : 'is-off'}`} aria-label="Voice commands">
            <p className="eyebrow">Voice commands</p>
            <h2>Say “insert” first.</h2>
            <p className="dictate-cheats-lead">
              {commandsOn
                ? 'Speak one of these to add punctuation or start a new line. Ordinary words like “period” stay as words.'
                : 'Voice commands are off. Turn them on in the bar to use these words while you dictate.'}
            </p>
            <ul className="dictate-commands">
              {DICTATE_COMMANDS.map((command) => (
                <li key={command.say}>
                  <span className="dictate-say">“{command.say}”</span>
                  <span className="dictate-does">{command.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="paper-card dictate-tips" aria-label="Dictation tips">
            <p className="eyebrow">Good to know</p>
            <ul>
              <li>Speak at a normal pace and pause between sentences.</li>
              <li>After you speak, click the text to fix any word by hand.</li>
              <li>A headset or a quiet room means fewer slips.</li>
              <li>Edge, Chrome, Firefox 160+, and Safari include voice typing. Drafts survive a reload.</li>
            </ul>
          </section>
        </aside>
      </div>

      <p className="privacy-strip">
        <ShieldCheck size={16} aria-hidden="true" />
        <span>
          {groqMode ? (
            <>
              Groq voice is on. While you listen, Tibbet records audio and sends it to Groq (api.groq.com) with the key
              saved in this browser. Groq turns it into text under{' '}
              <a className="dictate-groq-link" href={GROQ_PRIVACY_URL} target="_blank" rel="noreferrer">
                Groq’s privacy policy
              </a>
              . Tibbet has no server and never sees your audio or key. Your draft stays in this browser.
            </>
          ) : (
            <>
              Dictate uses your browser’s speech recognition. Edge and Chrome usually send audio to their speech service
              to turn it into text; Firefox 160 and later do it on your device. Other browsers follow their own speech
              settings. Tibbet does not receive, keep, or send your audio. Your draft stays in this browser.
            </>
          )}
        </span>
      </p>
    </div>
  );
}
