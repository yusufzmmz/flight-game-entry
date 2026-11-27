// WebAudio sound, all synthesised: a puttering engine whose pitch follows the throttle, wind
// that rises with speed, and little one-shot voices for rings, drops, thunder and touchdowns.
// Browsers only let sound start after a gesture, so everything here stays silent until unlock().

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let master = null;

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
      return;
    }
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, gain and pitch set per frame in update().
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    engineOsc2.start();
    engineOsc.frequency.value = 55;
    engineOsc2.frequency.value = 28;

    // Wind: a looping noise buffer through a bandpass.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 700;
    band.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(band);
    band.connect(windGain);
    windGain.connect(master);
    noise.start();
  }

  /** Per-frame: engine note and wind level from the plane's own numbers. */
  function update(throttle, speed, flying, muted) {
    if (!ctx || !engineGain) return;
    const t = ctx.currentTime;
    const engineLevel = muted ? 0 : flying ? 0.05 + throttle * 0.1 : throttle * 0.05;
    engineGain.gain.setTargetAtTime(engineLevel, t, 0.1);
    const rpm = 50 + throttle * 65 + speed * 0.12;
    engineOsc.frequency.setTargetAtTime(rpm, t, 0.1);
    windGain.gain.setTargetAtTime(muted ? 0 : Math.min(0.16, speed * speed * 0.000018), t, 0.15);
  }

  function blip(freqA, freqB, seconds, type = 'sine', level = 0.16) {
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), t + seconds);
    gain.gain.setValueAtTime(level, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  return {
    unlock,
    update,
    ring: () => { blip(880, 880, 0.09); setTimeout(() => blip(1318, 1318, 0.14), 70); },
    fuel: () => blip(520, 780, 0.16, 'triangle', 0.18),
    drop: () => blip(700, 240, 0.25, 'triangle', 0.14),
    thunder: () => blip(120, 40, 0.5, 'sawtooth', 0.1),
    thud: () => blip(90, 35, 0.3, 'sine', 0.3),
    fanfare: () => { blip(523, 523, 0.12); setTimeout(() => blip(659, 659, 0.12), 110); setTimeout(() => blip(784, 784, 0.22), 220); },
    get running() { return ctx !== null; },
  };
}
