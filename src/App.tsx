import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CloudOff, LayoutGrid, ShieldCheck, Smartphone } from 'lucide-react';
import { BrandMark, Wordmark } from './components/Brand';
import { ToastProvider, useToast } from './components/Toast';
import { Link, RouterProvider, useRouter } from './lib/router';
import { TOOL_BY_PATH, TOOLS } from './tools';
import { Home } from './pages/Home';
import { NotFoundPage, PrivacyPage, SupportPage } from './pages/StaticPages';
import { CleanPaste } from './tools/CleanPaste';
import { DeskDial } from './tools/DeskDial';
import { PrivacyBlur } from './tools/PrivacyBlur';
import { ReadToMe } from './tools/ReadToMe';
import { DropChute } from './tools/DropChute';
import { Snippets } from './tools/Snippets';
import { Dictate } from './tools/Dictate';
import { Island, IslandLive } from './tools/Island';
import { Macros } from './tools/Macros';
import { GrabText } from './tools/GrabText';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

function renderPage(path: string): ReactNode {
  switch (path) {
    case '/':
      return <Home />;
    case '/tools/clean-paste':
      return <CleanPaste />;
    case '/tools/desk-dial':
      return <DeskDial />;
    case '/tools/privacy-blur':
      return <PrivacyBlur />;
    case '/tools/read-to-me':
      return <ReadToMe />;
    case '/tools/drop-chute':
      return <DropChute />;
    case '/tools/snippets':
      return <Snippets />;
    case '/tools/dictate':
      return <Dictate />;
    case '/tools/island':
      return <Island />;
    case '/tools/macros':
      return <Macros />;
    case '/tools/grab-text':
      return <GrabText />;
    case '/privacy':
      return <PrivacyPage />;
    case '/support':
      return <SupportPage />;
    default:
      return <NotFoundPage />;
  }
}

function Shell() {
  const { path } = useRouter();
  const showToast = useToast();
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const mainRef = useRef<HTMLElement>(null);
  const firstPathRef = useRef(true);

  const tool = TOOL_BY_PATH.get(path);
  const pageTitle =
    path === '/'
      ? 'Tibbet — little tools that feel good'
      : path === '/privacy'
        ? 'Privacy · Tibbet'
        : path === '/support'
          ? 'Support · Tibbet'
          : tool
            ? `${tool.title} · Tibbet`
            : 'Not found · Tibbet';

  useEffect(() => {
    if (tool?.id === 'desk-dial') return;
    document.title = pageTitle;
  }, [path, pageTitle, tool]);

  useEffect(() => {
    if (firstPathRef.current) {
      firstPathRef.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
  }, [path]);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallEvent(null);
      showToast({ message: 'Tibbet is installed. Look for it in your apps.', tone: 'success' });
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [showToast]);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    };
    if (document.readyState === 'complete') {
      register();
      return;
    }
    window.addEventListener('load', register);
    return () => window.removeEventListener('load', register);
  }, []);

  const handleInstall = async () => {
    if (!installEvent) return;
    try {
      await installEvent.prompt();
      await installEvent.userChoice;
    } catch {
      // The install prompt can be dismissed by the browser.
    }
    setInstallEvent(null);
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/" className="brand" aria-label="Tibbet home">
          <BrandMark size={40} />
          <Wordmark />
        </Link>

        <nav className="side-nav" aria-label="Tools">
          <Link to="/" className={`side-link ${path === '/' ? 'is-active' : ''}`} aria-current={path === '/' ? 'page' : undefined}>
            <LayoutGrid size={18} strokeWidth={2} aria-hidden="true" />
            <span>The deck</span>
          </Link>
          <p className="side-label">Tiny tools</p>
          {TOOLS.map((item) => {
            const Icon = item.icon;
            const active = path === item.path;
            return (
              <Link
                key={item.id}
                to={item.path}
                className={`side-link ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={18} strokeWidth={2} aria-hidden="true" />
                <span>{item.title}</span>
              </Link>
            );
          })}
        </nav>

        <div className="side-foot">
          {installEvent && (
            <button type="button" className="install-btn" onClick={() => void handleInstall()}>
              <Smartphone size={18} aria-hidden="true" />
              <span>
                <strong>Install Tibbet</strong>
                <small>Use it like any other app</small>
              </span>
            </button>
          )}
          <div className="privacy-note">
            <ShieldCheck size={17} aria-hidden="true" />
            <p>
              <strong>Private by default.</strong> Files, notes, and macros stay on this device.
            </p>
          </div>
          <div className="side-bottom">
            <span>Tibbet v1.2.0</span>
            <span className="side-links">
              <Link to="/privacy">Privacy</Link>
              <span aria-hidden="true">·</span>
              <Link to="/support">Support</Link>
            </span>
          </div>
        </div>
      </aside>

      <header className="mobile-top">
        <Link to="/" className="brand" aria-label="Tibbet home">
          <BrandMark size={34} />
          <Wordmark />
        </Link>
        {installEvent && (
          <button type="button" className="chip-btn" onClick={() => void handleInstall()}>
            <Smartphone size={15} aria-hidden="true" />
            Install
          </button>
        )}
      </header>

      <nav className="mobile-tools" aria-label="Tools">
        <Link to="/" className={`mobile-chip ${path === '/' ? 'is-active' : ''}`} aria-current={path === '/' ? 'page' : undefined}>
          The deck
        </Link>
        {TOOLS.map((item) => {
          const active = path === item.path;
          return (
            <Link
              key={item.id}
              to={item.path}
              className={`mobile-chip ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              {item.title}
            </Link>
          );
        })}
      </nav>

      <main ref={mainRef} id="main" tabIndex={-1} className={`main ${path === '/' ? 'main--home' : ''}`}>
        <div className="route" key={path}>
          {renderPage(path)}
        </div>
      </main>

      {!online && (
        <div className="offline-chip" role="status">
          <CloudOff size={15} aria-hidden="true" />
          You are offline. Tibbet still works.
        </div>
      )}
    </div>
  );
}

function isFloatingIsland(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.replace(/\/+$/, '') === '/tools/island' && new URLSearchParams(window.location.search).has('float');
}

export default function App() {
  const [floating] = useState(isFloatingIsland);
  if (floating) return <IslandLive standalone />;

  return (
    <RouterProvider>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </RouterProvider>
  );
}
