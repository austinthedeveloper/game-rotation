// One AudioContext at the SNES's own sample rate; one ring buffer per player.
const WORKLET = `
registerProcessor('ring', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(16384); this.read = 0; this.count = 0; this.playing = false;
    this.port.onmessage = ({ data }) => {
      if (data === 'clear') { this.count = 0; this.playing = false; return; }
      // cap latency: drop the oldest audio when more than ~120 ms is queued
      const extra = this.count + data.length - 7680;
      if (extra > 0) { const drop = Math.min(this.count, extra + (extra & 1)); this.read = (this.read + drop) % 16384; this.count -= drop; }
      for (let i = 0; i < data.length; i++) this.buf[(this.read + this.count + i) % 16384] = data[i] / 32768;
      this.count += data.length;
    };
  }
  process(_, [out]) {
    if (!this.playing && this.count > 2400) this.playing = true;
    if (!this.playing) return true;
    for (let i = 0; i < out[0].length; i++) {
      if (this.count < 2) { this.playing = false; break; }
      out[0][i] = this.buf[this.read]; out[1][i] = this.buf[this.read + 1];
      this.read = (this.read + 2) % 16384; this.count -= 2;
    }
    return true;
  }
});`;

let ready;
/** Must first be called from a click or key press, or the browser keeps audio suspended. */
export function startAudio() {
  ready ??= (async () => {
    const ctx = new AudioContext({ sampleRate: 32040, latencyHint: 'interactive' });
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    return ctx;
  })();
  ready.then((ctx) => ctx.resume());
  return ready;
}

export class Speaker {
  constructor() {
    this.volume = 1;
    startAudio().then((ctx) => {
      this.node = new AudioWorkletNode(ctx, 'ring', { numberOfInputs: 0, outputChannelCount: [2] });
      this.gain = ctx.createGain();
      this.gain.gain.value = this.volume;
      this.node.connect(this.gain).connect(ctx.destination);
    }).catch((e) => console.warn('No sound:', e));
  }
  setVolume(v) { this.volume = v; if (this.gain) this.gain.gain.value = v; }
  push(samples) { if (this.volume > 0) this.node?.port.postMessage(samples.slice()); }
  clear() { this.node?.port.postMessage('clear'); }
}
