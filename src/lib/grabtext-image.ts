import { ocrScale } from './grabtext';

export type PreparedImage = { canvas: HTMLCanvasElement; naturalWidth: number; naturalHeight: number };

/** Readable demo note, drawn in the browser so the sample needs no network file. */
export async function makeDemoNoteBlob(): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Straight edges and a plain sans-serif title only: the text reader is less likely to mistake
  // decoration for letters, and the sample text comes out clean.
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(0, 0, 1200, 760);
  ctx.fillStyle = '#E3EBF1';
  ctx.fillRect(0, 0, 1200, 24);
  ctx.fillRect(0, 736, 1200, 24);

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

/** Decode an image and draw it on a white canvas at a size that suits the reader. */
export async function prepareImage(blob: Blob): Promise<PreparedImage> {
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
