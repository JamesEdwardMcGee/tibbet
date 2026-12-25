import type { ReactNode } from 'react';
import { ArrowLeft, ArrowUpRight, Library } from 'lucide-react';
import { Link } from '../lib/router';

const ISSUES_URL = 'https://github.com/JamesEdwardMcGee/tibbet/issues';

function PageShell({
  eyebrow,
  title,
  lead,
  children,
}: {
  eyebrow: string;
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <article className="static-page">
      <Link to="/" className="back-link">
        <ArrowLeft size={16} strokeWidth={2.4} aria-hidden="true" />
        The deck
      </Link>
      <header className="static-head">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {lead && <p className="static-lead">{lead}</p>}
      </header>
      {children}
    </article>
  );
}

export function PrivacyPage() {
  return (
    <PageShell
      eyebrow="Privacy"
      title="Your stuff stays yours."
      lead="Tibbet has no accounts, no ads, no analytics, and no tracking. The tools run on your device, and files and notes stay in your browser."
    >
      <div className="paper-card static-card prose">
        <p className="updated">Last updated: 25 December 2026</p>

        <h2>The short version</h2>
        <p>
          Tibbet does not collect, store, sell, or share your personal data. We do not run a server that receives
          your text, images, notes, or snippets. The app has no sign-up and no usage limits.
        </p>

        <h2>What stays on your device</h2>
        <ul>
          <li>
            <strong>Clean Paste</strong> reads and tidies text in the open window. The text is not saved.
          </li>
          <li>
            <strong>Desk Dial</strong> keeps your last timer length and your chime choice in local storage.
          </li>
          <li>
            <strong>Privacy Blur</strong> and <strong>Drop Chute</strong> read images into memory, edit them on a
            canvas, and save a copy only when you press Save. Images are never uploaded.
          </li>
          <li>
            <strong>Grab Text</strong> reads words from screenshots in this browser with a text reader built into
            Tibbet. The screenshot and its words stay in memory and are never uploaded. See “Grab Text and your
            screenshots” below.
          </li>
          <li>
            <strong>Snippets</strong> saves your snippets, and <strong>Clean Paste</strong> saves your recipe
            choices, in the local storage of this browser or app on this device.
          </li>
          <li>
            <strong>Dictate</strong> saves your transcript as a draft in local storage. If you add your own Groq API
            key, the key is saved in local storage in this browser or app. When you press Save to Snippets, the text
            joins your snippets on this device. See “Dictate and your speech service” below for how speech
            recognition works.
          </li>
          <li>
            <strong>Island</strong> keeps its timer and pinned note in local storage, so they are there next time.
          </li>
          <li>
            <strong>Macro Deck</strong> saves your macros in local storage. When you press Run, it copies the text
            you chose and opens the links and email drafts you set up in new tabs.
          </li>
        </ul>
        <p>
          You can remove this local data at any time. In a browser, clear the site data for Tibbet. In the desktop
          or Store app, uninstall the app or clear its app data.
        </p>

        <h2>Read To Me and your voice engine</h2>
        <p>
          Read To Me asks your browser or operating system to read text aloud. Most voices work on your device.
          Some browser voices use an internet service from the browser maker. The voice list marks on-device
          voices. Tibbet itself does not receive or record your text or audio.
        </p>

        <h2>Dictate and your speech service</h2>
        <p>
          By default, Dictate uses the speech recognition built into your browser. In Microsoft Edge and Google
          Chrome, speech recognition usually sends audio to the browser maker’s speech service to turn it into text.
          That audio is handled by the browser maker under its own privacy policy. Firefox 160 and later do speech
          recognition on your device, and other browsers follow their own speech settings. Tibbet does not receive,
          keep, or send your audio or transcript. If you do not want audio to leave your device, use a browser that
          does speech recognition on your device. Voice typing needs a microphone, and some browsers also need an
          internet connection.
        </p>
        <p>
          If you add your own Groq API key, Dictate switches to Groq voice. While you listen, Tibbet records audio
          from your microphone in this browser and sends it with your key to Groq’s speech-to-text service at
          api.groq.com. Groq turns the audio into text under the{' '}
          <a href="https://groq.com/privacy-policy" target="_blank" rel="noreferrer">
            Groq Privacy Policy
          </a>
          . Tibbet has no server and never receives your key, audio, or transcript. The key stays in local storage in
          this browser or app, is sent only to Groq, and is removed when you press Remove key or clear site data.
          Groq bills your Groq account for the requests you make, with a minimum billed length of 10 seconds per
          request. Remove the key at any time to return to browser speech. Groq voice needs an internet connection
          and a browser that can record audio.
        </p>

        <h2>Grab Text and your screenshots</h2>
        <p>
          Grab Text uses a text reader (Tesseract) bundled with Tibbet. It reads English words from screenshots on
          your device. The screenshot and the words it finds are not sent to Tibbet or any other service. The first
          time you use Grab Text, the browser downloads the reader files from this website and keeps a copy for
          offline use. After that, Grab Text works without a connection.
        </p>

        <h2>Clipboard</h2>
        <p>
          Tibbet reads or writes your clipboard only when you press Paste, Copy, or Run (in Macro Deck). The
          clipboard is used for that action only.
        </p>

        <h2>Website, Store, and hosting</h2>
        <p>
          This website is a static app. Its hosting provider may keep standard server logs, such as an IP address
          and browser type, to deliver and protect the service. We do not use those logs to identify you. If you
          install Tibbet from the Microsoft Store, Microsoft handles the download and any purchase under the
          Microsoft privacy statement.
        </p>

        <h2>Children</h2>
        <p>
          Tibbet is a general-purpose tool. It is not directed at children under 13, and we do not knowingly
          collect data from anyone.
        </p>

        <h2>Changes and contact</h2>
        <p>
          If this policy changes, the new version will appear on this page with a new date. Questions or requests
          can go through the <Link to="/support">Support page</Link> or the{' '}
          <a href={ISSUES_URL} target="_blank" rel="noreferrer">
            public issue tracker
          </a>
          . Please do not post private text or images in a public issue.
        </p>
      </div>
    </PageShell>
  );
}

