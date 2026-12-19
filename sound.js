// Small original sound bank. A filtered noise layer gives the wet or airy
// parts of a sound while damped partials give the droplet a rounded body.
// Synthesis takes place once, on the user's first use of a cue.
export const SAMPLE_RATE = 24000;
const TAU = Math.PI * 2;

export function synthesizeSound(name) {
  const data = new Float32Array(SAMPLE_RATE);
  let length = 0;
  let random = 74219;
  function noise() {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    return random / 2147483648 - 1;
  }
  function layer(at, d, attack, decay, volume, sample) {
    const start = Math.round(at * SAMPLE_RATE);
    const n = Math.round(d * SAMPLE_RATE);
    length = Math.max(length, start + n);
    for (let i = 0; i < n; i++) {
      const p = i / (n - 1), rise = attack / d;
      const envelope = p < rise
        ? Math.sin(Math.PI * .5 * p / rise) ** 2
        : ((1 - p) / (1 - rise)) ** decay;
      data[start + i] += sample(p, i / SAMPLE_RATE) * envelope * volume;
    }
  }
  function sweep(at, d, from, to, v, attack = .004, decay = 3, harmonic = .12) {
    const ratio = (to / from) ** (1 / (d * SAMPLE_RATE));
    let phase = 0, hz = from;
    layer(at, d, attack, decay, v, () => {
      phase += TAU * hz / SAMPLE_RATE;
      hz *= ratio;
      return Math.sin(phase) + harmonic * Math.sin(phase * 2.01);
    });
  }
  function splash(at, d, from, to, v, attack = .006, decay = 3, q = .95) {
    // State-variable band-pass filter with a logarithmic frequency sweep.
    let low = 0, mid = 0, cutoff = Math.PI * from / SAMPLE_RATE;
    const ratio = (to / from) ** (1 / (d * SAMPLE_RATE)), k = 1 / q;
    layer(at, d, attack, decay, v, () => {
      const g = Math.tan(cutoff);
      cutoff *= ratio;
      const band = (mid + g * (noise() - low)) / (1 + g * (g + k));
      low += 2 * g * band; mid = 2 * band - mid;
      return k * band;
    });
  }
  function drop(at, freq, v, time = .095) {
    sweep(at, time, freq * .65, freq, v, .004, 3.4, .19);
    sweep(at + .009, time * .6, freq * 1.42, freq * .9, v * .32);
  }
  function tick(at, hz, v) {
    sweep(at, .13, hz, hz * .997, v, .004, 3.8);
    sweep(at, .05, hz * 2.71, hz * 2.67, v * .23);
    splash(at, .025, 3400, 770, v * .25, .003);
  }
  function squawk(at, d, lo, hi, v) {
    // Nasal, feathered chirp with rough harmonics and variable pitch.
    let phase = 0;
    layer(at, d, .022, 2.2, v, (p, t) => {
      const pitch = lo + (hi - lo) * Math.sin(Math.PI * p) ** .64;
      phase += TAU * (pitch * (1 + .029 * Math.sin(TAU * 42 * t))) / SAMPLE_RATE;
      const a = .16 * Math.sin(phase) + .42 * Math.sin(phase * 2.01)
        + .27 * Math.sin(phase * 3.02) + .15 * Math.sin(phase * 4.03);
      return a * (1 + .17 * Math.sin(TAU * 34 * t));
    });
    splash(at + .016, d - .016, 3100, 1150, v * .21, .014, 2.1);
  }
  switch (name) {
    case 'spit':
    case 'spitLow':
    case 'spitHigh': {
      const low = name === 'spitLow', high = name === 'spitHigh';
      splash(0, .083, low ? 1300 : 2100, 400, .57, .012, 2);
      sweep(.012, .065, low ? 270 : 470, 145, .3, .0028, 2.8);
      drop(.032, low ? 330 : high ? 1030 : 665, .25, .102);
      splash(.029, .104, high ? 6700 : 4600, 1600, .25);
      break;
    }
    case 'burst':
      // A forceful compressed burst. Wet pop, tightly packed low partials,
      // then the fast bright whistle of a single concentrated shot.
      splash(0, .105, 6700, 740, .72, .0045, 3.2, .85);
      sweep(.003, .095, 520, 137, .42, .0028, 2.3, .2);
      drop(.032, 693, .23, .11);
      splash(.026, .115, 7700, 1450, .39, .007, 2.3, 1.34);
      break;
    case 'fan':
      // One broad spray and three distinctly pitched splatters. Do not
      // make each simulated droplet into its own full-volume sound.
      splash(0, .23, 2500, 440, .59, .011, 2.6, .81);
      sweep(.004, .078, 410, 230, .20, .005, 2.7);
      for (const [at, pitch] of [[.026, 820], [.06, 530], [.095, 1090], [.119, 680]]) {
        drop(at, pitch, .17, .1);
        splash(at, .065, 4600, 1400, .13, .005, 2.6, 1.1);
      }
      break;
    case 'rain':
      // A short rising lob followed by a staggered sequence of round
      // water beads. The pitch brightens as the stream disperses upwards.
      splash(0, .19, 990, 2900, .33, .021, 2.5, 1.15);
      sweep(.007, .14, 215, 610, .24, .01, 3.1);
      for (const [at, pitch, volume] of [
        [.024, 470, .24], [.093, 620, .22], [.158, 785, .20],
        [.24, 930, .17], [.322, 680, .14],
      ]) {
        drop(at, pitch, volume, .11);
        splash(at + .013, .07, 3920, 1110, .13, .006);
      }
      break;
    case 'hit':
      // The droplet bursts on impact, with a short wet slap and small splatter.
      splash(0, .128, 4700, 450, .73, .0035, 2.3);
      sweep(.006, .096, 262, 99, .31, .003, 2.7, .19);
      drop(.028, 493, .14); drop(.065, 339, .13, .08);
      break;
    case 'block':
      // A clipped impact and glancing wet squeak, little body.
      splash(0, .07, 3000, 770, .33, .003, 3.2);
      sweep(0, .067, 720, 470, .22);
      drop(.018, 930, .19);
      break;
    case 'clash':
      splash(0, .14, 3400, 1190, .47, .011, 2);
      drop(.005, 860, .25);
      drop(.043, 530, .18, .12);
      splash(.039, .09, 5600, 1600, .23);
      break;
    case 'jump':
      splash(0, .105, 750, 3600, .14, .025, 2.4);
      sweep(.02, .095, 220, 390, .09);
      break;
    case 'takeoff':
      // A single soft feather rush. Sustained flight is intentionally quiet.
      splash(0, .16, 1050, 260, .35, .023, 2.2, .8);
      splash(.067, .17, 1850, 510, .25, .019, 2.4);
      sweep(.046, .145, 320, 650, .075, .029, 2.1);
      break;
    case 'dry':
      // Empty bill click: deliberately quiet when saliva is depleted.
      splash(0, .075, 3800, 1100, .25, .003, 3.4);
      sweep(.003, .063, 495, 300, .13);
      break;
    case 'charge':
      splash(0, .15, 2200, 560, .17, .04, 1.7);
      sweep(.041, .10, 350, 570, .10, .018);
      break;
    case 'ko':
      squawk(0, .25, 485, 1190, .49);
      squawk(.19, .27, 410, 720, .40);
      sweep(.29, .17, 181, 74, .19);
      break;
    case 'round':
      tick(0, 287, .29); tick(.092, 430, .32);
      squawk(.167, .18, 670, 1000, .24);
      break;
    case 'roundEnd':
      tick(0, 370, .22); tick(.13, 262, .22);
      break;
    case 'select':
      tick(0, 640, .20); drop(.045, 988, .14);
      break;
    case 'win':
      squawk(0, .16, 700, 1120, .22);
      squawk(.16, .16, 840, 1340, .20);
      [392, 523, 659, 783].forEach((hz, i) => tick(.07 + i * .098, hz, .19));
      break;
    default: return new Float32Array(0);
  }
  const out = data.slice(0, length);
  let peak = 0;
  for (const value of out) peak = Math.max(peak, Math.abs(value));
  // Leave enough headroom for simultaneous contacts and avoid abrupt clipping.
  if (peak > .88) {
    for (let i = 0; i < out.length; i++) out[i] *= .88 / peak;
  }
  return out;
}

