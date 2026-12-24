import { describe, expect, it } from 'vitest';
import {
  addIslandMinutes,
  finishIslandTimer,
  idleIslandTimer,
  pauseIslandTimer,
  remainingSeconds,
  restoreIslandTimer,
  resumeIslandTimer,
  startIslandTimer,
} from './island';

describe('island timer', () => {
  it('counts down from a preset', () => {
    const timer = startIslandTimer(5, 1000);
    expect(remainingSeconds(timer, 1000)).toBe(300);
    expect(remainingSeconds(timer, 61_000)).toBe(240);
    expect(remainingSeconds(timer, 1000 + 300_000)).toBe(0);
  });

  it('pauses and resumes from the time left', () => {
    const timer = startIslandTimer(10, 0);
    const paused = pauseIslandTimer(timer, 120_000);
    expect(paused.status).toBe('paused');
    expect(remainingSeconds(paused, 999_999)).toBe(480);
    const resumed = resumeIslandTimer(paused, 500_000);
    expect(resumed.status).toBe('running');
    expect(remainingSeconds(resumed, 500_000)).toBe(480);
  });

  it('adds a minute while running, paused, or idle', () => {
    const running = startIslandTimer(3, 0);
    expect(remainingSeconds(addIslandMinutes(running, 1, 0), 0)).toBe(240);
    const paused = pauseIslandTimer(running, 60_000);
    expect(remainingSeconds(addIslandMinutes(paused, 1, 60_000), 999_999)).toBe(180);
    expect(addIslandMinutes(idleIslandTimer(5), 1, 0).minutes).toBe(6);
    expect(remainingSeconds(addIslandMinutes(finishIslandTimer(running), 1, 1000), 1000)).toBe(60);
  });

  it('never grows past 600 minutes', () => {
    const maxed = startIslandTimer(600, 0);
    expect(remainingSeconds(addIslandMinutes(maxed, 5, 0), 0)).toBe(36_000);
    const paused = pauseIslandTimer(maxed, 0);
    expect(remainingSeconds(addIslandMinutes(paused, 5, 0), 0)).toBe(36_000);
  });

  it('restores saved timers and finishes expired ones', () => {
    expect(restoreIslandTimer(null, 0)).toBeNull();
    expect(restoreIslandTimer({ status: 'weird' }, 0)).toBeNull();
    expect(restoreIslandTimer({ status: 'idle', minutes: 25 }, 0)).toEqual(idleIslandTimer(25));
    expect(restoreIslandTimer({ status: 'running', minutes: 5, endsAt: 5000 }, 1000)?.status).toBe('running');
    expect(restoreIslandTimer({ status: 'running', minutes: 5, endsAt: 5000 }, 9000)?.status).toBe('done');
    expect(restoreIslandTimer({ status: 'paused', minutes: 5, left: 42 }, 9000)).toMatchObject({
      status: 'paused',
      left: 42,
    });
    expect(restoreIslandTimer({ status: 'paused', minutes: 5 }, 9000)).toEqual(idleIslandTimer(5));
  });
});
