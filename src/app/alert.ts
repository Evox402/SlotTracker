/** Foreground-only "time's up" signal (ADR 0002): vibrate and a short beep. Never throws. */
export function timeUp(): void {
  try {
    navigator.vibrate?.([400, 150, 400]);
  } catch {
    // vibration unsupported or blocked
  }
  try {
    const Ctx = window.AudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.2;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
    osc.onended = () => void ctx.close();
  } catch {
    // audio unavailable or blocked until a user gesture
  }
}
