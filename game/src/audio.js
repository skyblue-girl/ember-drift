// Synthesised sound: no audio files, everything is an oscillator
// through the Web Audio API. The context is created on the first user
// gesture (browsers block sound before one) and stays muted until then.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let hum = null;
  let humGain = null;

  function ensure() {
    if (context) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function blip(freq, dur, type, vol, slideTo) {
    if (muted || !ensure()) return;
    if (context.state === 'suspended') context.resume();
    const t = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol || 0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.35;
      return muted;
    },
    isMuted() {
      return muted;
    },
    scan() {
      blip(520, 0.5, 'sine', 0.16, 940);
    },
    collect() {
      blip(660, 0.12, 'triangle', 0.2, 990);
    },
    hit() {
      blip(140, 0.25, 'sawtooth', 0.25, 60);
    },
    dock() {
      blip(440, 0.15, 'sine', 0.2);
      setTimeout(() => blip(660, 0.2, 'sine', 0.2), 130);
    },
    complete() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'triangle', 0.22), i * 140));
    },
    over() {
      blip(220, 0.7, 'sawtooth', 0.22, 55);
    },
    setThrust(on) {
      if (!ensure()) return;
      if (on && !hum) {
        hum = context.createOscillator();
        hum.type = 'sawtooth';
        hum.frequency.value = 55;
        humGain = context.createGain();
        humGain.gain.value = 0;
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        hum.connect(filter);
        filter.connect(humGain);
        humGain.connect(master);
        hum.start();
      }
      if (humGain) {
        const target = on && !muted ? 0.05 : 0;
        humGain.gain.setTargetAtTime(target, context.currentTime, 0.08);
      }
    },
  };
}