const INTERVAL = {
  spit:.055, spitLow:.055, spitHigh:.055, hit:.075, block:.06,
  burst:.085, fan:.17, rain:.44, takeoff:.18, dry:.28,
  clash:.09, jump:.09, charge:.16, ko:.42, round:.25, roundEnd:.2,
  select:.075, win:.48,
};
const PRIORITY = {ko:8, win:8, round:6, roundEnd:6, hit:4, clash:3, block:3};

function cue(event) {
  if (typeof event === 'string') return event;
  if (event?.type === 'special' && ['burst','fan','rain'].includes(event.kind)) return event.kind;
  if (event?.type === 'jump') return 'takeoff';
  if (event?.type === 'nometer') return 'dry';
  if (event?.type === 'spit') {
    if (event.kind === 'high') return 'spitHigh';
    if (event.kind === 'low') return 'spitLow';
    if (['burst','fan','rain'].includes(event.kind)) return event.kind;
  }
  return event?.type;
}

// The simulation may emit several contacts before the next painted frame.
// Merge equivalent cues and let the KO and match win speak over minor splashes.
export function soundCues(events) {
  const unique = [...new Set(events.map(cue))]
    .filter(name => Object.hasOwn(INTERVAL, name));
  return unique.sort((a, b) => (PRIORITY[b] || 0) - (PRIORITY[a] || 0))
    .slice(0, unique.includes('ko') ? 2 : 4);
}

