import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Info, Pause, Play, Sparkles, Square } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { useToast } from '../components/Toast';
import { TOOL_BY_ID } from '../tools';
import { formatDurationWords, pluralize } from '../lib/format';
import { SAMPLE_READ, scoreVoice, sortVoices, splitIntoChunks } from '../lib/speech';

type Status = 'idle' | 'speaking' | 'paused';
type Highlight = { start: number; end: number };

function speechAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function ReadToMe() {
  const tool = TOOL_BY_ID.get('read-to-me')!;
  const showToast = useToast();
  const supported = useMemo(speechAvailable, []);

  const [text, setText] = useState('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState('');
  const [rate, setRate] = useState(1);
  const [status, setStatus] = useState<Status>('idle');
  const [highlight, setHighlight] = useState<Highlight | null>(null);

  const runIdRef = useRef(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLElement>(null);

  const refreshVoices = useCallback(() => {
    if (!supported) return;
    const list = window.speechSynthesis.getVoices();
    setVoices(list);
    setVoiceURI((previous) => {
      if (previous && list.some((voice) => voice.voiceURI === previous)) return previous;
      if (list.length === 0) return '';
      const best = [...list].sort((a, b) => scoreVoice(b) - scoreVoice(a) || a.name.localeCompare(b.name))[0];
      return best.voiceURI;
    });
  }, [supported]);

  useEffect(() => {
    if (!supported) return;
    refreshVoices();
    const synth = window.speechSynthesis;
    synth.addEventListener('voiceschanged', refreshVoices);
    const firstRetry = window.setTimeout(refreshVoices, 350);
    const secondRetry = window.setTimeout(refreshVoices, 1200);
    return () => {
      synth.removeEventListener('voiceschanged', refreshVoices);
      window.clearTimeout(firstRetry);
      window.clearTimeout(secondRetry);
    };
  }, [supported, refreshVoices]);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      if (supported) window.speechSynthesis.cancel();
    };
  }, [supported]);

  const stopReading = useCallback(() => {
    runIdRef.current += 1;
    if (supported) window.speechSynthesis.cancel();
    setStatus('idle');
    setHighlight(null);
  }, [supported]);

  useEffect(() => {
    const mark = markRef.current;
    const viewport = viewportRef.current;
    if (!mark || !viewport || highlight === null) return;
    const markTop = mark.offsetTop;
    const markBottom = markTop + mark.offsetHeight;
    const visibleTop = viewport.scrollTop;
    const visibleBottom = visibleTop + viewport.clientHeight;
    if (markTop < visibleTop + 24 || markBottom > visibleBottom - 24) {
      viewport.scrollTo({ top: Math.max(0, markTop - viewport.clientHeight * 0.35), behavior: 'smooth' });
    }
  }, [highlight]);

  const sortedVoices = useMemo(() => sortVoices(voices), [voices]);

  const startSpeaking = () => {
    if (!supported) {
      showToast('This browser has no read-aloud voice. Try Edge, Chrome, or Safari.');
      return;
    }
    const chunks = splitIntoChunks(text);
    if (chunks.length === 0) {
      showToast('Add some text to read first.');
      return;
    }

    const synth = window.speechSynthesis;
    const run = ++runIdRef.current;
    synth.cancel();
    setHighlight(null);
    setStatus('speaking');

    const selectedVoice = voices.find((voice) => voice.voiceURI === voiceURI) ?? null;
    const currentText = text;
    const currentRate = rate;

    let retried = false;

    const speakAll = (useSelectedVoice: boolean) => {
      if (runIdRef.current !== run) return;
      synth.cancel();

      chunks.forEach((chunk, index) => {
        const utterance = new SpeechSynthesisUtterance(chunk.text);
        const voice = useSelectedVoice ? selectedVoice : null;
        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang;
        } else if (navigator.language) {
          utterance.lang = navigator.language;
        }
        utterance.rate = currentRate;

        utterance.onboundary = (event) => {
          if (runIdRef.current !== run) return;
          if (event.name && event.name !== 'word') return;
          const start = Math.min(currentText.length, chunk.start + event.charIndex);
          let length = typeof event.charLength === 'number' && event.charLength > 0 ? event.charLength : 0;
          if (length === 0) {
            const rest = currentText.slice(start);
            const word = rest.match(/^[\p{L}\p{N}'’-]+/u);
            length = word ? word[0].length : 1;
          }
          setHighlight({ start, end: Math.min(currentText.length, start + length) });
        };

        utterance.onend = () => {
          if (runIdRef.current !== run) return;
          if (index === chunks.length - 1) {
            setStatus('idle');
            setHighlight(null);
            showToast({ message: 'Finished reading.', tone: 'success' });
          }
        };

        utterance.onerror = (event) => {
          if (runIdRef.current !== run) return;
          if (event.error === 'canceled' || event.error === 'interrupted') return;
          if (voice) {
            // The chosen voice failed to start. Retry once with the browser default.
            if (!retried) {
              retried = true;
              window.setTimeout(() => {
                if (runIdRef.current === run) speakAll(false);
              }, 80);
            }
            return;
          }
          setStatus('idle');
          setHighlight(null);
          showToast(`Read-aloud stopped (${event.error}). Try another voice.`);
        };

        synth.speak(utterance);
      });
    };

    window.setTimeout(() => {
      if (runIdRef.current !== run) return;
      speakAll(Boolean(selectedVoice));
    }, 50);
  };

  const handlePrimary = () => {
    if (!supported) return;
    if (status === 'speaking') {
      window.speechSynthesis.pause();
      setStatus('paused');
      return;
    }
    if (status === 'paused') {
      window.speechSynthesis.resume();
      setStatus('speaking');
      return;
    }
    startSpeaking();
  };

  const handleTextChange = (value: string) => {
    if (status !== 'idle') stopReading();
    setText(value);
    setHighlight(null);
  };

  const loadSample = () => {
    if (status !== 'idle') stopReading();
    setText(SAMPLE_READ);
    setHighlight(null);
  };

  const clearText = () => {
    if (status !== 'idle') stopReading();
    setText('');
    setHighlight(null);
  };

  const active = status !== 'idle';
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const listenSeconds = wordCount > 0 ? (wordCount / (170 * rate)) * 60 : 0;
  const hl = highlight && highlight.start < highlight.end && highlight.end <= text.length ? highlight : null;
  const primaryLabel = status === 'idle' ? 'Read aloud' : status === 'speaking' ? 'Pause' : 'Resume';
  const statusText = status === 'idle' ? (text.trim() ? 'Ready' : 'Waiting for text') : status === 'speaking' ? 'Reading aloud' : 'Paused';

  return (
    <div className="tool-page">
      <ToolHeader tool={tool} />

      {!supported && (
        <div className="notice notice--warn" role="status">
          <Info size={18} aria-hidden="true" />
          Read-aloud is not built into this browser. Try Microsoft Edge, Chrome, or Safari.
        </div>
      )}

      <div className="reader-layout">
        <section className="paper-card reader-input-card" aria-label="Text to read">
          <div className="card-head">
            <h2>Your text</h2>
            <div className="card-head-actions">
              <button type="button" className="chip-btn" onClick={loadSample}>
                <Sparkles size={15} aria-hidden="true" />
                Try a sample
              </button>
              {text && (
                <button type="button" className="chip-btn" onClick={clearText}>
                  <Eraser size={15} aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
          </div>
          <textarea
            className="reader-textarea"
            value={text}
            onChange={(event) => handleTextChange(event.target.value)}
            placeholder="Paste an article, a note, or a recipe here. Press Read aloud and follow along."
            aria-label="Text to read aloud"
            spellCheck
          />
          <div className="editor-foot">
            <span>
              {wordCount} {pluralize(wordCount, 'word', 'words')}
            </span>
            <span>
              {wordCount > 0 ? `About ${formatDurationWords(listenSeconds)} at ${rate.toFixed(1)}×` : 'No time limit'}
            </span>
          </div>
        </section>

        <section className="paper-card reader-stage" aria-label="Read-along view">
          <div className="card-head">
            <h2>Now reading</h2>
            <span className={`status-pill status-pill--${status}`}>{statusText}</span>
          </div>

          <div className={`reader-viewport ${active ? 'is-active' : ''}`} ref={viewportRef}>
            {text.trim() ? (
              <p className="reader-text">
                {hl ? (
                  <>
                    {text.slice(0, hl.start)}
                    <mark ref={markRef}>{text.slice(hl.start, hl.end)}</mark>
                    {text.slice(hl.end)}
                  </>
                ) : (
                  text
                )}
              </p>
            ) : (
              <div className="reader-empty">
                <span className="empty-badge" aria-hidden="true">
                  <Play size={24} />
                </span>
                <h3>Your words light up here.</h3>
                <p>Add text on the left, or load the sample. Each word is highlighted as it is read.</p>
              </div>
            )}
          </div>

          <div className="reader-controls">
            <button
              type="button"
              className="btn btn--dark reader-play"
              onClick={handlePrimary}
              disabled={!supported || (status === 'idle' && !text.trim())}
            >
              {status === 'speaking' ? (
                <Pause size={18} fill="currentColor" aria-hidden="true" />
              ) : (
                <Play size={18} fill="currentColor" aria-hidden="true" />
              )}
              {primaryLabel}
            </button>
            <button
              type="button"
              className="btn btn--icon-ghost"
              onClick={stopReading}
              disabled={status === 'idle'}
              aria-label="Stop reading"
              title="Stop"
            >
              <Square size={15} fill="currentColor" aria-hidden="true" />
            </button>
            <span className="reader-control-hint">
              {active ? 'Voice and speed are locked while reading.' : 'Pick a voice, set a pace, then press play.'}
            </span>
          </div>

          <div className="reader-settings">
            <label className="field">
              <span className="field-label">Voice</span>
              <select
                className="select"
                value={voiceURI}
                onChange={(event) => setVoiceURI(event.target.value)}
                disabled={active || voices.length === 0}
              >
                <option value="">{voices.length === 0 ? 'System default voice' : 'System default'}</option>
                {sortedVoices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} ({voice.lang}){voice.localService ? ' · on device' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="field reader-rate">
              <span className="field-label">
                Speed <strong>{rate.toFixed(1)}×</strong>
              </span>
              <input
                className="range"
                type="range"
                min={0.6}
                max={2}
                step={0.1}
                value={rate}
                onChange={(event) => setRate(Number(event.target.value))}
                disabled={active}
              />
              <span className="range-hint">
                <span>Slow</span>
                <span>Quick</span>
              </span>
            </label>
          </div>
        </section>
      </div>

      <p className="privacy-strip">
        <Info size={16} aria-hidden="true" />
        Read To Me uses the voices your browser provides. Voices marked “on device” work offline. Some browser voices
        use an internet service, so pick an on-device voice for private text.
      </p>
    </div>
  );
}
