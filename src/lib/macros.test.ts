import { describe, expect, it } from 'vitest';
import {
  buildMacroPlan,
  buildMailto,
  emptyStep,
  isValidEmailList,
  normalizeUrl,
  sanitizeMacros,
  starterMacros,
  summarizeMacro,
  validateMacro,
  type Macro,
} from './macros';

describe('normalizeUrl', () => {
  it('accepts web links and adds a scheme when missing', () => {
    expect(normalizeUrl('example.com')).toBe('https://example.com/');
    expect(normalizeUrl('https://example.com/path?x=1')).toBe('https://example.com/path?x=1');
    expect(normalizeUrl('example.com:8080')).toBe('https://example.com:8080/');
    expect(normalizeUrl('localhost:3000')).toBe('http://localhost:3000/');
    expect(normalizeUrl('192.168.1.5:8080')).toBe('http://192.168.1.5:8080/');
  });

  it('rejects unsafe or unusable values', () => {
    expect(normalizeUrl('')).toBeNull();
    expect(normalizeUrl('not a url')).toBeNull();
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeUrl('file:///etc/passwd')).toBeNull();
    expect(normalizeUrl('mailto:sam@example.com')).toBeNull();
    expect(normalizeUrl('example.com:')).toBeNull();
    expect(normalizeUrl('example.com:abc')).toBeNull();
  });
});

describe('email helpers', () => {
  it('checks address lists', () => {
    expect(isValidEmailList('sam@example.com')).toBe(true);
    expect(isValidEmailList('sam@example.com, jo@example.org')).toBe(true);
    expect(isValidEmailList('sam@')).toBe(false);
    expect(isValidEmailList('')).toBe(false);
  });

  it('builds an encoded mailto link', () => {
    expect(buildMailto({ to: 'sam@example.com', subject: 'Hello there', body: 'Line one\nLine two' })).toBe(
      'mailto:sam%40example.com?subject=Hello%20there&body=Line%20one%0ALine%20two',
    );
    expect(buildMailto({ to: 'sam@example.com', subject: '', body: '' })).toBe('mailto:sam%40example.com');
  });
});

describe('validateMacro and buildMacroPlan', () => {
  const link = (url: string) => ({ ...emptyStep('link'), url });
  const copy = (text: string) => ({ ...emptyStep('copy'), text });
  const email = (to: string) => ({ ...emptyStep('email'), to, subject: 'Hi', body: 'Body' });

  it('reports each empty or bad step', () => {
    const macro: Macro = { id: 'm1', title: 'Test', updatedAt: 0, steps: [link('bad url'), copy('   '), email('nope')] };
    const errors = validateMacro(macro);
    expect(errors).toHaveLength(3);
    expect(errors.every((error) => error.stepId.length > 0)).toBe(true);

    const empty: Macro = { id: 'm2', title: 'Empty', updatedAt: 0, steps: [] };
    expect(validateMacro(empty)[0].stepId).toBe('');
  });

  it('plans copies before tab targets and keeps order', () => {
    const macro: Macro = {
      id: 'm3',
      title: 'Run',
      updatedAt: 0,
      steps: [link('example.com'), copy('first'), email('sam@example.com'), link('https://two.example'), copy('second')],
    };
    expect(validateMacro(macro)).toEqual([]);
    const plan = buildMacroPlan(macro);
    expect(plan.copies).toEqual(['first', 'second']);
    expect(plan.targets.map((target) => target.kind)).toEqual(['link', 'email', 'link']);
    expect(plan.targets[0].url).toBe('https://example.com/');
    expect(plan.targets[1].url).toContain('mailto:sam%40example.com?subject=Hi&body=Body');
    expect(plan.targets[1].label).toBe('Email: Hi');
    expect(plan.targets[2].label).toBe('https://two.example/');
  });
});

describe('macros storage helpers', () => {
  it('summarizes steps', () => {
    const starters = starterMacros(0);
    expect(summarizeMacro(starters[0])).toBe('1 link · 1 copy');
    expect(summarizeMacro(starters[1])).toBe('1 email');
    // Each starter must run fully with one click: browsers allow one new tab per click unless pop-ups are allowed.
    for (const starter of starters) {
      expect(buildMacroPlan(starter).targets.length).toBeLessThanOrEqual(1);
    }
    expect(summarizeMacro({ id: 'x', title: '', updatedAt: 0, steps: [] })).toBe('No steps yet');
  });

  it('reads stored macros safely', () => {
    expect(sanitizeMacros('nope')).toBeNull();
    const starters = starterMacros(123);
    const restored = sanitizeMacros(JSON.parse(JSON.stringify(starters)), 999);
    expect(restored).toEqual(starters);
    const cleaned = sanitizeMacros([{ id: 'a', title: 'A', steps: [{ id: 's', type: 'link', url: 5 }, { id: 'bad', type: 'other' }] }], 42);
    expect(cleaned).toHaveLength(1);
    expect(cleaned?.[0].steps).toHaveLength(1);
    expect(cleaned?.[0].steps[0]).toMatchObject({ id: 's', type: 'link', url: '', text: '' });
    expect(cleaned?.[0].updatedAt).toBe(42);
  });
});
