import { ClipboardCheck, EyeOff, ImageDown, StickyNote, Timer, Volume2, type LucideIcon } from 'lucide-react';

export type ToolTone = 'orange' | 'butter' | 'sky' | 'forest' | 'peach' | 'paper';

export type ToolId = 'clean-paste' | 'desk-dial' | 'privacy-blur' | 'read-to-me' | 'drop-chute' | 'snippets';

export type ToolMeta = {
  id: ToolId;
  path: string;
  title: string;
  kicker: string;
  blurb: string;
  cardBlurb: string;
  tone: ToolTone;
  icon: LucideIcon;
};

export const TOOLS: ToolMeta[] = [
  {
    id: 'clean-paste',
    path: '/tools/clean-paste',
    title: 'Clean Paste',
    kicker: 'Text tidy-upper',
    blurb: 'Paste copied text from anywhere. Tibbet strips odd quotes, stray spaces, and hidden junk so it looks right everywhere.',
    cardBlurb: 'Make copied text look right before you send it.',
    tone: 'orange',
    icon: ClipboardCheck,
  },
  {
    id: 'desk-dial',
    path: '/tools/desk-dial',
    title: 'Desk Dial',
    kicker: 'Tactile timer',
    blurb: 'Turn the knob to set a timer. Start it, forget it, and let a soft chime bring you back.',
    cardBlurb: 'A round timer you set by dragging a knob. Soft bell included.',
    tone: 'butter',
    icon: Timer,
  },
  {
    id: 'privacy-blur',
    path: '/tools/privacy-blur',
    title: 'Privacy Blur',
    kicker: 'Screenshot redactor',
    blurb: 'Drop in a screenshot, brush over anything private, and save a clean copy. The hidden pixels are replaced, not just covered.',
    cardBlurb: 'Hide passwords, names, and messages before you share.',
    tone: 'sky',
    icon: EyeOff,
  },
  {
    id: 'read-to-me',
    path: '/tools/read-to-me',
    title: 'Read To Me',
    kicker: 'Read-aloud',
    blurb: 'Paste an article or a note, press play, and follow along as your device reads it aloud.',
    cardBlurb: 'Turn any text into audio with the voices on your device.',
    tone: 'forest',
    icon: Volume2,
  },
  {
    id: 'drop-chute',
    path: '/tools/drop-chute',
    title: 'Drop Chute',
    kicker: 'Image slimmer',
    blurb: 'Drop images in. Get smaller copies in WebP, JPEG, or PNG, ready to send. It all happens on your device.',
    cardBlurb: 'Shrink heavy images for email, chat, and the web.',
    tone: 'peach',
    icon: ImageDown,
  },
  {
    id: 'snippets',
    path: '/tools/snippets',
    title: 'Snippets',
    kicker: 'One-click clipboard',
    blurb: 'Keep the bits of text you type all the time. One click puts them on your clipboard.',
    cardBlurb: 'Save the text you reuse and copy it in one click.',
    tone: 'paper',
    icon: StickyNote,
  },
];

export const TOOL_BY_PATH = new Map(TOOLS.map((tool) => [tool.path, tool]));
export const TOOL_BY_ID = new Map(TOOLS.map((tool) => [tool.id, tool]));
