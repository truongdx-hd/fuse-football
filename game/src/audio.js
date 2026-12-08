// Every sound is synthesised here: boot on ball, whistle, post, and the crowd.
let context = null;
let crowdGain = null;
let muted = false;

export function startAudio() {
  if (context) return;
  context = new AudioContext();
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) { last = last * 0.96 + (Math.random() * 2 - 1) * 0.2; data[i] = last; }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 650;
  filter.Q.value = 0.6;
  crowdGain = context.createGain();
  crowdGain.gain.value = 0.09;
  source.connect(filter).connect(crowdGain).connect(context.destination);
  source.start();
}

export function toggleMute() {
  muted = !muted;
  if (context) { if (muted) context.suspend(); else context.resume(); }
}

function tone(freq, length, type, volume, slide = 1, delay = 0) {
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(freq * slide, start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  osc.connect(gain).connect(context.destination);
  osc.start(start);
  osc.stop(start + length);
}

function roar(level, length) {
  const now = context.currentTime;
  crowdGain.gain.cancelScheduledValues(now);
  crowdGain.gain.setValueAtTime(crowdGain.gain.value, now);
  crowdGain.gain.linearRampToValueAtTime(level, now + 0.15);
  crowdGain.gain.linearRampToValueAtTime(0.09, now + length);
}

const sounds = {
  kick: () => tone(170, 0.09, 'triangle', 0.35, 0.4),
  shot: () => { tone(130, 0.16, 'square', 0.25, 0.35); roar(0.35, 1.2); },
  tackle: () => tone(90, 0.12, 'sawtooth', 0.2, 0.5),
  tick: () => tone(520, 0.08, 'sine', 0.2, 1.2),
  lit: () => { [520, 660, 880].forEach((f, i) => tone(f, 0.14, 'square', 0.12, 1.05, i * 0.07)); roar(0.3, 1.5); },
  fuse: () => { tone(90, 0.7, 'sawtooth', 0.3, 5); roar(0.5, 1.6); },
  save: () => roar(0.45, 1.4),
  post: () => { tone(980, 0.35, 'triangle', 0.3, 0.97); roar(0.5, 1.5); },
  goal: () => { roar(0.9, 3.5); [392, 494, 587, 784].forEach((f, i) => tone(f, 0.45, 'square', 0.1, 1, 0.2 + i * 0.13)); },
  whistle: () => tone(2100, 0.22, 'square', 0.07, 1.04),
  longwhistle: () => { tone(2100, 0.3, 'square', 0.08); tone(2100, 0.8, 'square', 0.08, 1, 0.45); },
};

export function playEvents(events) {
  if (!context || muted) return;
  for (const name of events) sounds[name]?.();
}
