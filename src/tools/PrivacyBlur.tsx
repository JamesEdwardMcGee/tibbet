import { useCallback, useEffect, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ClipboardPaste,
  Copy,
  Download,
  EyeOff,
  Image as ImageIcon,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { useToast } from '../components/Toast';
import { TOOL_BY_ID } from '../tools';
import { copyPngBlob } from '../lib/clipboard';
import { baseName, pluralize } from '../lib/format';

type RedactMode = 'mosaic' | 'blackout';
type Point = { x: number; y: number };
type Stroke = { mode: RedactMode; radius: number; points: Point[] };
type ImageInfo = { name: string; width: number; height: number };

const MAX_IMAGE_SIDE = 2200;
const BRUSHES = [
  { label: 'Small', display: 26, dot: 8 },
  { label: 'Medium', display: 48, dot: 14 },
  { label: 'Large', display: 78, dot: 20 },
] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Replace pixels with chunky blocks sampled from the untouched source image. */
function pixelateAt(ctx: CanvasRenderingContext2D, source: ImageData, x: number, y: number, radius: number) {
  const block = Math.max(6, Math.round(radius * 0.42));
  const { width, height, data } = source;
  const startX = Math.floor((x - radius) / block) * block;
  const endX = Math.ceil((x + radius) / block) * block;
  const startY = Math.floor((y - radius) / block) * block;
  const endY = Math.ceil((y + radius) / block) * block;

  for (let gy = startY; gy <= endY; gy += block) {
    for (let gx = startX; gx <= endX; gx += block) {
      const centerX = gx + block / 2;
      const centerY = gy + block / 2;
      const dx = centerX - x;
      const dy = centerY - y;
      if (dx * dx + dy * dy > radius * radius) continue;
      if (gx < 0 || gy < 0 || gx >= width || gy >= height) continue;
      const sx = clamp(Math.floor(centerX), 0, width - 1);
      const sy = clamp(Math.floor(centerY), 0, height - 1);
      const index = (sy * width + sx) * 4;
      ctx.fillStyle = `rgba(${data[index]}, ${data[index + 1]}, ${data[index + 2]}, ${(data[index + 3] / 255).toFixed(3)})`;
      ctx.fillRect(gx, gy, block + 1, block + 1);
    }
  }
}

function paintDot(ctx: CanvasRenderingContext2D, source: ImageData, stroke: Stroke, point: Point) {
  if (stroke.mode === 'blackout') {
    ctx.beginPath();
    ctx.arc(point.x, point.y, stroke.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#1B1916';
    ctx.fill();
    return;
  }
  pixelateAt(ctx, source, point.x, point.y, stroke.radius);
}

function paintSegment(ctx: CanvasRenderingContext2D, source: ImageData, stroke: Stroke, from: Point, to: Point) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);

  if (stroke.mode === 'blackout') {
    ctx.strokeStyle = '#1B1916';
    ctx.fillStyle = '#1B1916';
    ctx.lineWidth = stroke.radius * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (distance < 0.01) {
      paintDot(ctx, source, stroke, to);
      return;
    }
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    return;
  }

  if (distance < 0.01) {
    pixelateAt(ctx, source, to.x, to.y, stroke.radius);
    return;
  }

  const stepLength = Math.max(3, stroke.radius * 0.28);
  const steps = Math.max(1, Math.ceil(distance / stepLength));
  for (let index = 1; index <= steps; index += 1) {
    const t = index / steps;
    pixelateAt(ctx, source, from.x + dx * t, from.y + dy * t, stroke.radius);
  }
}

function pointerToImage(event: { clientX: number; clientY: number }, canvas: HTMLCanvasElement): Point {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
  const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  return { x: clamp(x, 0, canvas.width - 0.5), y: clamp(y, 0, canvas.height - 0.5) };
}

