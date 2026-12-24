let audioContext: AudioContext | null = null;

/** Call from a click or key press so later chimes are allowed to play. */
export function primeAudio(): AudioContext | null {
  try {
    const Ctor =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!audioContext) audioContext = new Ctor();
    if (audioContext.state === 'suspended') void audioContext.resume();
    return audioContext;
  } catch {
    return null;
  }
}

/** Three soft bell notes. No audio files needed. */
export function playChime(volume = 0.2): void {
  const audio = primeAudio();
  if (!audio) return;

  const start = audio.currentTime + 0.04;
  const master = audio.createGain();
  master.gain.value = volume;
  master.connect(audio.destination);

  const notes = [
    { frequency: 659.25, offset: 0 },
    { frequency: 783.99, offset: 0.2 },
    { frequency: 1046.5, offset: 0.4 },
  ];

  for (const { frequency, offset } of notes) {
    const at = start + offset;

    const body = audio.createOscillator();
    const bodyGain = audio.createGain();
    body.type = 'sine';
    body.frequency.value = frequency;
    bodyGain.gain.setValueAtTime(0.0001, at);
    bodyGain.gain.linearRampToValueAtTime(0.85, at + 0.025);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, at + 1.5);
    body.connect(bodyGain);
    bodyGain.connect(master);
    body.start(at);
    body.stop(at + 1.55);

    const shine = audio.createOscillator();
    const shineGain = audio.createGain();
    shine.type = 'triangle';
    shine.frequency.value = frequency * 2;
    shineGain.gain.setValueAtTime(0.0001, at);
    shineGain.gain.linearRampToValueAtTime(0.12, at + 0.015);
    shineGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
    shine.connect(shineGain);
    shineGain.connect(master);
    shine.start(at);
    shine.stop(at + 0.6);
  }
}

/** One soft click for small confirmations. */
export function playClick(volume = 0.08): void {
  const audio = primeAudio();
  if (!audio) return;
  const at = audio.currentTime + 0.01;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, at);
  osc.frequency.exponentialRampToValueAtTime(260, at + 0.06);
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(at);
  osc.stop(at + 0.09);
}
