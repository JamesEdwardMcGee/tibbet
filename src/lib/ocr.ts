import { OCR_ASSETS, type OcrProgress } from './grabtext';

type TesseractWorker = import('tesseract.js').Worker;

const LOAD_TIMEOUT_MS = 45_000;

type OcrWorkerHandle = {
  worker: TesseractWorker | null;
  listener: ((info: OcrProgress) => void) | null;
  disposed: boolean;
};

let workerPromise: Promise<OcrWorkerHandle> | null = null;
let readToken = 0;
let reading = false;

/**
 * If a service worker is registered, let it take control before the reader files are fetched.
 * Then the worker's cache keeps those files for offline use, even on the very first visit.
 */
async function waitForServiceWorker(): Promise<void> {
  const container = navigator.serviceWorker;
  if (!container || !import.meta.env.PROD) return;
  try {
    if (container.controller) return;
    const ready = await Promise.race([
      container.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2500)),
    ]);
    if (!ready || container.controller) return;
    await new Promise<void>((resolve) => {
      const finish = () => {
        container.removeEventListener('controllerchange', onChange);
        resolve();
      };
      const onChange = () => {
        if (container.controller) finish();
      };
      container.addEventListener('controllerchange', onChange);
      window.setTimeout(finish, 1000);
    });
  } catch {
    // No service worker is available; fetch the reader files directly.
  }
}

/**
 * Fetch the reader files through the page first. The service worker then keeps a copy
 * for offline use, and the browser cache is warm when the worker asks for them.
 */
async function primeReaderFiles(): Promise<void> {
  await waitForServiceWorker();
  const urls = [OCR_ASSETS.worker, OCR_ASSETS.core, OCR_ASSETS.language];
  await Promise.all(
    urls.map((url) =>
      fetch(url, { cache: 'force-cache' })
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(`HTTP ${response.status}`))))
        .catch(() => undefined),
    ),
  );
}

function disposeHandle(handle: OcrWorkerHandle): void {
  handle.disposed = true;
  handle.listener = null;
  if (handle.worker) void handle.worker.terminate().catch(() => undefined);
}

async function createOcrWorker(): Promise<OcrWorkerHandle> {
  const tesseract = await import('tesseract.js');
  await primeReaderFiles();

  const handle: OcrWorkerHandle = { worker: null, listener: null, disposed: false };
  let timedOut = false;
  let timer = 0;
  const pending = tesseract.createWorker('eng', tesseract.OEM.LSTM_ONLY, {
    workerPath: OCR_ASSETS.worker,
    corePath: OCR_ASSETS.core,
    langPath: OCR_ASSETS.langPath,
    gzip: true,
    cacheMethod: 'write',
    logger: (message) => {
      if (!handle.disposed) handle.listener?.({ status: message.status, progress: message.progress });
    },
  });
  // If loading gives up on our side, close the worker when it finally arrives.
  pending
    .then((worker) => {
      handle.worker = worker;
      if (timedOut || handle.disposed) void worker.terminate().catch(() => undefined);
    })
    .catch(() => undefined);

  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      timedOut = true;
      reject(new Error('OCR_LOAD_TIMEOUT'));
    }, LOAD_TIMEOUT_MS);
  });

  try {
    const worker = await Promise.race([pending, timeout]);
    handle.worker = worker;
    if (handle.disposed) {
      disposeHandle(handle);
      throw new Error('OCR_CANCELLED');
    }
    return handle;
  } catch (error) {
    handle.disposed = true;
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}

function getWorker(): Promise<OcrWorkerHandle> {
  if (!workerPromise) {
    workerPromise = createOcrWorker().catch((error) => {
      workerPromise = null;
      throw error;
    });
  }
  return workerPromise;
}

export type OcrReadResult = { text: string; confidence: number };

/**
 * Read the words in an image with one shared on-device worker.
 *
 * A new read replaces any old one: the previous worker is closed so the new image
 * never waits behind it, and progress events only reach the read that is current.
 */
export async function readImageText(
  image: HTMLCanvasElement,
  onProgress?: (info: OcrProgress) => void,
): Promise<OcrReadResult> {
  const token = ++readToken;
  if (reading) {
    reading = false;
    const previous = workerPromise;
    workerPromise = null;
    if (previous) void previous.then(disposeHandle).catch(() => undefined);
  }
  reading = true;

  const handler = onProgress ?? null;
  try {
    const handle = await getWorker();
    if (token !== readToken) throw new Error('OCR_CANCELLED');
    handle.listener = handler;
    try {
      const result = await handle.worker!.recognize(image);
      const rawText = typeof result.data.text === 'string' ? result.data.text : '';
      const rawConfidence = Number(result.data.confidence);
      return { text: rawText, confidence: Number.isFinite(rawConfidence) ? rawConfidence : 0 };
    } finally {
      handle.listener = null;
    }
  } finally {
    if (token === readToken) reading = false;
  }
}

export async function terminateOcrWorker(): Promise<void> {
  readToken += 1;
  reading = false;
  const pending = workerPromise;
  workerPromise = null;
  if (!pending) return;
  try {
    const handle = await pending;
    disposeHandle(handle);
  } catch {
    // The worker never started or is already closed.
  }
}
