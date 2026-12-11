let audio: AudioContext | undefined;

function beep(): void {
  audio ??= new AudioContext();
  void audio.resume();
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = 880;
  gain.gain.value = 0.2;
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.4);
}

/** Foreground-only "time's up" signal: vibration and a short tone (ADR 0002). */
export function timeUp(): void {
  navigator.vibrate?.([300, 150, 300]);
  beep();
}
