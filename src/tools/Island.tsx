import { useEffect, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  ChevronDown,
  ChevronUp,
  ClipboardList,
  ExternalLink,
  Info,
  Pause,
  PictureInPicture2,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Speech,
  StickyNote,
  Timer,
} from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { TOOL_BY_ID } from '../tools';
import { formatClock } from '../lib/format';
import { loadJSON, saveJSON } from '../lib/storage';
import { playChime, primeAudio } from '../lib/audio';
import {
  ISLAND_NOTE_KEY,
  ISLAND_PRESETS,
  ISLAND_TIMER_KEY,
  addIslandMinutes,
  finishIslandTimer,
  getDocumentPip,
  idleIslandTimer,
  pauseIslandTimer,
  remainingSeconds,
  restoreIslandTimer,
  resumeIslandTimer,
  startIslandTimer,
  type IslandTimer,
} from '../lib/island';

const COLLAPSED_HEIGHT = 96;
const EXPANDED_HEIGHT = 304;

function loadNote(): string {
  const stored = loadJSON<unknown>(ISLAND_NOTE_KEY, '');
  return typeof stored === 'string' ? stored : '';
}

function loadTimer(): IslandTimer {
  const restored = restoreIslandTimer(loadJSON<unknown>(ISLAND_TIMER_KEY, null), Date.now());
  return restored ?? idleIslandTimer(5);
}

function copyStyles(source: Document, target: Document): void {
  for (const node of Array.from(source.head.querySelectorAll('style, link[rel="stylesheet"]'))) {
    target.head.appendChild(node.cloneNode(true));
  }
}

/**
 * The live Island: a compact bar with a timer and pinned note.
 * It runs inside a Document Picture-in-Picture window, or in a small popup as a fallback.
 */