export function SupportPage() {
  return (
    <PageShell
      eyebrow="Support"
      title="Need a hand?"
      lead="Quick answers for Tibbet. If something is still stuck, send a note."
    >
      <div className="support-grid">
        <section className="paper-card static-card prose">
          <h2>Common questions</h2>

          <h3>How do I install Tibbet?</h3>
          <p>
            On a computer, open Tibbet in Edge or Chrome and click <strong>Install Tibbet</strong> in the sidebar
            when your browser offers it. On Windows, you can also search for <strong>Tibbet</strong> in the
            Microsoft Store once the listing is live.
          </p>

          <h3>Does Tibbet work offline?</h3>
          <p>
            Yes. After the app has loaded once, the web version works offline. Installed copies open straight from
            your device. Read-aloud voices marked “on device” also work offline. The first use of Grab Text needs a
            connection to load the text reader; after that, it works offline too. Browser speech recognition and
            Groq voice may need a connection, because audio can go to a speech service.
          </p>

          <h3>Where are my snippets and settings?</h3>
          <p>
            They stay in this browser or app on this device. That includes snippets, macros, your Dictate draft, the
            Island timer and note, and tool settings. There is no Tibbet account and no cloud sync. Clearing site data
            or uninstalling removes them, so keep your own copy of anything important.
          </p>

          <h3>Dictate does not start, or no words appear.</h3>
          <p>
            Voice typing needs a microphone. Recent versions of Microsoft Edge, Google Chrome, Firefox (160 and
            later), and Safari include browser speech recognition; Firefox on Android does not. Allow microphone
            access when the browser asks, and check that the right microphone is selected in your system sound
            settings. Edge and Chrome usually use an internet speech service, so they need a connection. Firefox 160
            and later work on your device. If your browser has no speech recognition, or you would rather send audio
            to Groq, add your own Groq key as described below.
          </p>

          <h3>How do I use my own Groq key for Dictate?</h3>
          <p>
            Open Dictate, press Add Groq key, paste a key from{' '}
            <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer">console.groq.com/keys</a>, and
            press Save key. Tibbet checks the key with Groq and keeps it in this browser only. With a key saved,
            Dictate records while you listen and sends the audio to Groq to become text. Words appear about every 10
            seconds as you pause, and right away when you stop. Groq bills your Groq account, with a 10-second
            minimum for each request, and handles the audio under its own{' '}
            <a href="https://groq.com/privacy-policy" target="_blank" rel="noreferrer">
              privacy policy
            </a>
            . Press Groq voice on, then Remove key, to go back to browser speech.
          </p>

          <h3>Groq did not accept my key, or Dictate cannot reach Groq.</h3>
          <p>
            Check that you copied the whole key and that it is active in your Groq account, then press Save key
            again. If Tibbet says it could not reach Groq, check your internet connection. Audio goes to Groq only
            while you listen with a key saved, so you can remove the key at any time to stop using Groq.
          </p>

          <h3>Grab Text finds no words, or the words are wrong.</h3>
          <p>
            Grab Text reads English text and works best on sharp screenshots with clear, dark letters. Its first read
            needs an internet connection so Tibbet can load the text reader; after that, it works offline. If a word
            is wrong, click the words on the page and fix them before you copy them.
          </p>

          <h3>The Island does not stay on top of other windows.</h3>
          <p>
            Always-on-top uses a browser feature called Document Picture-in-Picture. Microsoft Edge and Google
            Chrome on a computer support it. Other browsers open the Island in a normal small window. If no window
            opens, allow pop-ups for Tibbet in your browser.
          </p>

          <h3>A macro opened no tabs.</h3>
          <p>
            Browsers can block pop-up tabs. When that happens, the result card shows the links Tibbet could not open.
            Select each link to open it by hand, or allow pop-ups for Tibbet. Macros open links in new tabs only when
            you press Run macro.
          </p>

          <h3>Read To Me has no voice, or stops talking.</h3>
          <p>
            Read To Me uses the voices your browser provides. Try Microsoft Edge, Chrome, or Safari. On Windows,
            check that a voice is installed in your system speech settings. If a voice pauses on its own, press
            Resume or pick another voice. Some browser voices need an internet connection.
          </p>

          <h3>Copy or Save did not work.</h3>
          <p>
            Browsers can block clipboard access inside embeds or private windows. In Privacy Blur, use{' '}
            <strong>Save PNG</strong> instead of Copy. A download may also be blocked by a pop-up or download
            setting in your browser.
          </p>

          <h3>Can I get a refund?</h3>
          <p>
            If you bought Tibbet through the Microsoft Store, Microsoft handles refunds. Use your Microsoft account
            order history or contact Microsoft Store support.
          </p>
        </section>

        <aside className="paper-card static-card support-contact">
          <span className="empty-badge" aria-hidden="true">
            <Library size={24} />
          </span>
          <h2>Send a note</h2>
          <p>
            Found a bug or have a small idea that would make a tool better? Open an issue on GitHub. It helps to
            include your browser or Windows version and the steps you took.
          </p>
          <a className="btn btn--dark" href={ISSUES_URL} target="_blank" rel="noreferrer">
            Open GitHub issues
            <ArrowUpRight size={17} aria-hidden="true" />
          </a>
          <p className="fine-print">Tibbet is made by James McGee. Please keep private details out of public issues.</p>
        </aside>
      </div>
    </PageShell>
  );
}

export function NotFoundPage() {
  return (
    <PageShell eyebrow="Lost card" title="This card is not in the deck." lead="The page may have moved, or the link has a typo.">
      <Link to="/" className="btn btn--dark">
        <ArrowLeft size={17} aria-hidden="true" />
        Back to the deck
      </Link>
    </PageShell>
  );
}
