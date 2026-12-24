import { ArrowDown, ArrowUpRight, Check, ClipboardCheck, EyeOff, Sparkles, Timer } from 'lucide-react';
import { Link } from '../lib/router';
import { TOOLS, type ToolId } from '../tools';
import { TOOL_ART } from '../components/ToolArt';

const CARD_SPANS: Record<ToolId, 4 | 5 | 7> = {
  dictate: 7,
  island: 5,
  macros: 5,
  'clean-paste': 7,
  'privacy-blur': 4,
  'drop-chute': 4,
  snippets: 4,
  'desk-dial': 5,
  'read-to-me': 7,
};

const COMING_SOON = [
  { title: 'Grab Text', hint: 'Copy words out of any screenshot', tone: 'sky' },
  { title: 'Clip Stash', hint: 'Keep the last things you copied', tone: 'butter' },
  { title: 'Color Pick', hint: 'Pick any color on your screen', tone: 'orange' },
  { title: 'Local Whisper', hint: 'Offline voice typing with a small open model', tone: 'forest' },
];

function HeroDeck() {
  return (
    <div className="hero-deck" aria-hidden="true">
      <div className="hero-card hero-card--sky">
        <div className="hero-card-top">
          <span className="hero-card-icon">
            <EyeOff size={18} />
          </span>
          <span className="hero-card-tag">Blur</span>
        </div>
        <div className="hero-blur-grid">
          {Array.from({ length: 16 }, (_, index) => (
            <span key={index} className={`hb hb-${index % 6}`} />
          ))}
        </div>
        <div className="hero-card-lines">
          <span style={{ width: '84%' }} />
          <span style={{ width: '56%' }} />
        </div>
      </div>

      <div className="hero-card hero-card--butter">
        <div className="hero-card-top">
          <span className="hero-card-icon">
            <Timer size={18} />
          </span>
          <span className="hero-card-tag">25</span>
        </div>
        <div className="hero-mini-dial">
          <span>25:00</span>
        </div>
        <div className="hero-card-lines">
          <span style={{ width: '64%' }} />
          <span style={{ width: '86%' }} />
        </div>
      </div>

      <div className="hero-card hero-card--orange">
        <div className="hero-card-top">
          <span className="hero-card-icon hero-card-icon--cream">
            <ClipboardCheck size={18} />
          </span>
          <span className="hero-card-tag">Clean</span>
        </div>
        <div className="hero-clean-sheet">
          <span className="hero-sheet-quote">“</span>
          <span className="hero-sheet-line" style={{ width: '80%' }} />
          <span className="hero-sheet-line" style={{ width: '92%' }} />
          <span className="hero-sheet-line" style={{ width: '58%' }} />
          <span className="hero-sheet-check">
            <Check size={14} strokeWidth={3.2} />
          </span>
        </div>
        <div className="hero-card-lines">
          <span style={{ width: '68%' }} />
        </div>
      </div>

      <div className="hero-badge">
        <span className="hero-badge-dot" />
        9 tools · one deck
      </div>
      <Sparkles className="hero-spark hero-spark--one" size={28} />
      <Sparkles className="hero-spark hero-spark--two" size={19} />
    </div>
  );
}

export function Home() {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const today = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);

  return (
    <div className="home">
      <header className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            {greeting} · {today}
          </p>
          <h1>
            Little tools.
            <br />
            <em>Good days.</em>
          </h1>
          <p className="hero-sub">
            Nine small, satisfying tools that make everyday computer chores feel good. No sign-up. No clutter.
            Files and notes stay on your device.
          </p>
          <div className="hero-actions">
            <Link to="/tools/dictate" className="btn btn--dark btn--large">
              Open Dictate
              <ArrowUpRight size={18} strokeWidth={2.4} aria-hidden="true" />
            </Link>
            <a href="#tools" className="btn btn--ghost btn--large">
              Browse the deck
              <ArrowDown size={17} strokeWidth={2.4} aria-hidden="true" />
            </a>
          </div>
          <ul className="hero-points" aria-label="Tibbet promises">
            <li>
              <Check size={15} strokeWidth={3} aria-hidden="true" />
              Works offline
            </li>
            <li>
              <Check size={15} strokeWidth={3} aria-hidden="true" />
              No account
            </li>
            <li>
              <Check size={15} strokeWidth={3} aria-hidden="true" />
              No files uploaded
            </li>
          </ul>
        </div>
        <div className="hero-art">
          <HeroDeck />
        </div>
      </header>

      <section className="deck-section" id="tools" aria-labelledby="deck-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">The deck</p>
            <h2 id="deck-title">Pick a tiny tool</h2>
          </div>
          <p className="section-note">Nine tools, ready now. Each one does one job well.</p>
        </div>

        <div className="deck-grid">
          {TOOLS.map((tool, index) => (
            <Link
              key={tool.id}
              to={tool.path}
              className={`tool-card tool-card--${tool.id} tone-${tool.tone} span-${CARD_SPANS[tool.id]}`}
            >
              <div className="tool-card-top">
                <span className="tool-num">{String(index + 1).padStart(2, '0')}</span>
                <span className="tool-open">
                  Open
                  <ArrowUpRight size={15} strokeWidth={2.4} aria-hidden="true" />
                </span>
              </div>
              <div className="tool-art" aria-hidden="true">
                {TOOL_ART[tool.id]}
              </div>
              <div className="tool-card-copy">
                <h3>{tool.title}</h3>
                <p>{tool.cardBlurb}</p>
              </div>
            </Link>
          ))}

          <aside className="workshop-card" aria-label="Tools in the workshop">
            <div className="workshop-top">
              <span className="workshop-tag">In the workshop</span>
              <Sparkles size={20} aria-hidden="true" />
            </div>
            <h3>More tiny tools are on the way.</h3>
            <p>We add one tool at a time, and each one has to earn its place. Next on the bench:</p>
            <ul className="soon-list">
              {COMING_SOON.map((item) => (
                <li key={item.title}>
                  <span className={`soon-dot tone-${item.tone}`} aria-hidden="true" />
                  <span className="soon-copy">
                    <strong>{item.title}</strong>
                    <small>{item.hint}</small>
                  </span>
                  <span className="soon-pill">Soon</span>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </section>

      <footer className="home-footer">
        <span>Tibbet v1.1.0 · Little tools that feel good.</span>
        <nav aria-label="About Tibbet">
          <Link to="/privacy">Privacy</Link>
          <Link to="/support">Support</Link>
          <a href="https://github.com/JamesEdwardMcGee/tibbet" target="_blank" rel="noreferrer">
            GitHub
          </a>
        </nav>
      </footer>
    </div>
  );
}
