/** Foreground-only "time's up" signal (ADR 0002): vibrate and a short beep. */
let ctx: AudioContext | undefined;

function audio(): AudioContext | undefined {
  if (typeof AudioContext === 'undefined') return undefined;
  ctx ??= new AudioContext();
  return ctx;
}

/** Call from a user gesture (the start tap): browsers keep an AudioContext suspended until one. */
export function primeAlert(): void {
  // Best effort: a refused resume only means a silent alert; the vibration and the overtime display remain.
  void audio()?.resume().catch(() => undefined);
}

export function timeUp(): void {
  if ('vibrate' in navigator) navigator.vibrate([400, 150, 400]);
  const c = audio();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.frequency.value = 880;
  gain.gain.value = 0.2;
  osc.connect(gain).connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + 0.5);
}
