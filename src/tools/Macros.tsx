import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  ExternalLink,
  Link2,
  Mail,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
  Workflow,
} from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { useToast } from '../components/Toast';
import { TOOL_BY_ID } from '../tools';
import { copyText } from '../lib/clipboard';
import { pluralize } from '../lib/format';
import { loadJSON, saveJSON } from '../lib/storage';
import {
  MACROS_KEY,
  buildMacroPlan,
  emptyStep,
  makeLocalId,
  sanitizeMacros,
  starterMacros,
  summarizeMacro,
  validateMacro,
  type Macro,
  type MacroError,
  type MacroStep,
  type MacroStepType,
  type MacroTarget,
} from '../lib/macros';

type RunResult = {
  macroId: string;
  copies: number;
  copied: number;
  targets: number;
  opened: number;
  blocked: MacroTarget[];
};

const STEP_LABEL: Record<MacroStepType, string> = {
  link: 'Open link',
  email: 'Draft email',
  copy: 'Copy text',
};

const STEP_ICON: Record<MacroStepType, typeof Link2> = {
  link: Link2,
  email: Mail,
  copy: Copy,
};

function loadMacros(): Macro[] {
  return sanitizeMacros(loadJSON<unknown>(MACROS_KEY, null)) ?? starterMacros();
}

function describeRun(result: RunResult): string[] {
  const notes: string[] = [];
  if (result.copies > 0) {
    if (result.copied < result.copies) {
      notes.push(`Copied ${result.copied} of ${result.copies} text blocks.`);
    } else if (result.copies === 1) {
      notes.push('Copied 1 text block to the clipboard.');
    } else {
      notes.push(`Copied ${result.copies} text blocks in order. The clipboard holds the last one.`);
    }
  }
  if (result.opened > 0) notes.push(`Opened ${result.opened} ${pluralize(result.opened, 'tab', 'tabs')}.`);
  if (result.targets === 0 && result.copies === 0) notes.push('Nothing ran.');
  return notes;
}