export function createSoundMixer(context) {
  const master = context.createGain();
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 8;
  limiter.ratio.value = 3;
  limiter.attack.value = .003;
  limiter.release.value = .12;
  master.gain.value = 0;
  master.connect(limiter);
  limiter.connect(context.destination);
  const buffers = new Map(), last = new Map(), active = new Set();
  const variation = [1, .98, 1.045, .955];
  let turn = 0, enabled = false;
  function bufferFor(name) {
    if (!buffers.has(name)) {
      const data = synthesizeSound(name);
      if (!data.length) return null;
      const buffer = context.createBuffer(1, data.length, SAMPLE_RATE);
      buffer.getChannelData(0).set(data);
      buffers.set(name, buffer);
    }
    return buffers.get(name);
  }
  function play(name, delay = 0) {
    if (!enabled || !Object.hasOwn(INTERVAL, name)) return false;
    // Reserve two of seven voice slots for round/result sounds, even when
    // overlapping projectile streams are already filling the audio mix.
    if (active.size >= ((PRIORITY[name] || 0) >= 6 ? 7 : 5)) return false;
    const at = context.currentTime + delay;
    // Each grouped attack has a cooldown long enough to cover its whole spray.
    const group = name.startsWith('spit') ? 'spit' : name;
    if (at - (last.get(group) ?? -Infinity) < INTERVAL[name]) return false;
    last.set(group, at);
    const src = context.createBufferSource(), gain = context.createGain();
    src.buffer = bufferFor(name);
    src.playbackRate.value = name === 'round' || name === 'win' ? 1 : variation[turn++ % variation.length];
    gain.gain.value = (name === 'jump' || name === 'takeoff' || name === 'charge' || name === 'dry') ? .55 : .94;
    src.connect(gain); gain.connect(master);
    active.add(src);
    src.onended = () => {
      active.delete(src);
      src.disconnect();
      gain.disconnect();
    };
    src.start(at);
    return true;
  }
  function setEnabled(on) {
    enabled = !!on;
    const at = context.currentTime;
    master.gain.cancelScheduledValues(at);
    master.gain.setValueAtTime(master.gain.value, at);
    master.gain.linearRampToValueAtTime(enabled ? .58 : 0, at + .012);
    if (!enabled) {
      for (const src of active) {
        try { src.stop(at + .012); } catch {}
      }
      active.clear();
      last.clear();
    }
    return enabled;
  }
  return {play, setEnabled, get enabled(){return enabled;}};
}

let context = null, mixer = null;
export function toggleSound() {
  try {
    if (!mixer) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) return false;
      context = new Context();
      mixer = createSoundMixer(context);
    }
    const enabled = mixer.setEnabled(!mixer.enabled);
    if (enabled) {
      if (context.state === 'suspended' || context.state === 'interrupted') context.resume().catch(() => {});
      mixer.play('select');
    }
    return enabled;
  } catch {
    mixer = null;
    return false;
  }
}
export function playSound(event) {
  return mixer?.play(cue(event)) ?? false;
}
export function playSounds(events = []) {
  if (!mixer?.enabled) return;
  const cues = soundCues(events);
  for (const name of cues) mixer.play(name, name === 'win' && cues.includes('ko') ? .32 : 0);
}
