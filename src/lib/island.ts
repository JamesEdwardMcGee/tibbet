export const ISLAND_PRESETS = [3, 5, 10, 25] as const;

export type IslandStatus = 'idle' | 'running' | 'paused' | 'done';

export type IslandTimer = {
  minutes: number;
  status: IslandStatus;
  endsAt: number | null;
  left: number | null;
};

export const ISLAND_TIMER_KEY = 'tibbet.island.timer.v1';
export const ISLAND_NOTE_KEY = 'tibbet.island.note.v1';

export function idleIslandTimer(minutes = 5): IslandTimer {
  return { minutes, status: 'idle', endsAt: null, left: null };
}

export function startIslandTimer(minutes: number, now: number): IslandTimer {
  const safeMinutes = Math.max(1, Math.min(600, Math.round(minutes)));
  return { minutes: safeMinutes, status: 'running', endsAt: now + safeMinutes * 60_000, left: null };
}

export function remainingSeconds(timer: IslandTimer, now: number): number {
  if (timer.status === 'running' && timer.endsAt !== null) {
    return Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
  }
  if (timer.status === 'paused' && timer.left !== null) return Math.max(0, Math.ceil(timer.left));
  if (timer.status === 'done') return 0;
  return Math.max(0, Math.round(timer.minutes * 60));
}

export function pauseIslandTimer(timer: IslandTimer, now: number): IslandTimer {
  if (timer.status !== 'running') return timer;
  return { ...timer, status: 'paused', endsAt: null, left: remainingSeconds(timer, now) };
}

export function resumeIslandTimer(timer: IslandTimer, now: number): IslandTimer {
  if (timer.status !== 'paused' || timer.left === null) return timer;
  return { ...timer, status: 'running', endsAt: now + timer.left * 1000, left: null };
}

export function addIslandMinutes(timer: IslandTimer, minutes: number, now: number): IslandTimer {
  if (timer.status === 'running' && timer.endsAt !== null) {
    return {
      ...timer,
      minutes: Math.min(600, timer.minutes + minutes),
      endsAt: Math.min(now + 600 * 60_000, timer.endsAt + minutes * 60_000),
    };
  }
  if (timer.status === 'paused' && timer.left !== null) {
    return {
      ...timer,
      minutes: Math.min(600, timer.minutes + minutes),
      left: Math.min(600 * 60, timer.left + minutes * 60),
    };
  }
  if (timer.status === 'idle') {
    return { ...timer, minutes: Math.max(1, Math.min(600, timer.minutes + minutes)) };
  }
  return startIslandTimer(Math.max(1, minutes), now);
}

export function finishIslandTimer(timer: IslandTimer): IslandTimer {
  return { ...timer, status: 'done', endsAt: null, left: null };
}

export function restoreIslandTimer(value: unknown, now: number): IslandTimer | null {
  if (typeof value !== 'object' || value === null) return null;
  const record = value as Record<string, unknown>;
  const status = record.status;
  if (status !== 'idle' && status !== 'running' && status !== 'paused' && status !== 'done') return null;

  const rawMinutes = typeof record.minutes === 'number' && Number.isFinite(record.minutes) ? record.minutes : 5;
  const minutes = Math.max(1, Math.min(600, Math.round(rawMinutes)));
  const endsAt = typeof record.endsAt === 'number' && Number.isFinite(record.endsAt) ? record.endsAt : null;
  const left = typeof record.left === 'number' && Number.isFinite(record.left) ? record.left : null;

  if (status === 'running') {
    if (endsAt === null) return idleIslandTimer(minutes);
    const timer: IslandTimer = { minutes, status, endsAt, left: null };
    return remainingSeconds(timer, now) <= 0 ? finishIslandTimer(timer) : timer;
  }
  if (status === 'paused') {
    if (left === null) return idleIslandTimer(minutes);
    return { minutes, status, endsAt: null, left: Math.max(0, left) };
  }
  if (status === 'done') return finishIslandTimer({ minutes, status: 'done', endsAt: null, left: null });
  return idleIslandTimer(minutes);
}

export type DocumentPip = {
  requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
};

export function getDocumentPip(): DocumentPip | null {
  if (typeof window === 'undefined') return null;
  const candidate = (window as unknown as { documentPictureInPicture?: Partial<DocumentPip> }).documentPictureInPicture;
  return candidate && typeof candidate.requestWindow === 'function' ? (candidate as DocumentPip) : null;
}
