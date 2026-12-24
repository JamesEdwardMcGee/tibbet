import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ClipboardPaste, Copy, Eraser, ShieldCheck, Sparkles } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { useToast } from '../components/Toast';
import { TOOL_BY_ID } from '../tools';
import {
  CLEAN_OPTIONS,
  DEFAULT_CLEAN_OPTIONS,
  SAMPLE_MESSY,
  cleanText,
  type CleanOptionKey,
  type CleanOptions,
} from '../lib/clean';
import { copyText, readClipboardText } from '../lib/clipboard';
import { pluralize } from '../lib/format';
import { loadJSON, saveJSON } from '../lib/storage';

const OPTIONS_KEY = 'tibbet.clean.options.v1';

function loadOptions(): CleanOptions {
  const stored = loadJSON<Partial<CleanOptions>>(OPTIONS_KEY, {});
  const merged: CleanOptions = { ...DEFAULT_CLEAN_OPTIONS };
  for (const option of CLEAN_OPTIONS) {
    if (typeof stored[option.key] === 'boolean') merged[option.key] = stored[option.key] as boolean;
  }
  return merged;
}

export function CleanPaste() {
  const tool = TOOL_BY_ID.get('clean-paste')!;
  const showToast = useToast();
  const [input, setInput] = useState('');
  const [options, setOptions] = useState<CleanOptions>(loadOptions);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const result = useMemo(() => cleanText(input, options), [input, options]);

  useEffect(() => {
    saveJSON(OPTIONS_KEY, options);
  }, [options]);

  const toggleOption = (key: CleanOptionKey) => {
    setOptions((previous) => ({ ...previous, [key]: !previous[key] }));
  };

  const clearInput = () => {
    setInput('');
    inputRef.current?.focus();
  };

  const loadSample = () => {
    setInput(SAMPLE_MESSY);
    inputRef.current?.focus();
  };

  const pasteFromClipboard = async () => {
    const text = await readClipboardText();
    if (text !== null && text.length > 0) {
      setInput(text);
      showToast({ message: 'Pasted from your clipboard.', tone: 'success' });
      return;
    }
    inputRef.current?.focus();
    showToast('Press Ctrl+V (or ⌘V) in the messy box to paste.');
  };

  const handleCopy = async () => {
    if (!result.text) {
      showToast('Add some messy text first.');
      return;
    }
    const ok = await copyText(result.text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      showToast({
        message: result.fixes > 0 ? `Copied clean text. ${result.fixes} ${pluralize(result.fixes, 'fix', 'fixes')} applied.` : 'Copied clean text.',
        tone: 'success',
      });
    } else {
      showToast('Copy was blocked. Select the clean text and copy it by hand.');
    }
  };

  const statsLeft = input
    ? result.fixes > 0
      ? `${result.fixes} ${pluralize(result.fixes, 'fix', 'fixes')}`
      : 'Nothing to fix'
    : 'Ready when you are';
  const statsRight = input
    ? `${result.wordCount} ${pluralize(result.wordCount, 'word', 'words')} · ${result.removed > 0 ? `${result.removed} fewer characters` : 'same length'}`
    : '';

  return (
    <div className="tool-page">
      <ToolHeader tool={tool} />

      <section className="paper-card clean-recipe" aria-labelledby="recipe-title">
        <div className="clean-recipe-head">
          <div>
            <h2 id="recipe-title">Clean-up recipe</h2>
            <p>Pick what to tidy. The result updates as you type.</p>
          </div>
          <button type="button" className="text-btn" onClick={() => setOptions(DEFAULT_CLEAN_OPTIONS)}>
            Reset recipe
          </button>
        </div>
        <div className="toggle-grid">
          {CLEAN_OPTIONS.map((option) => {
            const on = options[option.key];
            return (
              <button
                key={option.key}
                type="button"
                role="switch"
                aria-checked={on}
                className={`toggle-chip ${on ? 'is-on' : ''}`}
                onClick={() => toggleOption(option.key)}
              >
                <span className="toggle-mark" aria-hidden="true">
                  {on && <Check size={13} strokeWidth={3.4} />}
                </span>
                <span className="toggle-copy">
                  <span className="toggle-label">{option.label}</span>
                  <span className="toggle-hint">{option.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="clean-workspace" aria-label="Text cleaner">
        <div className="editor-panel editor-panel--in">
          <div className="editor-bar">
            <div className="editor-label">
              <span className="dot dot--messy" aria-hidden="true" />
              Messy in
            </div>
            <div className="editor-actions">
              <button type="button" className="chip-btn" onClick={loadSample}>
                <Sparkles size={15} aria-hidden="true" />
                Try a sample
              </button>
              <button type="button" className="chip-btn" onClick={() => void pasteFromClipboard()}>
                <ClipboardPaste size={15} aria-hidden="true" />
                Paste
              </button>
            </div>
          </div>
          <textarea
            ref={inputRef}
            className="clean-textarea"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                event.preventDefault();
                void handleCopy();
              }
            }}
            placeholder="Paste anything here: an email, a web page, a chat message…"
            aria-label="Messy text"
            spellCheck={false}
          />
          <div className="editor-foot">
            <span>{input.length} characters</span>
            {input ? (
              <button type="button" className="text-btn" onClick={clearInput}>
                <Eraser size={14} aria-hidden="true" />
                Clear
              </button>
            ) : (
              <span className="kbd-hint">Ctrl + Enter copies the result</span>
            )}
          </div>
        </div>

        <div className="editor-panel editor-panel--out">
          <div className="editor-bar">
            <div className="editor-label">
              <span className="dot dot--clean" aria-hidden="true" />
              Clean out
            </div>
            <button
              type="button"
              className="btn btn--dark btn--small"
              onClick={() => void handleCopy()}
              disabled={!result.text}
            >
              {copied ? <Check size={15} strokeWidth={2.8} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              {copied ? 'Copied!' : 'Copy clean text'}
            </button>
          </div>
          <textarea
            className="clean-textarea clean-textarea--out"
            value={result.text}
            readOnly
            placeholder="Your clean text lands here. Nothing you paste leaves this device."
            aria-label="Clean text"
            spellCheck={false}
          />
          <div className="editor-foot" aria-live="polite">
            <span>{statsLeft}</span>
            <span>{statsRight}</span>
          </div>
        </div>
      </section>

      <p className="privacy-strip">
        <ShieldCheck size={16} aria-hidden="true" />
        Everything happens in this window. Tibbet never sends your text anywhere.
      </p>
    </div>
  );
}
