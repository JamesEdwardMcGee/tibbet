import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Bell, Check, Pause, Play, Plus, RotateCcw, ShieldCheck } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { useToast } from '../components/Toast';
import { TOOL_BY_ID } from '../tools';
import { playChime, primeAudio, playClick } from '../lib/audio';
import { formatClock } from '../lib/format';
import { loadJSON, saveJSON } from '../lib/storage';

const MINUTES_KEY = 'tibbet.dial.minutes.v1';
const PRESETS = [
  { label: 'Tea', minutes: 3 },
  { label: 'Stretch', minutes: 5 },
  { label: 'Focus', minutes: 25 },
  { label: 'Deep work', minutes: 45 },
] as const;

type Phase = 'idle' | 'running' | 'paused' | 'done';
type NotifyState = NotificationPermission | 'unsupported';

const CENTER = 220;
const RING_RADIUS = 196;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const TICKS = Array.from({ length: 60 }, (_, index) => {
  const radians = ((index * 6 - 90) * Math.PI) / 180;
  const major = index % 5 === 0;
  const inner = major ? 145 : 155;
  const outer = 171;
  return {
    key: index,
    major,
    x1: CENTER + Math.cos(radians) * inner,
    y1: CENTER + Math.sin(radians) * inner,
    x2: CENTER + Math.cos(radians) * outer,
    y2: CENTER + Math.sin(radians) * outer,
  };
});

const LABELS = [
  { value: '60', angle: -90 },
  { value: '15', angle: 0 },
  { value: '30', angle: 90 },
  { value: '45', angle: 180 },
].map(({ value, angle }) => {
  const radians = (angle * Math.PI) / 180;
  return {
    value,
    x: CENTER + Math.cos(radians) * 124,
    y: CENTER + Math.sin(radians) * 124,
  };
});

function readInitialMinutes(): number {
  const saved = loadJSON<number>(MINUTES_KEY, 25);
  if (!Number.isFinite(saved)) return 25;
  return Math.min(60, Math.max(1, Math.round(saved)));
}

function presetLabel(minutes: number): string {
  return PRESETS.find((preset) => preset.minutes === minutes)?.label ?? 'Timer';
}

function readNotifyPermission(): NotifyState {
  return 'Notification' in window ? Notification.permission : 'unsupported';
}