export function Macros() {
  const tool = TOOL_BY_ID.get('macros')!;
  const showToast = useToast();
  const [initialMacros] = useState<Macro[]>(loadMacros);
  const [macros, setMacros] = useState<Macro[]>(initialMacros);
  const [selectedId, setSelectedId] = useState<string | null>(() => initialMacros[0]?.id ?? null);
  const [errors, setErrors] = useState<MacroError[]>([]);
  const [result, setResult] = useState<RunResult | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveJSON(MACROS_KEY, macros);
  }, [macros]);

  useEffect(() => {
    setErrors([]);
    setResult(null);
  }, [selectedId]);

  const selected = macros.find((macro) => macro.id === selectedId) ?? null;

  const editSelected = (updater: (macro: Macro) => Macro) => {
    if (!selectedId) return;
    setMacros((previous) =>
      previous.map((macro) => (macro.id === selectedId ? { ...updater(macro), updatedAt: Date.now() } : macro)),
    );
    setErrors([]);
    setResult(null);
  };

  const updateStep = (stepId: string, patch: Partial<Pick<MacroStep, 'url' | 'text' | 'to' | 'subject' | 'body'>>) => {
    editSelected((macro) => ({
      ...macro,
      steps: macro.steps.map((step) => (step.id === stepId ? { ...step, ...patch } : step)),
    }));
  };

  const moveStep = (stepId: string, direction: -1 | 1) => {
    editSelected((macro) => {
      const index = macro.steps.findIndex((step) => step.id === stepId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= macro.steps.length) return macro;
      const steps = [...macro.steps];
      [steps[index], steps[target]] = [steps[target], steps[index]];
      return { ...macro, steps };
    });
  };

  const removeStep = (stepId: string) => {
    editSelected((macro) => ({ ...macro, steps: macro.steps.filter((step) => step.id !== stepId) }));
  };

  const addStep = (type: MacroStepType) => {
    if (!selectedId) return;
    const step = emptyStep(type);
    editSelected((macro) => ({ ...macro, steps: [...macro.steps, step] }));
    window.requestAnimationFrame(() => {
      const node = document.getElementById(`macro-step-${step.id}`);
      if (!node) return;
      node.scrollIntoView({ block: 'nearest' });
      node.querySelector<HTMLElement>('input, textarea')?.focus();
    });
  };

  const addMacro = () => {
    const next: Macro = { id: makeLocalId('macro'), title: '', steps: [], updatedAt: Date.now() };
    setMacros((previous) => [next, ...previous]);
    setSelectedId(next.id);
    setErrors([]);
    setResult(null);
    window.requestAnimationFrame(() => titleRef.current?.focus());
  };

  const deleteSelected = () => {
    if (!selected) return;
    const index = macros.findIndex((macro) => macro.id === selected.id);
    if (index < 0) return;
    const removed = selected;
    const next = macros.filter((macro) => macro.id !== removed.id);
    setMacros(next);
    setSelectedId(next[Math.min(index, next.length - 1)]?.id ?? null);
    showToast({
      message: `Deleted “${removed.title.trim() || 'Untitled macro'}”.`,
      action: {
        label: 'Undo',
        onClick: () => {
          setMacros((previous) => {
            if (previous.some((macro) => macro.id === removed.id)) return previous;
            const restored = [...previous];
            restored.splice(Math.min(index, restored.length), 0, removed);
            return restored;
          });
          setSelectedId(removed.id);
        },
      },
    });
  };

  const runMacro = async () => {
    if (!selected) return;
    const problems = validateMacro(selected);
    if (problems.length > 0) {
      setErrors(problems);
      setResult(null);
      showToast(problems[0].message);
      const firstStep = problems.find((problem) => problem.stepId)?.stepId;
      if (firstStep) {
        window.requestAnimationFrame(() => {
          document.getElementById(`macro-step-${firstStep}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
      }
      return;
    }

    setErrors([]);
    const plan = buildMacroPlan(selected);
    const label = selected.title.trim() || 'Untitled macro';

    let copied = 0;
    for (const body of plan.copies) {
      const ok = await copyText(body);
      if (ok) copied += 1;
    }
    const copyFailed = copied < plan.copies.length;

    let opened = 0;
    const blocked: MacroTarget[] = [];
    for (const target of plan.targets) {
      let win: Window | null = null;
      try {
        win = window.open(target.url, '_blank');
      } catch {
        win = null;
      }
      if (win) {
        try {
          win.opener = null;
        } catch {
          // Cross-origin windows may refuse this; the new tab is still fine.
        }
        opened += 1;
      } else {
        blocked.push(target);
      }
    }

    const nextResult: RunResult = {
      macroId: selected.id,
      copies: plan.copies.length,
      copied,
      targets: plan.targets.length,
      opened,
      blocked,
    };
    setResult(nextResult);

    const parts: string[] = [];
    if (plan.copies.length > 0) {
      if (copied === 0) parts.push('copy was blocked');
      else if (copyFailed) parts.push(`copied ${copied} of ${plan.copies.length} text blocks`);
      else if (plan.copies.length === 1) parts.push('copied 1 text block');
      else parts.push(`copied ${plan.copies.length} text blocks (the last one stays on the clipboard)`);
    }
    if (opened > 0) parts.push(`opened ${opened} ${pluralize(opened, 'tab', 'tabs')}`);
    if (blocked.length > 0) parts.push(`${blocked.length} ${pluralize(blocked.length, 'tab', 'tabs')} blocked`);
    if (parts.length === 0) parts.push('nothing to run');

    showToast({
      message: `“${label}”: ${parts.join(', ')}.`,
      tone: copyFailed || blocked.length > 0 ? 'default' : 'success',
    });
  };

  const errorByStep = new Map(errors.filter((error) => error.stepId).map((error) => [error.stepId, error.message] as const));
  const generalError = errors.find((error) => !error.stepId)?.message;
  const activeResult = selected && result?.macroId === selected.id ? result : null;
  const activeResultTrouble = activeResult ? activeResult.copied < activeResult.copies || activeResult.blocked.length > 0 : false;
  const macShortcut =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl';

  return (
    <div className="tool-page macros-page">
      <ToolHeader tool={tool} />

      <div className="macros-layout">
        <section className="paper-card macros-list-card" aria-label="Saved macros">
          <div className="macros-list-head">
            <div>
              <h2>Your macros</h2>
              <p>
                {macros.length} {pluralize(macros.length, 'macro', 'macros')}, saved on this device
              </p>
            </div>
            <button type="button" className="btn btn--dark btn--small" onClick={addMacro}>
              <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
              New
            </button>
          </div>

          {macros.length > 0 ? (
            <ul className="macro-items">
              {macros.map((macro) => {
                const active = macro.id === selectedId;
                return (
                  <li key={macro.id}>
                    <button
                      type="button"
                      className={`macro-item ${active ? 'is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => setSelectedId(macro.id)}
                    >
                      <span className="macro-item-title">{macro.title.trim() || 'Untitled macro'}</span>
                      <span className="macro-item-summary">{summarizeMacro(macro)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="snippets-empty-list">
              <Workflow size={26} aria-hidden="true" />
              <p>No macros yet.</p>
              <button type="button" className="btn btn--dark btn--small" onClick={addMacro}>
                <Plus size={16} aria-hidden="true" />
                Add your first macro
              </button>
            </div>
          )}

          <p className="macros-list-foot">
            A macro runs only when you press Run. Text copies first, then links and email drafts open in new tabs.
            Browsers allow one new tab per click unless you allow pop-ups for Tibbet.
          </p>
        </section>

        <section
          className="paper-card macros-editor-card"
          aria-label="Macro editor"
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
              event.preventDefault();
              void runMacro();
            }
          }}
        >
          {selected ? (
            <>
              <div className="macros-editor-top">
                <input
                  ref={titleRef}
                  className="macro-title-input"
                  value={selected.title}
                  onChange={(event) => editSelected((macro) => ({ ...macro, title: event.target.value }))}
                  placeholder="Macro name"
                  aria-label="Macro name"
                  maxLength={60}
                />
                <div className="macros-editor-actions">
                  <button type="button" className="btn btn--dark btn--small macro-run-btn" onClick={() => void runMacro()}>
                    <Play size={14} fill="currentColor" aria-hidden="true" />
                    Run macro
                  </button>
                  <button
                    type="button"
                    className="btn btn--icon-ghost"
                    onClick={deleteSelected}
                    aria-label="Delete macro"
                    title="Delete macro"
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {selected.steps.length > 0 ? (
                <ol className="macro-steps">
                  {selected.steps.map((step, index) => {
                    const TypeIcon = STEP_ICON[step.type];
                    const stepError = errorByStep.get(step.id) ?? null;
                    const number = index + 1;
                    return (
                      <li
                        key={step.id}
                        id={`macro-step-${step.id}`}
                        className={`macro-step ${stepError ? 'has-error' : ''}`}
                      >
                        <div className="macro-step-head">
                          <span className={`macro-step-type macro-step-type--${step.type}`}>
                            <TypeIcon size={13} aria-hidden="true" />
                            {STEP_LABEL[step.type]}
                          </span>
                          <div className="macro-step-tools">
                            <button
                              type="button"
                              className="btn--icon-ghost macro-step-tool"
                              onClick={() => moveStep(step.id, -1)}
                              disabled={index === 0}
                              aria-label={`Move step ${number} up`}
                              title="Move up"
                            >
                              <ArrowUp size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn--icon-ghost macro-step-tool"
                              onClick={() => moveStep(step.id, 1)}
                              disabled={index === selected.steps.length - 1}
                              aria-label={`Move step ${number} down`}
                              title="Move down"
                            >
                              <ArrowDown size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn--icon-ghost macro-step-tool"
                              onClick={() => removeStep(step.id)}
                              aria-label={`Remove step ${number}`}
                              title="Remove step"
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {step.type === 'link' && (
                          <label className="macro-field">
                            <span className="macro-field-label">Web address</span>
                            <input
                              className="macro-input"
                              type="text"
                              inputMode="url"
                              autoComplete="off"
                              spellCheck={false}
                              value={step.url}
                              onChange={(event) => updateStep(step.id, { url: event.target.value })}
                              placeholder="https://calendar.google.com"
                              aria-invalid={stepError ? true : undefined}
                            />
                          </label>
                        )}

                        {step.type === 'copy' && (
                          <label className="macro-field">
                            <span className="macro-field-label">Text to copy</span>
                            <textarea
                              className="macro-textarea"
                              value={step.text}
                              onChange={(event) => updateStep(step.id, { text: event.target.value })}
                              placeholder="Text that goes on your clipboard"
                              rows={Math.min(6, Math.max(2, step.text.split('\n').length))}
                              aria-invalid={stepError ? true : undefined}
                            />
                          </label>
                        )}

                        {step.type === 'email' && (
                          <>
                            <div className="macro-field-row">
                              <label className="macro-field">
                                <span className="macro-field-label">To</span>
                                <input
                                  className="macro-input"
                                  type="text"
                                  inputMode="email"
                                  autoComplete="off"
                                  spellCheck={false}
                                  value={step.to}
                                  onChange={(event) => updateStep(step.id, { to: event.target.value })}
                                  placeholder="name@example.com"
                                  aria-invalid={stepError ? true : undefined}
                                />
                              </label>
                              <label className="macro-field">
                                <span className="macro-field-label">Subject</span>
                                <input
                                  className="macro-input"
                                  type="text"
                                  value={step.subject}
                                  onChange={(event) => updateStep(step.id, { subject: event.target.value })}
                                  placeholder="Quick follow-up"
                                />
                              </label>
                            </div>
                            <label className="macro-field">
                              <span className="macro-field-label">Message</span>
                              <textarea
                                className="macro-textarea"
                                value={step.body}
                                onChange={(event) => updateStep(step.id, { body: event.target.value })}
                                placeholder="Write the email body"
                                rows={3}
                              />
                            </label>
                          </>
                        )}

                        {stepError && (
                          <p className="macro-step-error" role="alert">
                            {stepError}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <div className="macros-empty-steps">
                  <strong>No steps yet.</strong>
                  <span>Add a link to open, an email draft, or text to copy. Steps run from top to bottom.</span>
                  {generalError && (
                    <p className="macro-step-error" role="alert">
                      {generalError}
                    </p>
                  )}
                </div>
              )}

              <div className="macro-add-row">
                <span className="macro-add-label">Add step</span>
                <button type="button" className="chip-btn" onClick={() => addStep('link')}>
                  <Link2 size={14} aria-hidden="true" />
                  Open link
                </button>
                <button type="button" className="chip-btn" onClick={() => addStep('email')}>
                  <Mail size={14} aria-hidden="true" />
                  Draft email
                </button>
                <button type="button" className="chip-btn" onClick={() => addStep('copy')}>
                  <Copy size={14} aria-hidden="true" />
                  Copy text
                </button>
              </div>

              {activeResult && (
                <div className={`macro-result ${activeResultTrouble ? 'is-warn' : ''}`} role="status">
                  <strong>Last run</strong>
                  <p>{describeRun(activeResult).join(' ')}</p>
                  {activeResult.blocked.length > 0 && (
                    <>
                      <p>
                        Your browser blocked {activeResult.blocked.length}{' '}
                        {pluralize(activeResult.blocked.length, 'tab', 'tabs')}. Select{' '}
                        {activeResult.blocked.length === 1 ? 'the link' : 'the links'} below to open{' '}
                        {activeResult.blocked.length === 1 ? 'it' : 'them'} by hand. Allow pop-ups for Tibbet to open more tabs
                        at once.
                      </p>
                      <div className="macro-result-links">
                        {activeResult.blocked.map((target, index) => (
                          <a
                            key={`${target.url}-${index}`}
                            className="macro-result-link"
                            href={target.url}
                            target={target.kind === 'link' ? '_blank' : undefined}
                            rel={target.kind === 'link' ? 'noreferrer' : undefined}
                          >
                            <ExternalLink size={13} aria-hidden="true" />
                            <span>{target.label}</span>
                          </a>
                        ))}
                      </div>
                    </>
                  )}
                  {activeResult.copied < activeResult.copies && (
                    <p>Copy was blocked. Press Run macro again, or copy the text by hand.</p>
                  )}
                </div>
              )}

              <div className="macros-editor-foot">
                <span>Auto-saved on this device</span>
                <span className="kbd-hint">{macShortcut} + Enter runs the macro</span>
              </div>
            </>
          ) : (
            <div className="snippets-empty-editor">
              <span className="empty-badge">
                <Workflow size={28} aria-hidden="true" />
              </span>
              <h2>Build a one-click routine.</h2>
              <p>Open your usual tabs, start an email draft, and copy a block of text, all from one button.</p>
              <button type="button" className="btn btn--dark" onClick={addMacro}>
                <Plus size={17} aria-hidden="true" />
                New macro
              </button>
            </div>
          )}
        </section>
      </div>

      <p className="privacy-strip">
        <ShieldCheck size={16} aria-hidden="true" />
        Macros stay in this browser. When you press Run, Tibbet copies the text you chose and asks the browser to open
        your links and email drafts in new tabs. If a tab is blocked, Tibbet shows it as a link you can select.
      </p>
    </div>
  );
}
