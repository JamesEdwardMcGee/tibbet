import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { ArrowRight, Download, Image as ImageIcon, Plus, ShieldCheck, Sparkles, Upload, X } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { useToast } from '../components/Toast';
import { TOOL_BY_ID } from '../tools';
import { baseName, formatBytes, pluralize } from '../lib/format';

type Format = 'webp' | 'jpeg' | 'png';
type JobStatus = 'working' | 'done' | 'error';
type ConvertOptions = { format: Format; maxWidth: number; quality: number };

type Job = {
  id: string;
  file: File;
  name: string;
  originalSize: number;
  thumbUrl: string;
  status: JobStatus;
  outputUrl?: string;
  outputSize?: number;
  outputWidth?: number;
  outputHeight?: number;
  outputName?: string;
  sourceWidth?: number;
  sourceHeight?: number;
  error?: string;
};

const MAX_FILES = 12;
const FORMATS: { id: Format; label: string; hint: string }[] = [
  { id: 'webp', label: 'WebP', hint: 'Best saving' },
  { id: 'jpeg', label: 'JPEG', hint: 'Everywhere' },
  { id: 'png', label: 'PNG', hint: 'Lossless' },
];
const WIDTHS = [
  { value: 0, label: 'Original size' },
  { value: 2048, label: '2048 px wide' },
  { value: 1600, label: '1600 px wide' },
  { value: 1280, label: '1280 px wide' },
  { value: 960, label: '960 px wide' },
];