async function makeDemoInvoiceBlob(): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#E8EEF3';
  ctx.fillRect(0, 0, 1200, 760);
  roundedRectPath(ctx, 64, 44, 1072, 672, 28);
  ctx.fillStyle = '#FFFDF8';
  ctx.fill();
  ctx.strokeStyle = '#1D1B16';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.save();
  roundedRectPath(ctx, 64, 44, 1072, 672, 28);
  ctx.clip();
  ctx.fillStyle = '#F3EEE4';
  ctx.fillRect(64, 44, 1072, 62);
  ctx.restore();
  ctx.strokeStyle = 'rgba(29,27,22,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 106);
  ctx.lineTo(1136, 106);
  ctx.stroke();

  const traffic = [
    { x: 104, color: '#EF5B2A' },
    { x: 134, color: '#F2C84B' },
    { x: 164, color: '#2E5A47' },
  ];
  for (const dot of traffic) {
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, 75, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  roundedRectPath(ctx, 206, 58, 520, 34, 17);
  ctx.fillStyle = '#FFFDF8';
  ctx.fill();
  ctx.fillStyle = '#777267';
  ctx.font = '500 16px Arial, sans-serif';
  ctx.fillText('billing.willowstudio.example/invoice/TB-2048', 224, 80);

  ctx.fillStyle = '#1D1B16';
  ctx.font = '700 42px Georgia, "Times New Roman", serif';
  ctx.fillText('Willow Studio', 112, 182);
  ctx.fillStyle = '#6C675D';
  ctx.font = '500 20px Arial, sans-serif';
  ctx.fillText('Invoice TB-2048  ·  Issued 12 Dec 2026', 112, 214);

  roundedRectPath(ctx, 954, 146, 126, 46, 23);
  ctx.fillStyle = '#CFE3D6';
  ctx.fill();
  ctx.strokeStyle = '#1D1B16';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#1E3B30';
  ctx.font = '800 18px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAID', 1017, 176);
  ctx.textAlign = 'left';

  ctx.strokeStyle = 'rgba(29,27,22,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(112, 244);
  ctx.lineTo(1080, 244);
  ctx.stroke();

  ctx.fillStyle = '#8B8579';
  ctx.font = '800 14px Arial, sans-serif';
  ctx.fillText('BILLED TO', 112, 286);
  ctx.fillStyle = '#1D1B16';
  ctx.font = '700 27px Arial, sans-serif';
  ctx.fillText('Alex Morgan', 112, 324);
  ctx.fillStyle = '#4E4A42';
  ctx.font = '500 21px Arial, sans-serif';
  ctx.fillText('14 Harbour Lane', 112, 360);
  ctx.fillText('Bristol BS1 4TR', 112, 390);
  ctx.fillText('alex.morgan@example.com', 112, 426);
  ctx.fillText('+44 7700 900 142', 112, 456);

  ctx.fillStyle = '#8B8579';
  ctx.font = '800 14px Arial, sans-serif';
  ctx.fillText('PAYMENT METHOD', 650, 286);
  ctx.fillStyle = '#1D1B16';
  ctx.font = '700 25px Arial, sans-serif';
  ctx.fillText('Visa ending 4242', 650, 324);
  ctx.fillStyle = '#6C675D';
  ctx.font = '600 16px Arial, sans-serif';
  ctx.fillText('Card number', 650, 364);
  ctx.fillStyle = '#1D1B16';
  ctx.font = '700 28px "Courier New", monospace';
  ctx.fillText('4242 4242 4242 4242', 650, 400);
  ctx.fillStyle = '#6C675D';
  ctx.font = '500 19px Arial, sans-serif';
  ctx.fillText('Expires 08/29  ·  CVC 123', 650, 436);

  roundedRectPath(ctx, 112, 492, 968, 118, 20);
  ctx.fillStyle = '#F4EFE6';
  ctx.fill();
  ctx.fillStyle = '#1D1B16';
  ctx.font = '700 22px Arial, sans-serif';
  ctx.fillText('Brand identity sprint', 144, 536);
  ctx.fillStyle = '#6C675D';
  ctx.font = '500 18px Arial, sans-serif';
  ctx.fillText('One project  ·  Due 10 Dec 2026', 144, 570);
  ctx.fillStyle = '#1D1B16';
  ctx.font = '700 24px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('£1,240.00', 1048, 548);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#8B8579';
  ctx.font = '500 17px Arial, sans-serif';
  ctx.fillText('Demo screenshot  ·  All names, numbers, and details are fake.', 112, 668);

  return new Promise<Blob | null>((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

export function PrivacyBlur() {
  const tool = TOOL_BY_ID.get('privacy-blur')!;
  const showToast = useToast();

  const [imageInfo, setImageInfo] = useState<ImageInfo | null>(null);
  const [mode, setMode] = useState<RedactMode>('mosaic');
  const [brushIndex, setBrushIndex] = useState(1);
  const [strokeCount, setStrokeCount] = useState(0);
  const [dragOver, setDragOver] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const originalRef = useRef<ImageData | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activePointerRef = useRef<number | null>(null);

  const redrawAll = useCallback(() => {
    const canvas = canvasRef.current;
    const source = originalRef.current;
    if (!canvas || !source) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(source, 0, 0);
    for (const stroke of strokesRef.current) {
      const first = stroke.points[0];
      if (!first) continue;
      paintDot(ctx, source, stroke, first);
      for (let index = 1; index < stroke.points.length; index += 1) {
        paintSegment(ctx, source, stroke, stroke.points[index - 1], stroke.points[index]);
      }
    }
  }, []);

  const loadBlob = useCallback(
    async (blob: Blob, name: string): Promise<boolean> => {
      const canvas = canvasRef.current;
      if (!canvas) return false;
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
        const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(naturalWidth, naturalHeight));
        const width = Math.max(1, Math.round(naturalWidth * scale));
        const height = Math.max(1, Math.round(naturalHeight * scale));
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('context');
        ctx.clearRect(0, 0, width, height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(image, 0, 0, width, height);
        const data = ctx.getImageData(0, 0, width, height);
        originalRef.current = data;
        strokesRef.current = [];
        activePointerRef.current = null;
        setStrokeCount(0);
        setImageInfo({ name, width, height });
        return true;
      } catch {
        showToast('That image could not be opened. Try a PNG, JPEG, or WebP.');
        return false;
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    [showToast],
  );

  const loadFile = useCallback(
    (file: File, fallbackName?: string) => {
      const looksLikeImage =
        file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(file.name);
      if (!looksLikeImage) {
        showToast('That file is not an image.');
        return;
      }
      void loadBlob(file, file.name || fallbackName || 'image.png');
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
            loadFile(file, 'pasted-image.png');
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadFile]);

  const openPicker = () => fileInputRef.current?.click();

  const loadDemo = async () => {
    const blob = await makeDemoInvoiceBlob();
    if (!blob) {
      showToast('Could not build the demo screenshot.');
      return;
    }
    const loaded = await loadBlob(blob, 'demo-invoice.png');
    if (loaded) showToast('Demo screenshot loaded. Try blurring the card number.');
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const source = originalRef.current;
    if (!canvas || !source) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    const point = pointerToImage(event, canvas);
    const rect = canvas.getBoundingClientRect();
    const scale = rect.width > 0 ? source.width / rect.width : 1;
    const radius = clamp((BRUSHES[brushIndex].display / 2) * scale, 5, 180);
    const stroke: Stroke = { mode, radius, points: [point] };

    strokesRef.current.push(stroke);
    paintDot(ctx, source, stroke, point);
    activePointerRef.current = event.pointerId;
    setStrokeCount(strokesRef.current.length);
    if (cursorRef.current) cursorRef.current.style.opacity = event.pointerType === 'touch' ? '0' : '0.35';
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const wrap = wrapRef.current;
    const cursor = cursorRef.current;
    if (wrap && cursor && event.pointerType !== 'touch') {
      const wrapRect = wrap.getBoundingClientRect();
      const size = BRUSHES[brushIndex].display;
      cursor.style.width = `${size}px`;
      cursor.style.height = `${size}px`;
      cursor.style.opacity = activePointerRef.current === null ? '1' : '0.35';
      cursor.style.transform = `translate(${event.clientX - wrapRect.left - size / 2}px, ${event.clientY - wrapRect.top - size / 2}px)`;
    }

    if (activePointerRef.current !== event.pointerId) return;
    const stroke = strokesRef.current[strokesRef.current.length - 1];
    const previous = stroke?.points[stroke.points.length - 1];
    const source = originalRef.current;
    if (!stroke || !previous || !source) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const next = pointerToImage(event, canvas);
    const distance = Math.hypot(next.x - previous.x, next.y - previous.y);
    if (distance < Math.max(2, stroke.radius * 0.16)) return;
    paintSegment(ctx, source, stroke, previous, next);
    stroke.points.push(next);
  };

  const endStroke = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activePointerRef.current !== event.pointerId) return;
    activePointerRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer may already be released.
    }
    setStrokeCount(strokesRef.current.length);
    if (cursorRef.current) cursorRef.current.style.opacity = event.pointerType === 'touch' ? '0' : '1';
  };

  const hideCursor = () => {
    if (activePointerRef.current === null && cursorRef.current) cursorRef.current.style.opacity = '0';
  };

  const undo = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current.pop();
    redrawAll();
    setStrokeCount(strokesRef.current.length);
  };

  const clearAll = () => {
    const previous = [...strokesRef.current];
    if (previous.length === 0) return;
    strokesRef.current = [];
    redrawAll();
    setStrokeCount(0);
    showToast({
      message: 'Cleared all marks.',
      action: {
        label: 'Undo',
        onClick: () => {
          strokesRef.current = previous;
          redrawAll();
          setStrokeCount(previous.length);
        },
      },
    });
  };

  const withPngBlob = (action: (blob: Blob) => void | Promise<void>) => {
    const canvas = canvasRef.current;
    if (!canvas || !imageInfo) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        showToast('Could not prepare the image. Try again.');
        return;
      }
      void action(blob);
    }, 'image/png');
  };

  const savePng = () => {
    withPngBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${baseName(imageInfo?.name ?? 'image') || 'image'}-private.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast({ message: 'Saved your private copy.', tone: 'success' });
    });
  };

  const copyImage = () => {
    withPngBlob(async (blob) => {
      const ok = await copyPngBlob(blob);
      showToast(
        ok
          ? { message: 'Private image copied to your clipboard.', tone: 'success' }
          : 'Copying images is blocked here. Use Save PNG instead.',
      );
    });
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

  return (
    <div className="tool-page">
      <ToolHeader tool={tool} />

      <section
        className={`paper-card blur-stage ${imageInfo ? 'has-image' : 'is-empty'} ${dragOver ? 'is-dragover' : ''}`}
        aria-label="Privacy Blur workspace"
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

        {!imageInfo && (
          <div className="blur-empty">
            <span className="blur-empty-art" aria-hidden="true">
              <ImageIcon size={34} strokeWidth={1.8} />
            </span>
            <h2>Drop a screenshot here</h2>
            <p>PNG, JPEG, WebP, or GIF. Brush over anything private, then save a clean copy.</p>
            <div className="blur-empty-actions">
              <button type="button" className="btn btn--dark" onClick={openPicker}>
                <Upload size={17} aria-hidden="true" />
                Choose image
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => void loadDemo()}>
                <Sparkles size={17} aria-hidden="true" />
                Try a demo screenshot
              </button>
            </div>
            <p className="fine-print">
              <ClipboardPaste size={14} aria-hidden="true" />
              or press Ctrl + V to paste from your clipboard
            </p>
          </div>
        )}

        {imageInfo && (
          <div className="blur-toolbar">
              <div className="blur-tools">
                <div className="segmented segmented--compact" role="group" aria-label="Redaction style">
                  <button
                    type="button"
                    className={mode === 'mosaic' ? 'is-active' : ''}
                    aria-pressed={mode === 'mosaic'}
                    onClick={() => setMode('mosaic')}
                  >
                    <EyeOff size={15} aria-hidden="true" />
                    Mosaic
                  </button>
                  <button
                    type="button"
                    className={mode === 'blackout' ? 'is-active' : ''}
                    aria-pressed={mode === 'blackout'}
                    onClick={() => setMode('blackout')}
                  >
                    <Square size={13} fill="currentColor" aria-hidden="true" />
                    Blackout
                  </button>
                </div>
                <div className="brush-group" role="group" aria-label="Brush size">
                  {BRUSHES.map((item, index) => (
                    <button
                      key={item.label}
                      type="button"
                      className={`brush-btn ${brushIndex === index ? 'is-active' : ''}`}
                      aria-pressed={brushIndex === index}
                      aria-label={`${item.label} brush`}
                      title={`${item.label} brush`}
                      onClick={() => setBrushIndex(index)}
                    >
                      <span
                        className="brush-dot"
                        style={{ width: item.dot, height: item.dot }}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
                <span className="brush-label">{BRUSHES[brushIndex].label} brush</span>
              </div>
              <div className="blur-actions">
                <button type="button" className="chip-btn" onClick={undo} disabled={strokeCount === 0}>
                  <Undo2 size={15} aria-hidden="true" />
                  Undo
                </button>
                <button type="button" className="chip-btn" onClick={clearAll} disabled={strokeCount === 0}>
                  <Trash2 size={15} aria-hidden="true" />
                  Clear
                </button>
                <button type="button" className="btn btn--ghost btn--small" onClick={copyImage}>
                  <Copy size={15} aria-hidden="true" />
                  Copy
                </button>
                <button type="button" className="btn btn--dark btn--small" onClick={savePng}>
                  <Download size={15} aria-hidden="true" />
                  Save PNG
                </button>
              </div>
          </div>
        )}

        <div className="blur-canvas-wrap" ref={wrapRef} hidden={!imageInfo}>
          <canvas
            ref={canvasRef}
            className="blur-canvas"
            aria-label="Image to redact. Draw over anything private with a mouse, finger, or stylus."
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endStroke}
            onPointerCancel={endStroke}
            onPointerLeave={hideCursor}
            onPointerEnter={handlePointerMove}
          />
          <div ref={cursorRef} className="brush-cursor" aria-hidden="true" />
          {dragOver && imageInfo && <div className="blur-drop-overlay">Drop to replace this image</div>}
        </div>

        {imageInfo && (
          <>
            <div className="blur-status">
              <span>
                <strong>{imageInfo.name}</strong> · {imageInfo.width} × {imageInfo.height} px
              </span>
              <span aria-live="polite">
                {strokeCount === 0
                  ? 'Nothing hidden yet. Brush over private details.'
                  : `${strokeCount} ${pluralize(strokeCount, 'mark', 'marks')} added. Pixels are replaced, not covered.`}
              </span>
            </div>
          </>
        )}
      </section>

      <p className="privacy-strip">
        <EyeOff size={16} aria-hidden="true" />
        Your image is read and edited in this window. Nothing is uploaded. Replacement pixels cannot be undone later,
        so keep the original file safe.
      </p>
    </div>
  );
}
