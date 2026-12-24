import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Plus, Search, ShieldCheck, StickyNote, Trash2, X } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { useToast } from '../components/Toast';
import { TOOL_BY_ID } from '../tools';
import { copyText } from '../lib/clipboard';
import { pluralize } from '../lib/format';
import { loadJSON, saveJSON } from '../lib/storage';

const STORAGE_KEY = 'tibbet.snippets.v1';

type Snippet = {
  id: string;
  title: string;
  body: string;
  updatedAt: number;
};

function makeId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    // Fall back to a timestamp id.
  }
  return `snippet-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function starterSnippets(): Snippet[] {
  const now = Date.now();
  return [
    {
      id: 'starter-follow-up',
      title: 'Friendly follow-up',
      body: 'Hi [name],\n\nJust following up on my last note. Is there anything you need from me to move this forward?\n\nThanks,\n[your name]',
      updatedAt: now,
    },
    {
      id: 'starter-meeting-link',
      title: 'Meeting link',
      body: 'Join the call: [link]\nDial-in: [number]\nPasscode: [code]',
      updatedAt: now - 1,
    },
    {
      id: 'starter-address',
      title: 'My address',
      body: 'Flat / Street\nTown or city\nPostcode',
      updatedAt: now - 2,
    },
  ];
}

function loadSnippets(): Snippet[] {
  const stored = loadJSON<unknown>(STORAGE_KEY, null);
  if (Array.isArray(stored)) {
    return stored
      .filter((item): item is Snippet => {
        if (typeof item !== 'object' || item === null) return false;
        const record = item as Record<string, unknown>;
        return typeof record.id === 'string' && typeof record.title === 'string' && typeof record.body === 'string';
      })
      .map((item) => ({ ...item, updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : 0 }));
  }
  return starterSnippets();
}

function previewText(body: string): string {
  const line = body.replace(/\s+/g, ' ').trim();
  return line.length > 0 ? line : 'No text yet';
}

export function Snippets() {
  const tool = TOOL_BY_ID.get('snippets')!;
  const showToast = useToast();
  const [snippets, setSnippets] = useState<Snippet[]>(loadSnippets);
  const [selectedId, setSelectedId] = useState<string | null>(() => loadSnippets()[0]?.id ?? null);
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveJSON(STORAGE_KEY, snippets);
  }, [snippets]);

  useEffect(() => {
    setCopied(false);
  }, [selectedId]);

  const selected = snippets.find((snippet) => snippet.id === selectedId) ?? null;

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = needle
      ? snippets.filter(
          (snippet) =>
            snippet.title.toLowerCase().includes(needle) || snippet.body.toLowerCase().includes(needle),
        )
      : snippets;
    return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  }, [snippets, query]);

  const addSnippet = () => {
    const next: Snippet = { id: makeId(), title: '', body: '', updatedAt: Date.now() };
    setSnippets((previous) => [next, ...previous]);
    setSelectedId(next.id);
    setQuery('');
    window.requestAnimationFrame(() => titleRef.current?.focus());
  };

  const updateSelected = (patch: Partial<Pick<Snippet, 'title' | 'body'>>) => {
    if (!selectedId) return;
    setSnippets((previous) =>
      previous.map((snippet) =>
        snippet.id === selectedId ? { ...snippet, ...patch, updatedAt: Date.now() } : snippet,
      ),
    );
  };

  const copySelected = async () => {
    if (!selected) return;
    if (!selected.body.trim()) {
      showToast('This snippet is empty. Add some text first.');
      return;
    }
    const ok = await copyText(selected.body);
    if (!ok) {
      showToast('Copy was blocked. Select the text and copy it by hand.');
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
    showToast({
      message: `Copied “${selected.title.trim() || 'Untitled snippet'}”.`,
      tone: 'success',
    });
  };

  const deleteSelected = () => {
    if (!selected) return;
    const index = snippets.findIndex((snippet) => snippet.id === selected.id);
    if (index < 0) return;
    const removed = selected;
    const next = snippets.filter((snippet) => snippet.id !== removed.id);
    setSnippets(next);
    setSelectedId(next[Math.min(index, next.length - 1)]?.id ?? null);
    showToast({
      message: `Deleted “${removed.title.trim() || 'Untitled snippet'}”.`,
      action: {
        label: 'Undo',
        onClick: () => {
          setSnippets((previous) => {
            if (previous.some((snippet) => snippet.id === removed.id)) return previous;
            const restored = [...previous];
            restored.splice(Math.min(index, restored.length), 0, removed);
            return restored;
          });
          setSelectedId(removed.id);
        },
      },
    });
  };

  const wordCount = selected ? (selected.body.trim() ? selected.body.trim().split(/\s+/).length : 0) : 0;

  return (
    <div className="tool-page">
      <ToolHeader tool={tool} />

      <div className="snippets-layout">
        <section className="paper-card snippets-list-card" aria-label="Saved snippets">
          <div className="snippets-list-head">
            <div>
              <h2>Your snippets</h2>
              <p>
                {snippets.length} {pluralize(snippets.length, 'snippet', 'snippets')}, saved on this device
              </p>
            </div>
            <button type="button" className="btn btn--dark btn--small" onClick={addSnippet}>
              <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
              New
            </button>
          </div>

          <label className="search-field">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search snippets</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search snippets"
            />
            {query && (
              <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label="Clear search">
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </label>

          {filtered.length > 0 ? (
            <ul className="snippet-items">
              {filtered.map((snippet) => {
                const active = snippet.id === selectedId;
                return (
                  <li key={snippet.id}>
                    <button
                      type="button"
                      className={`snippet-item ${active ? 'is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => setSelectedId(snippet.id)}
                    >
                      <span className="snippet-item-title">{snippet.title.trim() || 'Untitled snippet'}</span>
                      <span className="snippet-item-preview">{previewText(snippet.body)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="snippets-empty-list">
              <StickyNote size={26} aria-hidden="true" />
              <p>{snippets.length === 0 ? 'No snippets yet.' : `No snippets match “${query.trim()}”.`}</p>
              {snippets.length > 0 && query && (
                <button type="button" className="text-btn" onClick={() => setQuery('')}>
                  Clear search
                </button>
              )}
              {snippets.length === 0 && (
                <button type="button" className="btn btn--dark btn--small" onClick={addSnippet}>
                  <Plus size={16} aria-hidden="true" />
                  Add your first snippet
                </button>
              )}
            </div>
          )}
        </section>

        <section className="paper-card snippets-editor-card" aria-label="Snippet editor">
          {selected ? (
            <>
              <div className="snippets-editor-top">
                <input
                  ref={titleRef}
                  className="snippet-title-input"
                  value={selected.title}
                  onChange={(event) => updateSelected({ title: event.target.value })}
                  placeholder="Snippet name"
                  aria-label="Snippet name"
                  maxLength={80}
                />
                <div className="snippets-editor-actions">
                  <button type="button" className="btn btn--dark btn--small" onClick={() => void copySelected()}>
                    {copied ? (
                      <Check size={15} strokeWidth={2.8} aria-hidden="true" />
                    ) : (
                      <Copy size={15} aria-hidden="true" />
                    )}
                    {copied ? 'Copied!' : 'Copy text'}
                  </button>
                  <button
                    type="button"
                    className="btn btn--icon-ghost"
                    onClick={deleteSelected}
                    aria-label="Delete snippet"
                    title="Delete snippet"
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <textarea
                className="snippet-body-input"
                value={selected.body}
                onChange={(event) => updateSelected({ body: event.target.value })}
                placeholder="Type or paste the text you use often…"
                aria-label="Snippet text"
                spellCheck
              />
              <div className="snippets-editor-foot">
                <span>
                  Auto-saved on this device · {wordCount} {pluralize(wordCount, 'word', 'words')}
                </span>
                <span className="kbd-hint">Click any snippet, then Copy text</span>
              </div>
            </>
          ) : (
            <div className="snippets-empty-editor">
              <span className="empty-badge">
                <StickyNote size={28} aria-hidden="true" />
              </span>
              <h2>Keep your words handy.</h2>
              <p>Save an email sign-off, a link, an address, or any text you type again and again.</p>
              <button type="button" className="btn btn--dark" onClick={addSnippet}>
                <Plus size={17} aria-hidden="true" />
                New snippet
              </button>
            </div>
          )}
        </section>
      </div>

      <p className="privacy-strip">
        <ShieldCheck size={16} aria-hidden="true" />
        Snippets stay in this browser or app on this device. Clear your browser data to remove them.
      </p>
    </div>
  );
}
