import {
  ClipboardCheck,
  EyeOff,
  ImageDown,
  Mic,
  PictureInPicture2,
  ScanText,
  StickyNote,
  Timer,
  Volume2,
  Workflow,
  type LucideIcon,
} from 'lucide-react';

export type ToolTone = 'orange' | 'butter' | 'sky' | 'forest' | 'peach' | 'paper';

export type ToolId =
  | 'dictate'
  | 'island'
  | 'macros'
  | 'clean-paste'
  | 'privacy-blur'
  | 'drop-chute'
  | 'grab-text'
  | 'snippets'
  | 'desk-dial'
  | 'read-to-me';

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
    id: 'dictate',
    path: '/tools/dictate',
    title: 'Dictate',
    kicker: 'Voice typing',
    blurb:
      'Talk instead of typing. Your words appear as you speak and you can edit them on the page. Say simple commands for punctuation and line breaks, then copy the text or save it to Snippets.',
    cardBlurb: 'Speak your text. Add punctuation by voice. Copy it in one tap.',
    tone: 'sky',
    icon: Mic,
  },
  {
    id: 'island',
    path: '/tools/island',
    title: 'Island',
    kicker: 'Floating timer and note',
    blurb:
      'Keep a small timer and a pinned note on top of your other windows. Use it for focus sprints, quick reminders, or a number you need to see.',
    cardBlurb: 'A mini timer and note that float above your other windows.',
    tone: 'forest',
    icon: PictureInPicture2,
  },
  {
    id: 'macros',
    path: '/tools/macros',
    title: 'Macro Deck',
    kicker: 'One-click routines',
    blurb:
      'Line up links, an email draft, and text to copy. One click copies the text first, then asks the browser to open your links and drafts in order.',
    cardBlurb: 'Open your usual tabs, draft an email, and copy text in one click.',
    tone: 'butter',
    icon: Workflow,
  },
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
    id: 'grab-text',
    path: '/tools/grab-text',
    title: 'Grab Text',
    kicker: 'Screenshot reader',
    blurb:
      'Drop or paste a screenshot. Tibbet reads the words on this device, then you can fix them and copy them.',
    cardBlurb: 'Copy the words out of a screenshot. No upload.',
    tone: 'sky',
    icon: ScanText,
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
    id: 'read-to-me',
    path: '/tools/read-to-me',
    title: 'Read To Me',
    kicker: 'Read-aloud',
    blurb: 'Paste an article or a note, press play, and follow along as your device reads it aloud.',
    cardBlurb: 'Turn any text into audio with the voices on your device.',
    tone: 'forest',
    icon: Volume2,
  },
];

export const TOOL_BY_PATH = new Map(TOOLS.map((tool) => [tool.path, tool]));
export const TOOL_BY_ID = new Map(TOOLS.map((tool) => [tool.id, tool]));
