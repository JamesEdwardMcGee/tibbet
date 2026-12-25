import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  Image as ImageIcon,
  Info,
  ScanText,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { useToast } from '../components/Toast';
import { TOOL_BY_ID } from '../tools';
import { copyText } from '../lib/clipboard';
import { pluralize } from '../lib/format';
import {
  countOcrWords,
  describeConfidence,
  describeOcrFailure,
  describeOcrProgress,
  looksLikeImageFile,
  normalizeOcrText,
  ocrScale,
} from '../lib/grabtext';
import { readImageText, terminateOcrWorker } from '../lib/ocr';

type Phase = 'idle' | 'preparing' | 'loading' | 'reading' | 'done' | 'empty' | 'error';
type ImageInfo = { name: string; width: number; height: number; previewUrl: string };
type PreparedImage = { canvas: HTMLCanvasElement; naturalWidth: number; naturalHeight: number };

/** Readable demo note, drawn in the browser so the sample needs no network file. */
async function makeDemoNoteBlob(): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Straight edges only: the text reader is less likely to mistake a clean page for glyphs.
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(0, 0, 1200, 760);
  ctx.fillStyle = '#E3EBF1';
  ctx.fillRect(0, 0, 1200, 24);
  ctx.fillRect(0, 736, 1200, 24);

  // A plain sans-serif title reads cleanly. Decorative side bars can look like extra letters to the reader.
  ctx.fillStyle = '#1D1B16';
  ctx.font = '700 58px Arial, sans-serif';
  ctx.fillText('Offsite notes', 96, 158);
  ctx.fillStyle = '#5E5A51';
  ctx.font = '500 30px Arial, sans-serif';
  ctx.fillText('Thursday 14 May  ·  Harbour Room', 96, 210);

  ctx.strokeStyle = 'rgba(29,27,22,0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 246);
  ctx.lineTo(1104, 246);
  ctx.stroke();

  ctx.fillStyle = '#1D1B16';
  ctx.font = '700 33px Arial, sans-serif';
  ctx.fillText('09:30', 96, 320);
  ctx.fillText('11:00', 96, 384);
  ctx.fillText('13:00', 96, 448);
  ctx.font = '500 33px Arial, sans-serif';
  ctx.fillText('Welcome and plan for the day', 240, 320);
  ctx.fillText('Demo: new customer dashboard', 240, 384);
  ctx.fillText('Lunch by the harbour', 240, 448);

  ctx.fillStyle = '#F3EEE4';
  ctx.fillRect(96, 484, 1008, 172);
  ctx.fillStyle = '#1D1B16';
  ctx.font = '700 32px Arial, sans-serif';
  ctx.fillText('Bring: laptop, charger, and one idea', 128, 540);
  ctx.fillStyle = '#45423B';
  ctx.font = '500 29px Arial, sans-serif';
  ctx.fillText('Wi-Fi: HarbourGuest', 128, 590);
  ctx.fillText('Password: sunrise-2026', 128, 632);

  ctx.fillStyle = '#817B70';
  ctx.font = '500 18px Arial, sans-serif';
  ctx.fillText('Demo screenshot  ·  All details are fake.', 96, 698);

  return new Promise<Blob | null>((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

async function prepareImage(blob: Blob): Promise<PreparedImage> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('decode'));
      image.src = url;
    });
    const naturalWidth = image.naturalWidth || image.width;
    const naturalHeight = image.naturalHeight || image.height;
    if (!naturalWidth || !naturalHeight) throw new Error('empty');

    const scale = ocrScale(naturalWidth, naturalHeight);
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('context');
    // A white base keeps dark text readable in screenshots that have transparent areas.
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, width, height);
    return { canvas, naturalWidth, naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function GrabText() {
  const tool = TOOL_BY_ID.get('grab-text')!;
  const showToast = useToast();

  const [imageInfo, setImageInfo] = useState<ImageInfo | null>(null);
  const [text, setText] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState('');
  const [confidence, setConfidence] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const runRef = useRef(0);
  const copiedTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      runRef.current += 1;
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
      void terminateOcrWorker();
    },
    [],
  );

  const runRecognition = useCallback(async (canvas: HTMLCanvasElement, token: number) => {
    setPhase('loading');
    setProgress(0.04);
    setStageLabel('Getting the text reader ready…');
    setError(null);
    setConfidence(null);
    try {
      const result = await readImageText(canvas, (info) => {
        if (runRef.current !== token) return;
        const mapped = describeOcrProgress(info.status, info.progress);
        setPhase(mapped.stage === 'reading' ? 'reading' : 'loading');
        setStageLabel(mapped.label);
        setProgress(mapped.progress);
      });
      if (runRef.current !== token) return;
      const cleaned = normalizeOcrText(result.text);
      setText(cleaned);
      setConfidence(result.confidence);
      setProgress(1);
      setPhase(cleaned ? 'done' : 'empty');
      setStageLabel(cleaned ? 'Finished reading.' : 'No words found.');
    } catch (err) {
      if (runRef.current !== token) return;
      setText('');
      setConfidence(null);
      setPhase('error');
      setError(describeOcrFailure(err));
    }
  }, []);

  const loadBlob = useCallback(
    async (blob: Blob, name: string) => {
      // Decode first, so a bad file leaves the current image and words untouched.
      let prepared: PreparedImage;
      try {
        prepared = await prepareImage(blob);
      } catch {
        showToast('That image could not be opened. Try a PNG, JPEG, or WebP.');
        return;
      }

      const token = ++runRef.current;
      canvasRef.current = prepared.canvas;
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      const previewUrl = URL.createObjectURL(blob);
      previewUrlRef.current = previewUrl;
      setImageInfo({ name, width: prepared.naturalWidth, height: prepared.naturalHeight, previewUrl });
      setText('');
      setConfidence(null);
      setError(null);
      setCopied(false);
      void runRecognition(prepared.canvas, token);
    },
    [runRecognition, showToast],
  );

  const loadFile = useCallback(
    (file: File, fallbackName?: string) => {
      if (!looksLikeImageFile(file)) {
        showToast('That file is not an image.');
        return;
      }
      void loadBlob(file, file.name || fallbackName || 'screenshot.png');
    },
    [loadBlob, showToast],
  );

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index];
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            loadFile(file, 'pasted-screenshot.png');
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadFile]);

  const openPicker = () => fileInputRef.current?.click();

  const loadSample = async () => {
    const blob = await makeDemoNoteBlob();
    if (!blob) {
      showToast('Could not build the sample screenshot.');
      return;
    }
    await loadBlob(blob, 'demo-note.png');
  };

  const clearImage = () => {
    runRef.current += 1;
    canvasRef.current = null;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setImageInfo(null);
    setText('');
    setConfidence(null);
    setError(null);
    setProgress(0);
    setStageLabel('');
    setPhase('idle');
    setCopied(false);
  };

  const retry = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const token = ++runRef.current;
    setCopied(false);
    setText('');
    void runRecognition(canvas, token);
  };

  const handleCopy = async () => {
    if (!text.trim()) {
      showToast('No words to copy yet.');
      return;
    }
    const ok = await copyText(text);
    if (!ok) {
      showToast('Copy was blocked. Select the words and copy them by hand.');
      return;
    }
    setCopied(true);
    if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(false), 1600);
    showToast({ message: 'Copied the words from the screenshot.', tone: 'success' });
  };

  const handleFileInput = (file: File | undefined) => {
    if (file) loadFile(file);
  };

  const onDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) loadFile(file);
  };

  const onDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    if (event.dataTransfer.types.includes('Files')) {
      event.dataTransfer.dropEffect = 'copy';
      setDragOver(true);
    }
  };

  const onDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOver(false);
  };

  const busy = phase === 'preparing' || phase === 'loading' || phase === 'reading';
  const words = countOcrWords(text);
  const hasText = text.trim().length > 0;
  const confidenceInfo = confidence !== null ? describeConfidence(confidence) : null;

  return (
    <div className="tool-page grab-page">
      <ToolHeader tool={tool} />

      <section
        className={`paper-card blur-stage grab-stage ${imageInfo ? 'has-image' : 'is-empty'} ${dragOver ? 'is-dragover' : ''}`}
        aria-label="Grab Text workspace"
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
      >
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            handleFileInput(event.target.files?.[0]);
            event.target.value = '';
          }}
        />

        {!imageInfo ? (
          <div className="blur-empty grab-empty">
            <span className="blur-empty-art grab-empty-art" aria-hidden="true">
              <ImageIcon size={34} strokeWidth={1.8} />
            </span>
            <h2>Drop a screenshot here</h2>
            <p>PNG, JPEG, or WebP. Tibbet reads the words on this device so you can edit them and copy them.</p>
            <div className="blur-empty-actions">
              <button type="button" className="btn btn--dark" onClick={openPicker}>
                <Upload size={17} aria-hidden="true" />
                Choose image
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => void loadSample()}>
                <Sparkles size={17} aria-hidden="true" />
                Try a sample
              </button>
            </div>
            <p className="fine-print">
              <ClipboardPaste size={14} aria-hidden="true" />
              or press Ctrl + V to paste from your clipboard
            </p>
          </div>
        ) : (
          <>
            <div className="grab-toolbar">
              <div className="grab-file">
                <strong>{imageInfo.name}</strong>
                <span>
                  {imageInfo.width} × {imageInfo.height} px · English text
                </span>
              </div>
              <div className="grab-actions">
                <button type="button" className="chip-btn" onClick={() => void loadSample()}>
                  <Sparkles size={15} aria-hidden="true" />
                  Sample
                </button>
                <button type="button" className="chip-btn" onClick={openPicker}>
                  <Upload size={15} aria-hidden="true" />
                  New image
                </button>
                <button
                  type="button"
                  className="btn btn--dark btn--small grab-copy-btn"
                  onClick={() => void handleCopy()}
                  disabled={!hasText || busy}
                >
                  {copied ? (
                    <Check size={15} strokeWidth={2.8} aria-hidden="true" />
                  ) : (
                    <Copy size={15} aria-hidden="true" />
                  )}
                  {copied ? 'Copied!' : 'Copy words'}
                </button>
                <button
                  type="button"
                  className="btn btn--icon-ghost"
                  onClick={clearImage}
                  aria-label="Clear image"
                  title="Clear image"
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grab-grid">
              <figure className="grab-preview">
                <img src={imageInfo.previewUrl} alt={`Screenshot to read: ${imageInfo.name}`} />
              </figure>

              <div className="grab-result">
                <div className="grab-result-head">
                  <h2>Words from the image</h2>
                  {phase === 'done' && confidenceInfo && (
                    <span className={`grab-confidence ${confidenceInfo.low ? 'is-low' : ''}`}>{confidenceInfo.label}</span>
                  )}
                </div>

                {busy ? (
                  <div className="grab-progress" role="status" aria-live="polite">
                    <span className="grab-progress-art" aria-hidden="true">
                      <ScanText size={28} />
                    </span>
                    <p className="grab-progress-label">{stageLabel || 'Reading the words…'}</p>
                    <div
                      className="grab-progress-track"
                      role="progressbar"
                      aria-label="Reading progress"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(progress * 100)}
                    >
                      <span style={{ width: `${Math.max(6, Math.round(progress * 100))}%` }} />
                    </div>
                    <p className="grab-progress-hint">The first read takes a moment. Later reads are faster.</p>
                  </div>
                ) : phase === 'error' ? (
                  <div className="grab-message" role="alert">
                    <span className="grab-message-art" aria-hidden="true">
                      <Info size={22} />
                    </span>
                    <p>{error}</p>
                    <div className="grab-message-actions">
                      <button type="button" className="btn btn--dark btn--small" onClick={retry}>
                        Try again
                      </button>
                      <button type="button" className="btn btn--ghost btn--small" onClick={() => void loadSample()}>
                        Try a sample
                      </button>
                    </div>
                  </div>
                ) : phase === 'empty' ? (
                  <div className="grab-message" role="status">
                    <span className="grab-message-art" aria-hidden="true">
                      <Info size={22} />
                    </span>
                    <p>No words found in this image. Try a sharper screenshot with larger, darker text.</p>
                    <div className="grab-message-actions">
                      <button type="button" className="btn btn--dark btn--small" onClick={openPicker}>
                        Choose another image
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <textarea
                      className="grab-text"
                      value={text}
                      onChange={(event) => {
                        setText(event.target.value);
                        setCopied(false);
                      }}
                      aria-label="Words from the image. You can edit them."
                      spellCheck
                    />
                    <div className="grab-result-foot">
                      <span>
                        {words} {pluralize(words, 'word', 'words')}
                      </span>
                      <span>
                        {confidenceInfo?.low
                          ? 'Low confidence. Check the words against the image.'
                          : 'Edit any word before you copy.'}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </>
        )}

        {dragOver && imageInfo && <div className="blur-drop-overlay">Drop to read this image</div>}
      </section>

      <p className="privacy-strip">
        <ShieldCheck size={16} aria-hidden="true" />
        The screenshot and its words stay in this window. The English text reader is part of Tibbet and runs on this
        device. Nothing is uploaded.
      </p>
    </div>
  );
}