function makeId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    // Fall back to a timestamp id.
  }
  return `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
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

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not open this image.'));
    image.src = url;
  });
}

async function convertImage(
  file: File,
  options: ConvertOptions,
): Promise<{
  url: string;
  size: number;
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
  name: string;
}> {
  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = await loadImageElement(sourceUrl);
    const sourceWidth = image.naturalWidth || image.width;
    const sourceHeight = image.naturalHeight || image.height;
    if (!sourceWidth || !sourceHeight) throw new Error('This image has no pixels.');

    const widthLimit = options.maxWidth > 0 ? options.maxWidth : sourceWidth;
    const scale = Math.min(1, widthLimit / sourceWidth, 6000 / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not prepare a canvas.');

    if (options.format === 'jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, width, height);

    const mime = options.format === 'webp' ? 'image/webp' : options.format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mime, options.format === 'png' ? undefined : options.quality / 100),
    );
    if (!blob) throw new Error('Could not compress this image.');
    if (options.format === 'webp' && blob.type !== 'image/webp') {
      throw new Error('WebP is not supported in this browser. Pick JPEG instead.');
    }
    if (options.format === 'jpeg' && blob.type !== 'image/jpeg') {
      throw new Error('JPEG is not supported in this browser.');
    }

    const extension = options.format === 'jpeg' ? 'jpg' : options.format;
    return {
      url: URL.createObjectURL(blob),
      size: blob.size,
      width,
      height,
      sourceWidth,
      sourceHeight,
      name: `${baseName(file.name) || 'image'}-tibbet.${extension}`,
    };
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

async function makeSampleFile(kind: 'sunrise' | 'shapes'): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 2400;
  canvas.height = 1600;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser.');

  if (kind === 'sunrise') {
    const sky = ctx.createLinearGradient(0, 0, 0, 1000);
    sky.addColorStop(0, '#F8D9A6');
    sky.addColorStop(0.52, '#F3915B');
    sky.addColorStop(1, '#BC5C5A');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 2400, 1600);

    ctx.fillStyle = '#FBE7A8';
    ctx.beginPath();
    ctx.arc(1650, 690, 250, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 244, 224, 0.3)';
    roundedRectPath(ctx, 240, 310, 760, 46, 23);
    ctx.fill();
    roundedRectPath(ctx, 460, 400, 520, 36, 18);
    ctx.fill();
    roundedRectPath(ctx, 1320, 250, 580, 34, 17);
    ctx.fill();

    ctx.fillStyle = '#466F7C';
    ctx.beginPath();
    ctx.moveTo(0, 960);
    ctx.bezierCurveTo(480, 900, 900, 1030, 1380, 970);
    ctx.bezierCurveTo(1780, 920, 2080, 1000, 2400, 950);
    ctx.lineTo(2400, 1600);
    ctx.lineTo(0, 1600);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(251, 231, 168, 0.45)';
    roundedRectPath(ctx, 1500, 990, 300, 22, 11);
    ctx.fill();
    roundedRectPath(ctx, 1550, 1050, 200, 18, 9);
    ctx.fill();
    roundedRectPath(ctx, 1590, 1110, 120, 16, 8);
    ctx.fill();

    ctx.fillStyle = '#2C5665';
    ctx.beginPath();
    ctx.moveTo(0, 1210);
    ctx.bezierCurveTo(500, 1130, 940, 1280, 1400, 1210);
    ctx.bezierCurveTo(1780, 1150, 2080, 1250, 2400, 1180);
    ctx.lineTo(2400, 1600);
    ctx.lineTo(0, 1600);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1D3E4A';
    ctx.beginPath();
    ctx.moveTo(0, 1420);
    ctx.bezierCurveTo(520, 1360, 1000, 1490, 1520, 1430);
    ctx.bezierCurveTo(1900, 1390, 2160, 1460, 2400, 1420);
    ctx.lineTo(2400, 1600);
    ctx.lineTo(0, 1600);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1D1B16';
    ctx.beginPath();
    ctx.moveTo(560, 1200);
    ctx.quadraticCurveTo(760, 1250, 980, 1190);
    ctx.lineTo(910, 1250);
    ctx.lineTo(630, 1250);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1D1B16';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(760, 1190);
    ctx.lineTo(760, 900);
    ctx.stroke();
    ctx.fillStyle = '#FBF7EE';
    ctx.beginPath();
    ctx.moveTo(774, 920);
    ctx.lineTo(774, 1160);
    ctx.lineTo(940, 1160);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#EF5B2A';
    ctx.beginPath();
    ctx.moveTo(746, 980);
    ctx.lineTo(746, 1160);
    ctx.lineTo(600, 1160);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#EFE6D4';
    ctx.fillRect(0, 0, 2400, 1600);

    ctx.fillStyle = '#2E5A47';
    ctx.beginPath();
    ctx.arc(720, 1600, 780, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F2C84B';
    ctx.beginPath();
    ctx.arc(1850, 480, 360, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#EF5B2A';
    ctx.beginPath();
    ctx.arc(1140, 760, 210, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#9CC1DE';
    ctx.beginPath();
    ctx.arc(1640, 1180, 420, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FBF7EE';
    ctx.beginPath();
    ctx.arc(1640, 1180, 230, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1D1B16';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(280, 360);
    ctx.lineTo(760, 360);
    ctx.moveTo(280, 440);
    ctx.lineTo(620, 440);
    ctx.stroke();

    ctx.fillStyle = '#CFE3D6';
    ctx.beginPath();
    ctx.moveTo(1420, 320);
    ctx.quadraticCurveTo(1700, 60, 2020, 260);
    ctx.quadraticCurveTo(1700, 300, 1420, 320);
    ctx.fill();
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not create a sample image.');
  return new File([blob], kind === 'sunrise' ? 'harbour-sunrise.png' : 'studio-shapes.png', {
    type: 'image/png',
  });
}

function triggerDownload(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function DropChute() {
  const tool = TOOL_BY_ID.get('drop-chute')!;
  const showToast = useToast();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [format, setFormat] = useState<Format>('webp');
  const [maxWidth, setMaxWidth] = useState<number>(1600);
  const [quality, setQuality] = useState<number>(80);
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const jobsRef = useRef<Job[]>([]);
  const urlsRef = useRef<string[]>([]);
  const runIdRef = useRef(0);
  const firstSettingsRun = useRef(true);

  useEffect(() => {
    jobsRef.current = jobs;
  }, [jobs]);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      for (const url of urlsRef.current) URL.revokeObjectURL(url);
      urlsRef.current = [];
    };
  }, []);

  const processAll = useCallback(async (targets: Job[], options: ConvertOptions) => {
    if (targets.length === 0) return;
    const run = ++runIdRef.current;
    const targetIds = new Set(targets.map((job) => job.id));
    setJobs((previous) =>
      previous.map((job) => (targetIds.has(job.id) ? { ...job, status: 'working', error: undefined } : job)),
    );

    for (const job of targets) {
      try {
        const result = await convertImage(job.file, options);
        if (runIdRef.current !== run) {
          URL.revokeObjectURL(result.url);
          return;
        }
        urlsRef.current.push(result.url);
        setJobs((previous) =>
          previous.map((item) =>
            item.id === job.id
              ? {
                  ...item,
                  status: 'done',
                  outputUrl: result.url,
                  outputSize: result.size,
                  outputWidth: result.width,
                  outputHeight: result.height,
                  outputName: result.name,
                  sourceWidth: result.sourceWidth,
                  sourceHeight: result.sourceHeight,
                  error: undefined,
                }
              : item,
          ),
        );
      } catch (error) {
        if (runIdRef.current !== run) return;
        setJobs((previous) =>
          previous.map((item) =>
            item.id === job.id
              ? {
                  ...item,
                  status: 'error',
                  error: error instanceof Error ? error.message : 'Could not convert this image.',
                }
              : item,
          ),
        );
      }
    }
  }, []);

  useEffect(() => {
    if (firstSettingsRun.current) {
      firstSettingsRun.current = false;
      return;
    }
    const current = jobsRef.current;
    if (current.length === 0) return;
    void processAll(current, { format, maxWidth, quality });
  }, [format, maxWidth, quality, processAll]);

  const addFiles = useCallback(
    (incoming: File[]) => {
      if (incoming.length === 0) return;
      const imageFiles = incoming.filter(
        (file) => file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(file.name),
      );
      if (imageFiles.length === 0) {
        showToast('Drop image files to slim them.');
        return;
      }
      if (imageFiles.length < incoming.length) {
        showToast(`Skipped ${incoming.length - imageFiles.length} ${pluralize(incoming.length - imageFiles.length, 'file', 'files')} that ${incoming.length - imageFiles.length === 1 ? 'is' : 'are'} not images.`);
      }
      const capacity = MAX_FILES - jobsRef.current.length;
      if (capacity <= 0) {
        showToast(`That is a full chute (${MAX_FILES} images). Remove one first.`);
        return;
      }
      const accepted = imageFiles.slice(0, capacity);
      if (imageFiles.length > capacity) {
        showToast(`Added ${capacity} images. The chute holds ${MAX_FILES} at a time.`);
      }
      const newJobs: Job[] = accepted.map((file) => {
        const thumbUrl = URL.createObjectURL(file);
        urlsRef.current.push(thumbUrl);
        return {
          id: makeId(),
          file,
          name: file.name || 'image',
          originalSize: file.size,
          thumbUrl,
          status: 'working',
        };
      });
      const next = [...jobsRef.current, ...newJobs];
      jobsRef.current = next;
      setJobs(next);
      void processAll(newJobs, { format, maxWidth, quality });
    },
    [format, maxWidth, quality, processAll, showToast],
  );

  const loadSamples = async () => {
    try {
      const files = await Promise.all([makeSampleFile('sunrise'), makeSampleFile('shapes')]);
      addFiles(files);
    } catch {
      showToast('Could not make the sample photos in this browser.');
    }
  };

  const removeJob = (id: string) => {
    setJobs((previous) => {
      const next = previous.filter((job) => job.id !== id);
      jobsRef.current = next;
      if (next.length === 0) runIdRef.current += 1;
      return next;
    });
  };

  const downloadJob = (job: Job, notify = true) => {
    if (!job.outputUrl || !job.outputName) return;
    triggerDownload(job.outputUrl, job.outputName);
    if (notify) showToast({ message: `Saved ${job.outputName}.`, tone: 'success' });
  };

  const doneJobs = jobs.filter((job) => job.status === 'done' && job.outputUrl);
  const isWorking = jobs.some((job) => job.status === 'working');

  const downloadAll = () => {
    if (doneJobs.length === 0) return;
    doneJobs.forEach((job, index) => {
      window.setTimeout(() => downloadJob(job, false), index * 240);
    });
    showToast({
      message: `Saving ${doneJobs.length} ${pluralize(doneJobs.length, 'image', 'images')}. Allow multiple downloads if your browser asks.`,
      tone: 'success',
    });
  };

  const totalIn = doneJobs.reduce((sum, job) => sum + job.originalSize, 0);
  const totalOut = doneJobs.reduce((sum, job) => sum + (job.outputSize ?? 0), 0);
  const totalSaving = totalIn > 0 ? Math.round((1 - totalOut / totalIn) * 100) : 0;

  const headerSummary = isWorking
    ? `Slimming ${pluralize(jobs.length, 'image', 'images')}…`
    : doneJobs.length > 0
      ? `${formatBytes(totalIn)} → ${formatBytes(totalOut)}${totalSaving >= 0 ? ` · ${totalSaving}% smaller` : ` · ${Math.abs(totalSaving)}% bigger`}`
      : 'Ready to save.';

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files ? Array.from(event.target.files) : [];
    addFiles(files);
    event.target.value = '';
  };

  const onDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragOver(false);
    addFiles(Array.from(event.dataTransfer.files ?? []));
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

      <div className="chute-layout">
        <section className="paper-card chute-controls" aria-label="Image settings">
          <h2>How slim?</h2>

          <div className="field">
            <span className="field-label">Format</span>
            <div className="segmented segmented--stack" role="group" aria-label="Output format">
              {FORMATS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={format === item.id ? 'is-active' : ''}
                  aria-pressed={format === item.id}
                  onClick={() => setFormat(item.id)}
                >
                  <strong>{item.label}</strong>
                  <small>{item.hint}</small>
                </button>
              ))}
            </div>
          </div>

          <label className="field">
            <span className="field-label">Largest width</span>
            <select className="select" value={maxWidth} onChange={(event) => setMaxWidth(Number(event.target.value))}>
              {WIDTHS.map((width) => (
                <option key={width.value} value={width.value}>
                  {width.label}
                </option>
              ))}
            </select>
            <span className="field-hint">Smaller widths make much lighter files. Aspect ratio stays the same.</span>
          </label>

          {format === 'png' ? (
            <p className="png-note">
              PNG keeps every pixel. Lower the width, or pick WebP, to save more space.
            </p>
          ) : (
            <label className="field">
              <span className="field-label">
                Quality <strong>{quality}%</strong>
              </span>
              <input
                className="range"
                type="range"
                min={40}
                max={95}
                step={1}
                value={quality}
                onChange={(event) => setQuality(Number(event.target.value))}
              />
              <span className="range-hint">
                <span>Lighter file</span>
                <span>Best look</span>
              </span>
            </label>
          )}

          <p className="controls-note">
            <ShieldCheck size={15} aria-hidden="true" />
            Images are resized on this device. Nothing is uploaded.
          </p>
        </section>

        <section
          className={`paper-card chute-drop ${dragOver ? 'is-dragover' : ''} ${jobs.length === 0 ? 'is-empty' : ''}`}
          aria-label="Images to slim"
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
        >
          <input
            ref={fileInputRef}
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp"
            multiple
            tabIndex={-1}
            aria-hidden="true"
            onChange={handleFileInput}
          />

          {jobs.length === 0 ? (
            <div className="chute-empty">
              <span className="chute-empty-art" aria-hidden="true">
                <ImageIcon size={36} strokeWidth={1.8} />
              </span>
              <h2>Drop images here</h2>
              <p>PNG, JPEG, WebP, or GIF. Up to {MAX_FILES} at a time. Big photos go on a diet.</p>
              <div className="chute-empty-actions">
                <button type="button" className="btn btn--dark" onClick={() => fileInputRef.current?.click()}>
                  <Upload size={17} aria-hidden="true" />
                  Choose images
                </button>
                <button type="button" className="btn btn--ghost" onClick={() => void loadSamples()}>
                  <Sparkles size={17} aria-hidden="true" />
                  Try sample photos
                </button>
              </div>
              <p className="fine-print">Images never leave this device.</p>
            </div>
          ) : (
            <>
              <div className="chute-head">
                <div>
                  <h2>
                    {jobs.length} {pluralize(jobs.length, 'image', 'images')}
                  </h2>
                  <p aria-live="polite">{headerSummary}</p>
                </div>
                <div className="chute-head-actions">
                  <button type="button" className="chip-btn" onClick={() => void loadSamples()}>
                    <Sparkles size={15} aria-hidden="true" />
                    Samples
                  </button>
                  <button type="button" className="chip-btn" onClick={() => fileInputRef.current?.click()}>
                    <Plus size={15} aria-hidden="true" />
                    Add
                  </button>
                  {doneJobs.length > 0 && (
                    <button type="button" className="btn btn--dark btn--small" onClick={downloadAll}>
                      <Download size={15} aria-hidden="true" />
                      {doneJobs.length === 1 ? 'Save image' : `Save all (${doneJobs.length})`}
                    </button>
                  )}
                </div>
              </div>

              <ul className="chute-list">
                {jobs.map((job) => {
                  const outputSize = job.outputSize ?? 0;
                  const saving = job.originalSize > 0 && job.status === 'done' ? Math.round((1 - outputSize / job.originalSize) * 100) : 0;
                  return (
                    <li key={job.id} className="chute-item">
                      <div className="chute-thumb">
                        <img src={job.outputUrl ?? job.thumbUrl} alt="" />
                      </div>
                      <div className="chute-info">
                        <p className="chute-name" title={job.name}>
                          {job.name}
                        </p>
                        {job.status === 'working' && (
                          <p className="chute-meta">
                            <span className="spinner" aria-hidden="true" />
                            Slimming…
                          </p>
                        )}
                        {job.status === 'error' && <p className="chute-error">{job.error}</p>}
                        {job.status === 'done' && (
                          <>
                            <p className="chute-meta">
                              {job.sourceWidth}×{job.sourceHeight} → {job.outputWidth}×{job.outputHeight} px ·{' '}
                              {format.toUpperCase()}
                            </p>
                            <p className="chute-sizes">
                              <span>{formatBytes(job.originalSize)}</span>
                              <ArrowRight size={14} aria-hidden="true" />
                              <strong>{formatBytes(outputSize)}</strong>
                              <span className={`save-badge ${saving >= 0 ? 'is-good' : 'is-bad'}`}>
                                {saving >= 0 ? `${saving}% smaller` : `${Math.abs(saving)}% bigger`}
                              </span>
                            </p>
                          </>
                        )}
                      </div>
                      <div className="chute-item-actions">
                        {job.status === 'done' && (
                          <button type="button" className="btn btn--dark btn--small" onClick={() => downloadJob(job)}>
                            <Download size={15} aria-hidden="true" />
                            Save
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn--icon-ghost"
                          onClick={() => removeJob(job.id)}
                          aria-label={`Remove ${job.name}`}
                          title="Remove image"
                        >
                          <X size={17} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {dragOver && <div className="chute-drop-overlay">Drop to add images</div>}
        </section>
      </div>

      <p className="privacy-strip">
        <ShieldCheck size={16} aria-hidden="true" />
        The conversion runs in this window. Your images are never uploaded or stored anywhere else.
      </p>
    </div>
  );
}