export function IslandLive({ standalone = false, onResize }: { standalone?: boolean; onResize?: (expanded: boolean) => void }) {
  const [timer, setTimer] = useState<IslandTimer>(loadTimer);
  const [note, setNote] = useState<string>(loadNote);
  const [expanded, setExpanded] = useState<boolean>(standalone);
  const [now, setNow] = useState<number>(() => Date.now());

  const left = remainingSeconds(timer, now);
  const running = timer.status === 'running';
  const paused = timer.status === 'paused';
  const done = timer.status === 'done';

  useEffect(() => {
    if (standalone) document.title = 'Tibbet Island';
  }, [standalone]);

  useEffect(() => {
    saveJSON(ISLAND_TIMER_KEY, timer);
  }, [timer]);

  useEffect(() => {
    saveJSON(ISLAND_NOTE_KEY, note);
  }, [note]);

  useEffect(() => {
    if (timer.status !== 'running') return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [timer.status]);

  useEffect(() => {
    if (timer.status === 'running' && left <= 0) {
      setTimer((previous) => (previous.status === 'running' ? finishIslandTimer(previous) : previous));
      playChime(0.24);
    }
  }, [timer.status, left]);

  const setOpen = (next: boolean) => {
    setExpanded(next);
    onResize?.(next);
  };

  const toggleRun = () => {
    primeAudio();
    const stamp = Date.now();
    setNow(stamp);
    if (running) setTimer(pauseIslandTimer(timer, stamp));
    else if (paused) setTimer(resumeIslandTimer(timer, stamp));
    else setTimer(startIslandTimer(timer.minutes || 5, stamp));
  };

  const pickPreset = (minutes: number) => {
    primeAudio();
    const stamp = Date.now();
    setNow(stamp);
    setTimer(startIslandTimer(minutes, stamp));
  };

  const addMinute = () => {
    primeAudio();
    const stamp = Date.now();
    setNow(stamp);
    setTimer(addIslandMinutes(timer, 1, stamp));
  };

  const resetTimer = () => {
    setTimer(idleIslandTimer(timer.minutes));
  };

  const runLabel = running ? 'Pause timer' : paused ? 'Resume timer' : done ? 'Start again' : 'Start timer';

  const clock = (
    <>
      <span className={`island-dot ${running ? 'is-running' : paused ? 'is-paused' : ''}`} aria-hidden="true" />
      <span className="island-clock">{formatClock(left)}</span>
      {done && <span className="island-done-label">Time’s up</span>}
    </>
  );

  return (
    <div className={`island-live ${expanded ? 'is-expanded' : ''} ${standalone ? 'is-standalone' : ''}`}>
      <div className={`island-bar ${done ? 'is-done' : ''}`}>
        {standalone ? (
          <span className="island-time">{clock}</span>
        ) : (
          <button
            type="button"
            className="island-time"
            onClick={() => setOpen(!expanded)}
            aria-label={expanded ? 'Collapse island' : 'Expand island'}
            aria-expanded={expanded}
          >
            {clock}
          </button>
        )}

        <div className="island-quick">
          <button type="button" className="island-round" onClick={toggleRun} aria-label={runLabel} title={runLabel}>
            {running ? (
              <Pause size={16} fill="currentColor" aria-hidden="true" />
            ) : (
              <Play size={16} fill="currentColor" aria-hidden="true" />
            )}
          </button>
          {!expanded && (
            <button
              type="button"
              className="island-note-btn"
              onClick={() => setOpen(true)}
              title="Show the timer controls and note"
            >
              <StickyNote size={14} aria-hidden="true" />
              <span>{note.trim() || (done ? 'Time’s up' : running || paused ? 'Pin a note' : 'Set a timer or pin a note')}</span>
            </button>
          )}
          {!standalone && (
            <button
              type="button"
              className="island-round"
              onClick={() => setOpen(!expanded)}
              aria-label={expanded ? 'Collapse island' : 'Expand island'}
              title={expanded ? 'Collapse' : 'Open controls and note'}
            >
              {expanded ? <ChevronDown size={17} aria-hidden="true" /> : <ChevronUp size={17} aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="island-panel">
          <div className="island-presets" role="group" aria-label="Timer length">
            {ISLAND_PRESETS.map((minutes) => (
              <button
                key={minutes}
                type="button"
                className={`island-preset ${timer.minutes === minutes ? 'is-current' : ''}`}
                aria-pressed={timer.minutes === minutes}
                onClick={() => pickPreset(minutes)}
                title={`Start a ${minutes} minute timer`}
              >
                {minutes} min
              </button>
            ))}
          </div>
          <div className="island-timer-row">
            <button type="button" className="island-ctl island-ctl--primary" onClick={toggleRun}>
              {running ? (
                <Pause size={14} fill="currentColor" aria-hidden="true" />
              ) : (
                <Play size={14} fill="currentColor" aria-hidden="true" />
              )}
              {running ? 'Pause' : paused ? 'Resume' : done ? 'Start again' : 'Start'}
            </button>
            <button type="button" className="island-ctl" onClick={addMinute} title="Add one minute">
              <Plus size={14} strokeWidth={2.6} aria-hidden="true" />
              1 min
            </button>
            <button type="button" className="island-ctl" onClick={resetTimer} title="Back to the full time">
              <RotateCcw size={13} aria-hidden="true" />
              Reset
            </button>
            {timer.status === 'idle' && <span className="island-hint">Pick a time to start.</span>}
            {done && <span className="island-hint">Timer finished.</span>}
          </div>
          <label className="island-note-field">
            <span className="sr-only">Pinned note</span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Pin a note here…"
              rows={2}
              maxLength={400}
            />
          </label>
          <p className="island-saved">Timer and note are saved on this device.</p>
        </div>
      )}
    </div>
  );
}

export function Island() {
  const tool = TOOL_BY_ID.get('island')!;
  const [pipAvailable] = useState(() => getDocumentPip() !== null);
  const [opening, setOpening] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pipRef = useRef<{ win: Window; root: Root } | null>(null);
  const popupRef = useRef<Window | null>(null);

  useEffect(
    () => () => {
      const current = pipRef.current;
      pipRef.current = null;
      if (!current) return;
      try {
        current.root.unmount();
      } catch {
        // The window may already be closed.
      }
      try {
        current.win.close();
      } catch {
        // The window may already be closed.
      }
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      if (pipRef.current) {
        if (pipRef.current.win.closed) {
          pipRef.current = null;
          setOpen(false);
        }
      } else if (popupRef.current) {
        if (popupRef.current.closed) {
          popupRef.current = null;
          setOpen(false);
        }
      }
    }, 700);
    return () => window.clearInterval(id);
  }, [open]);

  const openIsland = async () => {
    if (opening) return;
    primeAudio();

    const currentPip = pipRef.current;
    if (currentPip && !currentPip.win.closed) {
      currentPip.win.focus();
      return;
    }
    const currentPopup = popupRef.current;
    if (currentPopup && !currentPopup.closed) {
      currentPopup.focus();
      return;
    }

    const pip = getDocumentPip();
    if (pip) {
      setOpening(true);
      setError(null);
      try {
        const win = await pip.requestWindow({ width: 384, height: COLLAPSED_HEIGHT });
        win.document.documentElement.lang = 'en';
        win.document.title = 'Tibbet Island';
        copyStyles(document, win.document);

        const mount = win.document.createElement('div');
        mount.id = 'island-root';
        win.document.body.appendChild(mount);

        const root = createRoot(mount);
        root.render(
          <IslandLive
            onResize={(expandedNow) => {
              try {
                win.resizeTo(384, expandedNow ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT);
              } catch {
                // Some window managers ignore resizeTo.
              }
            }}
          />,
        );
        pipRef.current = { win, root };
        setOpen(true);
        win.addEventListener(
          'pagehide',
          () => {
            if (pipRef.current?.win === win) pipRef.current = null;
            setOpen(false);
            try {
              root.unmount();
            } catch {
              // The window is already gone.
            }
          },
          { once: true },
        );
        setOpening(false);
        return;
      } catch {
        setOpening(false);
      }
    }

    const popup = window.open('/tools/island?float=1', 'tibbet-island', 'popup=yes,width=430,height=370');
    if (popup) {
      popupRef.current = popup;
      popup.focus();
      setOpen(true);
      setError(null);
    } else {
      setError(
        pip
          ? 'The browser did not open the Island window. Allow pop-ups for Tibbet and try again.'
          : 'The browser blocked the small window. Allow pop-ups for Tibbet and try again. For an always-on-top Island, use Microsoft Edge or Google Chrome on a computer.',
      );
    }
  };

  const buttonLabel = open ? 'Focus Island' : opening ? 'Opening…' : 'Open Island';

  return (
    <div className="tool-page island-page">
      <ToolHeader tool={tool} />

      {!pipAvailable && (
        <div className="notice notice--warn" role="status">
          <Info size={18} aria-hidden="true" />
          This browser cannot keep a window on top of other apps. The button opens a small normal window instead. For an
          always-on-top Island, use Microsoft Edge or Google Chrome on a computer.
        </div>
      )}

      <div className="island-layout">
        <section className="paper-card island-setup" aria-label="Open the Island">
          <p className="eyebrow">{pipAvailable ? 'Always on top' : 'Small window'}</p>
          <h2>
            {pipAvailable
              ? 'A tiny timer and note that float above your work.'
              : 'A tiny timer and note that stay close at hand.'}
          </h2>
          <p className="island-lead">
            {pipAvailable
              ? 'Open the Island in a small window that stays above other apps. Run a quick timer, pin a reminder, and keep going without hunting for the tab.'
              : 'Open the Island in a small window of its own. Run a quick timer, pin a reminder, and keep going without hunting for the tab.'}
          </p>

          <div className="island-demo" aria-hidden="true">
            <div className="island-demo-app island-demo-app--a">
              <span />
              <span />
              <span />
            </div>
            <div className="island-demo-app island-demo-app--b">
              <span />
              <span />
              <span />
            </div>
            <div className="island-bar island-demo-bar">
              <span className="island-time">
                <span className="island-dot is-running" />
                <span className="island-clock">04:37</span>
              </span>
              <div className="island-quick">
                <span className="island-round">
                  <Pause size={16} fill="currentColor" />
                </span>
                <span className="island-note-btn">
                  <StickyNote size={14} />
                  <span>Ask Sam about the invoice</span>
                </span>
                <span className="island-round">
                  <ChevronUp size={17} />
                </span>
              </div>
            </div>
            <p className="island-demo-caption">
              {pipAvailable ? 'Floats above your other windows' : 'Opens in its own small window'}
            </p>
          </div>

          <div className="island-open-row">
            <button type="button" className="btn btn--dark btn--large" onClick={() => void openIsland()} disabled={opening}>
              {pipAvailable ? (
                <PictureInPicture2 size={19} aria-hidden="true" />
              ) : (
                <ExternalLink size={18} aria-hidden="true" />
              )}
              {buttonLabel}
            </button>
            <p className="island-open-note">
              {open
                ? 'The Island is open. Drag it where you like, then use its controls to run the timer or edit the note.'
                : pipAvailable
                  ? 'One click opens it. Drag it anywhere on your screen.'
                  : 'One click opens it in a small window of its own.'}
            </p>
          </div>

          {error && (
            <div className="notice notice--warn island-message" role="alert">
              <Info size={18} aria-hidden="true" />
              {error}
            </div>
          )}
        </section>

        <aside className="island-side">
          <section className="paper-card island-card" aria-label="Ways to use the Island">
            <p className="eyebrow">Good for</p>
            <h3>Small things you want in view.</h3>
            <ul className="island-uses">
              <li>
                <span className="island-use-icon" aria-hidden="true">
                  <Timer size={16} />
                </span>
                <span>
                  <strong>Focus sprint</strong>
                  <small>Start a 10 or 25 minute timer and stay in your work.</small>
                </span>
              </li>
              <li>
                <span className="island-use-icon" aria-hidden="true">
                  <StickyNote size={16} />
                </span>
                <span>
                  <strong>Quick recall</strong>
                  <small>Keep a phone number, a code, or one line in view.</small>
                </span>
              </li>
              <li>
                <span className="island-use-icon" aria-hidden="true">
                  <ClipboardList size={16} />
                </span>
                <span>
                  <strong>Meeting cue</strong>
                  <small>Set a 3 minute timer before your next call.</small>
                </span>
              </li>
              <li>
                <span className="island-use-icon" aria-hidden="true">
                  <Speech size={16} />
                </span>
                <span>
                  <strong>Quiet reminder</strong>
                  <small>Pin one sentence you want to remember while you write.</small>
                </span>
              </li>
            </ul>
          </section>

          <section className="paper-card island-card" aria-label="How the Island works">
            <p className="eyebrow">How it works</p>
            <h3>Three small steps.</h3>
            <ol className="island-steps">
              <li>
                {pipAvailable
                  ? 'Press Open Island. A small window appears above your other apps.'
                  : 'Press Open Island. A small window opens beside this tab.'}
              </li>
              <li>Pick 3, 5, 10, or 25 minutes, or press play to start. Press the note line to type a reminder.</li>
              <li>Drag the window where you like. Close it with the close button when you are done.</li>
            </ol>
            <p className="island-fine">
              The timer and note stay saved on this device. When the timer ends, a soft chime plays and the bar turns
              yellow.
            </p>
          </section>
        </aside>
      </div>

      <p className="privacy-strip">
        <ShieldCheck size={16} aria-hidden="true" />
        The Island runs on this device. Your note and timer are saved in this browser. Nothing is sent to Tibbet.
      </p>
    </div>
  );
}
