// One AudioContext; one ring buffer per player, converted from whatever sample rate the console uses.
const WORKLET = `
registerProcessor('ring', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(16384); this.read = 0; this.count = 0; this.playing = false;
    this.step = 1; this.part = 0; // input samples per output sample, and how far between two we are
    this.port.onmessage = ({ data }) => {
      if (data === 'clear') { this.count = 0; this.part = 0; this.playing = false; return; }
      if (typeof data === 'number') { this.step = data / sampleRate; return; }
      // cap latency: drop the oldest audio when more than ~120 ms is queued
      const extra = this.count + data.length - Math.round(11520 * this.step / 2) * 2;
      if (extra > 0) { const drop = Math.min(this.count, extra + (extra & 1)); this.read = (this.read + drop) % 16384; this.count -= drop; }
      for (let i = 0; i < data.length; i++) this.buf[(this.read + this.count + i) % 16384] = data[i] / 32768;
      this.count += data.length;
    };
  }
  process(_, [out]) {
    if (!this.playing && this.count > 3600 * this.step) this.playing = true;
    if (!this.playing) return true;
    for (let i = 0; i < out[0].length; i++) {
      if (this.count < 8) { this.playing = false; break; }
      const t = this.part;
      for (let side = 0; side < 2; side++) { // a smooth curve through four neighbouring samples
        const [a, b, c, d] = [0, 2, 4, 6].map((n) => this.buf[(this.read + n + side) % 16384]);
        out[side][i] = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
      }
      this.part += this.step;
      const used = Math.floor(this.part);
      this.part -= used; this.read = (this.read + used * 2) % 16384; this.count -= used * 2;
    }
    return true;
  }
});`;

let ready: Promise<AudioContext> | undefined;
/** Must first be called from a click or key press, or the browser keeps audio suspended. */
export function startAudio() {
  ready ??= (async () => {
    const ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    return ctx;
  })();
  ready.then((ctx) => ctx.resume()).catch(() => {}); // whoever started it hears about it
  return ready;
}

/** A short, quiet tone for the match clock. */
export function beep(pitch: number, seconds = 0.09) {
  ready?.then((ctx) => {
    if (ctx.state !== 'running') return; // don't save them up
    const tone = new OscillatorNode(ctx, { type: 'triangle', frequency: pitch });
    const gain = new GainNode(ctx, { gain: 0.16 });
    const end = ctx.currentTime + seconds;
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, end);
    tone.connect(gain).connect(ctx.destination);
    tone.start();
    tone.stop(end);
  }).catch(() => {});
}

export class Speaker {
  #volume = 1;
  #rate = 48000;
  #node?: AudioWorkletNode;
  #gain?: GainNode;

  constructor() {
    startAudio().then((ctx) => {
      this.#node = new AudioWorkletNode(ctx, 'ring', { numberOfInputs: 0, outputChannelCount: [2] });
      this.#node.port.postMessage(this.#rate);
      this.#gain = ctx.createGain();
      this.#gain.gain.value = this.#volume;
      this.#node.connect(this.#gain).connect(ctx.destination);
    }).catch((e: unknown) => console.warn('No sound:', e));
  }
  setVolume(v: number) { this.#volume = v; if (this.#gain) this.#gain.gain.value = v; }
  setRate(rate: number) { this.#rate = rate; this.#node?.port.postMessage(rate); }
  push(samples: Int16Array) { if (this.#volume > 0) this.#node?.port.postMessage(samples.slice()); }
  clear() { this.#node?.port.postMessage('clear'); }
}
