/**
 * Stylised lead II waveform used by the rhythm strip.
 *
 * Pure maths, no DOM: `sampleBeat(phase)` returns the trace height (in
 * units where the R peak is 1) at `phase` seconds after a beat starts.
 * Each wave is a Gaussian bump positioned like a normal sinus beat.
 */

interface Wave {
  at: number; // seconds after beat onset
  height: number;
  width: number; // standard deviation, seconds
}

const SINUS_BEAT: readonly Wave[] = [
  { at: 0.1, height: 0.11, width: 0.022 }, // P
  { at: 0.205, height: -0.09, width: 0.007 }, // Q
  { at: 0.222, height: 1, width: 0.009 }, // R
  { at: 0.24, height: -0.24, width: 0.009 }, // S
  { at: 0.46, height: 0.26, width: 0.04 }, // T
];

/** Seconds a beat takes to return to baseline. */
export const BEAT_DURATION = 0.62;

export function sampleBeat(phase: number): number {
  if (phase < 0 || phase > BEAT_DURATION) return 0;
  let value = 0;
  for (const wave of SINUS_BEAT) {
    const d = (phase - wave.at) / wave.width;
    value += wave.height * Math.exp(-0.5 * d * d);
  }
  return value;
}

/** Height of the trace at `time`, given the onset times of recent beats. */
export function sampleTrace(time: number, beatOnsets: readonly number[]): number {
  let value = 0;
  for (const onset of beatOnsets) value += sampleBeat(time - onset);
  return value;
}

export function bpmToInterval(bpm: number): number {
  return 60 / bpm;
}
