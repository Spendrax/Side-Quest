// The "mission passed" jingle, made on the fly (no sound file): three rising notes and a chord.
// Phones only allow sound after a tap, so a refused play is simply skipped.
export function playMissionPassed() {
  try {
    const ctx = new AudioContext();
    const notes: [number, number, number][] = [
      [392, 0, 0.18], // G4
      [523.25, 0.16, 0.18], // C5
      [659.25, 0.32, 0.18], // E5
      [783.99, 0.5, 0.9], // G5, held
      [523.25, 0.5, 0.9],
      [659.25, 0.5, 0.9],
    ];
    notes.forEach(([freq, start, length]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      const t = ctx.currentTime + start;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + length + 0.05);
    });
    setTimeout(() => void ctx.close(), 2000);
  } catch {
    /* no sound available: the banner still shows */
  }
}
