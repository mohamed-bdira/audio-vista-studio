/**
 * Demo mode: made-up music in the same shape Wallpaper Engine sends
 * (128 floats about 30 times a second, 64 bins left then 64 right, low to
 * high, roughly 0..1), so the look can be tuned in a normal browser.
 *
 * A 36-second loop at 120 bpm: 4 s of intro (hats and a pad), 24 s with
 * kick, bassline, snare and hats, then 8 s of silence so the idle
 * breathing shows.
 */

const BINS = 64;
const BEAT = 0.5; // seconds, 120 bpm
const LOOP = 36;
const INTRO_END = 4;
const MUSIC_END = 28;
// Bass notes, as the bin their peak sits on, two beats each.
const BASSLINE = [3, 3, 5, 2, 3, 3, 6, 4];

// A short decay that starts at each hit and fades to nothing.
const hit = (sinceHit: number, decay: number) => (sinceHit >= 0 ? Math.exp(-sinceHit / decay) : 0);

export const startDemoAudio = (listener: (audio: number[]) => void) => {
  const start = performance.now();
  const audio = new Array<number>(BINS * 2).fill(0);

  const id = window.setInterval(() => {
    const t = ((performance.now() - start) / 1000) % LOOP;
    const silent = t >= MUSIC_END;
    const full = t >= INTRO_END && !silent;

    const beatPos = t % BEAT;
    const beatIndex = Math.floor(t / BEAT);
    const kick = full ? hit(beatPos, 0.11) : 0;
    const snare = full && beatIndex % 2 === 1 ? hit(beatPos, 0.14) : 0;
    const hat = silent ? 0 : hit(t % (BEAT / 2), 0.05) * (beatIndex % 2 === 0 ? 0.8 : 1);
    const bassBin = BASSLINE[Math.floor(beatIndex / 2) % BASSLINE.length];
    const bass = full ? 0.55 + 0.25 * hit(beatPos, 0.3) : 0;
    const pad = silent ? 0 : 0.12 + 0.05 * Math.sin(t * 0.7);

    for (let k = 0; k < BINS; k++) {
      let v = 0;
      v += kick * 1.0 * Math.exp(-k / 2.5);
      v += bass * Math.exp(-((k - bassBin) ** 2) / 4);
      v += snare * 0.45 * Math.exp(-((k - 18) ** 2) / 120);
      v += hat * 0.3 * Math.exp(-((k - 48) ** 2) / 150);
      v += pad * (1 - k / BINS) * (0.7 + 0.3 * Math.sin(t * 1.3 + k * 0.4));
      // A little roughness, as real spectra never sit still.
      if (v > 0) v *= 0.88 + Math.random() * 0.24;
      audio[k] = v;
      audio[k + BINS] = v * (0.92 + Math.random() * 0.16);
    }
    listener(audio);
  }, 33);

  return () => window.clearInterval(id);
};
