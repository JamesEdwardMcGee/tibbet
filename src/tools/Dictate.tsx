import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Info, Mic, ShieldCheck, Square, StickyNote, Trash2 } from 'lucide-react';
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

const DRAFT_KEY = 'tibbet.dictate.draft.v1';
const LANG_KEY = 'tibbet.dictate.lang.v1';
const COMMANDS_KEY = 'tibbet.dictate.commands.v1';
const SNIPPETS_KEY = 'tibbet.snippets.v1';

type Status = 'idle' | 'listening';
type StoredSnippet = { id: string; title: string; body: string; updatedAt: number };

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
  const [text, setText] = useState<string>(loadDraft);
  const [interim, setInterim] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [lang, setLang] = useState<string>(loadLang);
  const [commandsOn, setCommandsOn] = useState<boolean>(loadCommands);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldListenRef = useRef(false);
  const commandsRef = useRef(commandsOn);
  const langRef = useRef(lang);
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
    if (status !== 'listening') return;
    const node = transcriptRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [text, interim, status]);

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

  const toggleListening = () => {
    if (status === 'listening') stopListening();
    else startListening();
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
  const words = countWords(text);
  const hasText = text.trim().length > 0;

  return (
    <div className="tool-page dictate-page">
      <ToolHeader tool={tool} />

      {!supported && (
        <div className="notice notice--warn" role="status">
          <Info size={18} aria-hidden="true" />
          Voice typing is not built into this browser. Open Tibbet in Microsoft Edge, Google Chrome, Firefox 160+, or Safari on a device with a microphone.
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
            <span className={`status-pill ${listening ? 'status-pill--speaking' : ''}`} role="status" aria-live="polite">
              {listening ? 'Listening' : 'Ready'}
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
            </div>
          </div>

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
                {interim && (
                  <p className="dictate-interim" aria-hidden="true">
                    {!/\s$/.test(text) && !/^[.,!?;:]/.test(interim) ? ' ' : ''}
                    {interim}
                  </p>
                )}
              </>
            ) : interim ? (
              <p className="dictate-interim dictate-interim--solo" aria-hidden="true">
                {interim}
              </p>
            ) : (
              <div className="dictate-placeholder">
                <span className="dictate-placeholder-icon" aria-hidden="true">
                  <Mic size={25} strokeWidth={2} />
                </span>
                <h2>{listening ? 'Listening…' : 'What you say shows up here.'}</h2>
                <p>
                  {listening
                    ? 'Speak at a normal pace. Pause between sentences for the best results.'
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
              disabled={!supported}
              aria-pressed={listening}
            >
              {listening ? (
                <Square size={15} fill="currentColor" aria-hidden="true" />
              ) : (
                <Mic size={18} aria-hidden="true" />
              )}
              {listening ? 'Stop listening' : 'Start listening'}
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
        Dictate uses your browser’s speech recognition. Edge and Chrome usually send audio to their speech service to turn it
        into text; Firefox 160 and later do it on your device. Other browsers follow their own speech settings. Tibbet does
        not receive, keep, or send your audio. Your draft stays in this browser.
      </p>
    </div>
  );
}
