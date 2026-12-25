import { OCR_ASSETS, type OcrProgress } from './grabtext';

type TesseractWorker = import('tesseract.js').Worker;

const LOAD_TIMEOUT_MS = 45_000;

let workerPromise: Promise<TesseractWorker> | null = null;
let listener: ((info: OcrProgress) => void) | null = null;

/**
 * Fetch the reader files through the page first. The service worker then keeps a copy
 * for offline use, and the browser cache is warm when the worker asks for them.
 */
async function primeReaderFiles(): Promise<void> {
  const urls = [OCR_ASSETS.worker, OCR_ASSETS.core, OCR_ASSETS.language];
  await Promise.all(
    urls.map((url) =>
      fetch(url, { cache: 'force-cache' })
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(`HTTP ${response.status}`))))
        .catch(() => undefined),
    ),
  );
}

async function createOcrWorker(): Promise<TesseractWorker> {
  const tesseract = await import('tesseract.js');
  await primeReaderFiles();

  let timedOut = false;
  let timer = 0;
  const pending = tesseract.createWorker('eng', tesseract.OEM.LSTM_ONLY, {
    workerPath: OCR_ASSETS.worker,
    corePath: OCR_ASSETS.core,
    langPath: OCR_ASSETS.langPath,
    gzip: true,
    cacheMethod: 'write',
    logger: (message) => {
      listener?.({ status: message.status, progress: message.progress });
    },
  });
  // If loading gives up on our side, close the worker when it finally arrives.
  pending
    .then((worker) => {
      if (timedOut) void worker.terminate().catch(() => undefined);
    })
    .catch(() => undefined);

  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      timedOut = true;
      reject(new Error('OCR_LOAD_TIMEOUT'));
    }, LOAD_TIMEOUT_MS);
  });

  try {
    return await Promise.race([pending, timeout]);
  } finally {
    window.clearTimeout(timer);
  }
}

function getWorker(): Promise<TesseractWorker> {
  if (!workerPromise) {
    workerPromise = createOcrWorker().catch((error) => {
      workerPromise = null;
      throw error;
    });
  }
  return workerPromise;
}

export type OcrReadResult = { text: string; confidence: number };

/** Read the words in an image, using one shared on-device worker. */
export async function readImageText(
  image: HTMLCanvasElement,
  onProgress?: (info: OcrProgress) => void,
): Promise<OcrReadResult> {
  const handler = onProgress ?? null;
  listener = handler;
  try {
    const worker = await getWorker();
    const result = await worker.recognize(image);
    const rawText = typeof result.data.text === 'string' ? result.data.text : '';
    const rawConfidence = Number(result.data.confidence);
    return { text: rawText, confidence: Number.isFinite(rawConfidence) ? rawConfidence : 0 };
  } finally {
    if (listener === handler) listener = null;
  }
}

export async function terminateOcrWorker(): Promise<void> {
  const pending = workerPromise;
  workerPromise = null;
  listener = null;
  if (!pending) return;
  try {
    const worker = await pending;
    await worker.terminate();
  } catch {
    // The worker never started or is already closed.
  }
}