export function DeskDial() {
  const tool = TOOL_BY_ID.get('desk-dial')!;
  const showToast = useToast();
  const [initialMinutes] = useState(readInitialMinutes);
  const [minutes, setMinutes] = useState(initialMinutes);
  const [remaining, setRemaining] = useState(initialMinutes * 60);
  const [phase, setPhase] = useState<Phase>('idle');
  const [soundOn, setSoundOn] = useState(true);
  const [notifyPermission, setNotifyPermission] = useState<NotifyState>(readNotifyPermission);

  const endAtRef = useRef<number | null>(null);
  const dialRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    saveJSON(MINUTES_KEY, minutes);
  }, [minutes]);

  useEffect(() => {
    if (phase === 'running') {
      document.title = `${formatClock(remaining)} · ${presetLabel(minutes)} · Tibbet`;
    } else if (phase === 'paused') {
      document.title = `Paused · ${formatClock(remaining)} · Tibbet`;
    } else if (phase === 'done') {
      document.title = "Time's up! · Tibbet";
    } else {
      document.title = 'Desk Dial · Tibbet';
    }
    return () => {
      document.title = 'Desk Dial · Tibbet';
    };
  }, [phase, remaining, minutes]);

  useEffect(() => {
    if (phase !== 'running') return;

    const tick = () => {
      const endAt = endAtRef.current;
      if (endAt === null) return;
      const left = Math.max(0, (endAt - Date.now()) / 1000);
      setRemaining(left);
      if (left <= 0) {
        endAtRef.current = null;
        setRemaining(0);
        setPhase('done');
        if (soundOn) playChime();
        showToast({ message: "Time's up. Stretch your shoulders.", tone: 'success' });
        if ('Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification('Tibbet — time is up', {
              body: `${presetLabel(minutes)} is done. Stretch your shoulders.`,
              icon: '/icons/icon-192.png',
            });
          } catch {
            // Some browsers block page-level notifications. The in-app alert still shows.
          }
        }
      }
    };

    tick();
    const timerId = window.setInterval(tick, 100);
    return () => window.clearInterval(timerId);
  }, [phase, soundOn, minutes, showToast]);

  const knobFraction =
    phase === 'idle' ? minutes / 60 : Math.min(1, Math.max(0, remaining / 3600));
  const knobRadians = (knobFraction * 360 - 90) * (Math.PI / 180);
  const knobX = CENTER + Math.cos(knobRadians) * RING_RADIUS;
  const knobY = CENTER + Math.sin(knobRadians) * RING_RADIUS;
  const arcVisible = knobFraction > 0.002;
  const arcOffset = RING_CIRCUMFERENCE * (1 - knobFraction);

  const interactive = phase === 'idle' || phase === 'done';

  const selectMinutes = (nextMinutes: number) => {
    const safe = Math.min(60, Math.max(1, nextMinutes));
    endAtRef.current = null;
    setMinutes(safe);
    setRemaining(safe * 60);
    setPhase('idle');
  };

  const applyPreset = (presetMinutes: number) => {
    primeAudio();
    playClick();
    selectMinutes(presetMinutes);
  };

  const toggleTimer = () => {
    if (phase === 'running') {
      const left = endAtRef.current ? Math.max(0, (endAtRef.current - Date.now()) / 1000) : remaining;
      endAtRef.current = null;
      setRemaining(left);
      setPhase('paused');
      return;
    }
    primeAudio();
    const seconds = phase === 'paused' ? remaining : minutes * 60;
    if (seconds <= 0) return;
    endAtRef.current = Date.now() + seconds * 1000;
    setRemaining(seconds);
    setPhase('running');
  };

  const resetTimer = () => {
    endAtRef.current = null;
    setRemaining(minutes * 60);
    setPhase('idle');
  };

  const addMinute = () => {
    if (phase === 'running' && endAtRef.current !== null) {
      endAtRef.current += 60000;
      setRemaining((value) => value + 60);
      return;
    }
    if (phase === 'paused') {
      setRemaining((value) => value + 60);
      return;
    }
    selectMinutes(minutes + 1);
  };

  const minutesFromPointer = (clientX: number, clientY: number): number => {
    const svg = dialRef.current;
    if (!svg) return minutes;
    const rect = svg.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    if (Math.hypot(dx, dy) < rect.width * 0.06) return minutes;
    let angle = Math.atan2(dy, dx) + Math.PI / 2;
    if (angle < 0) angle += Math.PI * 2;
    const raw = (angle / (Math.PI * 2)) * 60;
    let next = Math.round(raw);
    if (next === 0) next = minutes > 30 ? 60 : 1;
    return Math.min(60, Math.max(1, next));
  };

  const handlePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!interactive || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingRef.current = true;
    selectMinutes(minutesFromPointer(event.clientX, event.clientY));
  };

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    selectMinutes(minutesFromPointer(event.clientX, event.clientY));
  };

  const endDrag = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer may already be released.
    }
  };

  const handleDialKey = (event: KeyboardEvent<SVGSVGElement>) => {
    if (!interactive) return;
    let delta = 0;
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') delta = event.shiftKey ? 5 : 1;
    if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') delta = event.shiftKey ? -5 : -1;
    if (event.key === 'Home') {
      event.preventDefault();
      selectMinutes(1);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      selectMinutes(60);
      return;
    }
    if (delta === 0) return;
    event.preventDefault();
    selectMinutes(minutes + delta);
  };

  const requestNotifications = async () => {
    if (!('Notification' in window)) return;
    try {
      const permission = await Notification.requestPermission();
      setNotifyPermission(permission);
      showToast(
        permission === 'granted'
          ? { message: 'Desktop alerts are on.', tone: 'success' }
          : 'Alerts are blocked in your browser settings.',
      );
    } catch {
      showToast('Your browser did not allow alerts.');
    }
  };

  const label = presetLabel(minutes);
  const timeText = phase === 'idle' ? formatClock(minutes * 60) : formatClock(remaining);
  const caption =
    phase === 'idle'
      ? `${label} · ready`
      : phase === 'running'
        ? `${label} · ticking`
        : phase === 'paused'
          ? `${label} · paused`
          : 'Time is up · nice work';
  const primaryLabel =
    phase === 'idle' ? 'Start timer' : phase === 'running' ? 'Pause' : phase === 'paused' ? 'Keep going' : 'Go again';
  const PrimaryIcon = phase === 'running' ? Pause : Play;

  return (
    <div className="tool-page">
      <ToolHeader tool={tool} />

      <div className="dial-layout">
        <section className={`dial-stage dial-stage--${phase}`} aria-label="Timer dial">
          <div className="dial-wrap">
            <svg
              ref={dialRef}
              className={`dial-svg ${interactive ? 'is-interactive' : 'is-locked'}`}
              viewBox="0 0 440 440"
              role="slider"
              tabIndex={0}
              aria-label="Timer length in minutes"
              aria-valuemin={1}
              aria-valuemax={60}
              aria-valuenow={minutes}
              aria-valuetext={`${minutes} minutes`}
              aria-disabled={!interactive}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={handleDialKey}
            >
              <circle cx={CENTER} cy={CENTER} r={211} fill="rgba(251,247,238,0.07)" />
              <circle cx={CENTER} cy={CENTER} r={RING_RADIUS} fill="#F4CE59" stroke="#1D1B16" strokeWidth="3" />
              <circle cx={CENTER} cy={CENTER} r={182} fill="none" stroke="rgba(29,27,22,0.1)" strokeWidth="1.5" />

              {TICKS.map((tick) => (
                <line
                  key={tick.key}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  stroke="#1D1B16"
                  strokeWidth={tick.major ? 3 : 1.4}
                  strokeLinecap="round"
                  opacity={tick.major ? 0.82 : 0.36}
                />
              ))}

              {LABELS.map((item) => (
                <text
                  key={item.value}
                  x={item.x}
                  y={item.y + 5}
                  textAnchor="middle"
                  fontSize="15"
                  fontWeight="800"
                  fill="#1D1B16"
                  opacity="0.62"
                >
                  {item.value}
                </text>
              ))}

              {arcVisible && (
                <circle
                  className="dial-progress"
                  cx={CENTER}
                  cy={CENTER}
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#EF5B2A"
                  strokeWidth="13"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={arcOffset}
                  transform={`rotate(-90 ${CENTER} ${CENTER})`}
                />
              )}

              <circle cx={CENTER} cy={CENTER} r={RING_RADIUS} fill="none" stroke="#1D1B16" strokeWidth="3" />
              <g className="dial-knob" style={{ transform: `translate(${knobX - CENTER}px, ${knobY - CENTER}px)` }}>
                <circle cx={CENTER} cy={CENTER} r={22} fill="#EF5B2A" stroke="#1D1B16" strokeWidth="4" />
                <circle cx={CENTER} cy={CENTER} r={8} fill="#FBF7EE" stroke="#1D1B16" strokeWidth="2.5" />
              </g>
            </svg>

            <div className="dial-readout" aria-hidden="true">
              <span className="dial-time">{timeText}</span>
              <span className="dial-caption">{caption}</span>
            </div>
          </div>

          <div className="dial-controls">
            <button
              type="button"
              className="btn btn--round"
              onClick={resetTimer}
              disabled={phase === 'idle'}
              aria-label="Reset timer"
              title="Reset"
            >
              <RotateCcw size={19} aria-hidden="true" />
            </button>
            <button type="button" className="btn btn--dial" onClick={toggleTimer}>
              <PrimaryIcon size={19} fill={phase === 'running' ? 'currentColor' : 'none'} aria-hidden="true" />
              {primaryLabel}
            </button>
            <button
              type="button"
              className="btn btn--round btn--round-text"
              onClick={addMinute}
              disabled={phase === 'idle' && minutes >= 60}
              aria-label="Add one minute"
              title="Add one minute"
            >
              <Plus size={19} aria-hidden="true" />
              <span>1 min</span>
            </button>
          </div>
          <p className="dial-hint">
            {interactive ? 'Drag the orange knob around the dial. Arrow keys work too.' : 'Timer is running. Reset to move the knob.'}
          </p>
        </section>

        <aside className="dial-side">
          <section className="paper-card dial-side-card">
            <h2>Pick a preset</h2>
            <p className="dial-side-sub">Or drag the knob to any minute from 1 to 60.</p>
            <div className="preset-grid">
              {PRESETS.map((preset) => {
                const active = phase === 'idle' && minutes === preset.minutes;
                return (
                  <button
                    key={preset.minutes}
                    type="button"
                    className={`preset-btn ${active ? 'is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => applyPreset(preset.minutes)}
                  >
                    <span className="preset-min">
                      {preset.minutes}
                      <small>min</small>
                    </span>
                    <span className="preset-name">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="paper-card dial-side-card">
            <h2>Make it yours</h2>
            <button
              type="button"
              className="setting-row"
              role="switch"
              aria-checked={soundOn}
              onClick={() => {
                if (!soundOn) primeAudio();
                setSoundOn((value) => !value);
              }}
            >
              <span className="setting-copy">
                <strong>Soft chime</strong>
                <small>Three gentle bell notes when time is up.</small>
              </span>
              <span className={`switch ${soundOn ? 'is-on' : ''}`} aria-hidden="true">
                <span />
              </span>
            </button>

            {notifyPermission === 'default' && (
              <button type="button" className="setting-row" onClick={() => void requestNotifications()}>
                <span className="setting-copy">
                  <strong>Desktop alert</strong>
                  <small>Get a notice if you switch tabs.</small>
                </span>
                <span className="row-cta">
                  <Bell size={14} aria-hidden="true" />
                  Allow
                </span>
              </button>
            )}
            {notifyPermission === 'granted' && (
              <div className="setting-row setting-row--static">
                <span className="setting-copy">
                  <strong>Desktop alert</strong>
                  <small>On. We will tap you on the shoulder.</small>
                </span>
                <span className="row-check" aria-label="Desktop alerts are on">
                  <Check size={16} strokeWidth={2.8} aria-hidden="true" />
                </span>
              </div>
            )}
            {notifyPermission === 'denied' && (
              <div className="setting-row setting-row--static">
                <span className="setting-copy">
                  <strong>Desktop alert</strong>
                  <small>Blocked in your browser settings. The chime still works.</small>
                </span>
              </div>
            )}
          </section>

          <p className="privacy-strip">
            <ShieldCheck size={16} aria-hidden="true" />
            The timer runs right here. No account, no ads, no background service.
          </p>
        </aside>
      </div>
    </div>
  );
}
