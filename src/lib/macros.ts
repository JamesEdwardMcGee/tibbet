export type MacroStepType = 'link' | 'copy' | 'email';

export type MacroStep = {
  id: string;
  type: MacroStepType;
  url: string;
  text: string;
  to: string;
  subject: string;
  body: string;
};

export type Macro = {
  id: string;
  title: string;
  steps: MacroStep[];
  updatedAt: number;
};

export type MacroError = { stepId: string; message: string };
export type MacroTarget = { kind: 'link' | 'email'; url: string; label: string };
export type MacroPlan = { copies: string[]; targets: MacroTarget[] };

export const MACROS_KEY = 'tibbet.macros.v1';

export function makeLocalId(prefix: string): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID()}`;
    }
  } catch {
    // Fall back to a timestamp id.
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyStep(type: MacroStepType): MacroStep {
  return { id: makeLocalId('step'), type, url: '', text: '', to: '', subject: '', body: '' };
}

/** Accept only http(s) links. Bare domains and host:port get http(s):// added. */
export function normalizeUrl(raw: string): string | null {
  let value = raw.trim();
  if (!value || /\s/.test(value)) return null;

  const localHost =
    /^(localhost|127(?:\.\d{1,3}){3}|\[::1\]|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})(?::\d+)?(?:[/?#]|$)/i;
  if (localHost.test(value)) {
    value = `http://${value}`;
  } else if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
      // Allow host:port such as example.com:8080, but reject schemes like mailto: or javascript:.
      if (!/^[a-z0-9.-]+:\d+(?:[/?#]|$)/i.test(value)) return null;
      value = `https://${value}`;
    } else if (/^[^/?#]+\.[^/?#]+/.test(value) || /^[^/?#]+:\d+(?:[/?#]|$)/.test(value)) {
      value = `https://${value}`;
    } else {
      return null;
    }
  }

  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Clean a comma- or semicolon-separated address list. Returns null if any address is invalid. */
export function normalizeEmailList(raw: string): string | null {
  const parts = raw
    .split(/[,;]/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  const valid = parts.every((part) => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(part));
  return valid ? parts.join(', ') : null;
}

export function isValidEmailList(raw: string): boolean {
  return normalizeEmailList(raw) !== null;
}

export function buildMailto(input: { to: string; subject: string; body: string }): string {
  const addresses = input.to
    .split(/[,;]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join(',');

  const query: string[] = [];
  const subject = input.subject.trim();
  const body = input.body.replace(/\r\n/g, '\n').trim();
  if (subject) query.push(`subject=${encodeURIComponent(subject)}`);
  if (body) query.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${addresses}${query.length > 0 ? `?${query.join('&')}` : ''}`;
}

export function validateMacro(macro: Macro): MacroError[] {
  const errors: MacroError[] = [];
  if (macro.steps.length === 0) {
    errors.push({ stepId: '', message: 'Add at least one step first.' });
    return errors;
  }
  for (const step of macro.steps) {
    if (step.type === 'link') {
      if (!normalizeUrl(step.url)) {
        errors.push({ stepId: step.id, message: 'Add a web address, like example.com or https://example.com.' });
      }
    } else if (step.type === 'copy') {
      if (!step.text.trim()) {
        errors.push({ stepId: step.id, message: 'Add the text you want to copy.' });
      }
    } else if (step.type === 'email') {
      const to = step.to.trim();
      if (!to) {
        errors.push({ stepId: step.id, message: 'Add at least one email address in “To”.' });
      } else if (!isValidEmailList(to)) {
        errors.push({ stepId: step.id, message: 'That email address does not look right.' });
      }
    }
  }
  return errors;
}

export function buildMacroPlan(macro: Macro): MacroPlan {
  const copies: string[] = [];
  const targets: MacroTarget[] = [];

  for (const step of macro.steps) {
    if (step.type === 'copy') {
      if (step.text.trim()) copies.push(step.text);
    } else if (step.type === 'link') {
      const url = normalizeUrl(step.url);
      if (url) targets.push({ kind: 'link', url, label: url });
    } else {
      const to = normalizeEmailList(step.to);
      if (to) {
        const subject = step.subject.trim();
        targets.push({
          kind: 'email',
          url: buildMailto({ to, subject, body: step.body }),
          label: subject ? `Email: ${subject}` : `Email to ${to}`,
        });
      }
    }
  }

  return { copies, targets };
}

export function summarizeMacro(macro: Macro): string {
  const counts: Record<MacroStepType, number> = { link: 0, copy: 0, email: 0 };
  for (const step of macro.steps) counts[step.type] += 1;

  const parts: string[] = [];
  if (counts.link > 0) parts.push(`${counts.link} ${counts.link === 1 ? 'link' : 'links'}`);
  if (counts.email > 0) parts.push(`${counts.email} ${counts.email === 1 ? 'email' : 'emails'}`);
  if (counts.copy > 0) parts.push(`${counts.copy} ${counts.copy === 1 ? 'copy' : 'copies'}`);
  return parts.length > 0 ? parts.join(' · ') : 'No steps yet';
}

export function sanitizeMacros(value: unknown, now = Date.now()): Macro[] | null {
  if (!Array.isArray(value)) return null;
  const macros: Macro[] = [];
  for (const item of value) {
    if (typeof item !== 'object' || item === null) continue;
    const record = item as Record<string, unknown>;
    if (typeof record.id !== 'string') continue;

    const steps: MacroStep[] = [];
    const rawSteps = Array.isArray(record.steps) ? record.steps : [];
    for (const rawStep of rawSteps) {
      if (typeof rawStep !== 'object' || rawStep === null) continue;
      const step = rawStep as Record<string, unknown>;
      const type = step.type === 'link' || step.type === 'copy' || step.type === 'email' ? step.type : null;
      if (!type || typeof step.id !== 'string') continue;
      steps.push({
        id: step.id,
        type,
        url: typeof step.url === 'string' ? step.url : '',
        text: typeof step.text === 'string' ? step.text : '',
        to: typeof step.to === 'string' ? step.to : '',
        subject: typeof step.subject === 'string' ? step.subject : '',
        body: typeof step.body === 'string' ? step.body : '',
      });
    }

    macros.push({
      id: record.id,
      title: typeof record.title === 'string' ? record.title : '',
      steps,
      updatedAt: typeof record.updatedAt === 'number' ? record.updatedAt : now,
    });
  }
  return macros;
}

export function starterMacros(now = Date.now()): Macro[] {
  return [
    {
      id: 'starter-morning',
      title: 'Morning launch',
      updatedAt: now,
      steps: [
        { id: 'starter-morning-1', type: 'link', url: 'https://calendar.google.com', text: '', to: '', subject: '', body: '' },
        {
          id: 'starter-morning-2',
          type: 'copy',
          url: '',
          text: 'Top 3 for today:\n1. \n2. \n3. ',
          to: '',
          subject: '',
          body: '',
        },
      ],
    },
    {
      id: 'starter-follow-up',
      title: 'Follow-up email',
      updatedAt: now - 1,
      steps: [
        {
          id: 'starter-follow-up-1',
          type: 'email',
          url: '',
          text: '',
          to: 'name@example.com',
          subject: 'Quick follow-up',
          body: 'Hi [name],\n\nJust checking in on this. Is there anything you need from me?\n\nThanks,\n[your name]',
        },
      ],
    },
    {
      id: 'starter-wrap-up',
      title: 'Wrap up the day',
      updatedAt: now - 2,
      steps: [
        {
          id: 'starter-wrap-up-1',
          type: 'copy',
          url: '',
          text: 'Today I finished:\n- \n\nTomorrow I will start with:\n- \n\nBlockers:\n- ',
          to: '',
          subject: '',
          body: '',
        },
      ],
    },
  ];
}
