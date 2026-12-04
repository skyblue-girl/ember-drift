// Ember Drift — tiny synthesized sound effects.
// One job: WebAudio blips and hums, created lazily on first input, with
// a mute flag the game toggles. No audio files, no network.

export function createSfx() {
  const sfx = {
    ctx: null,
    muted: false,
    thrustNode: null,
    thrustGain: null,
  };

  function ensure() {
    if (sfx.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      sfx.ctx = new AC();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (sfx.muted || !ensure()) return;
    const t0 = sfx.ctx.currentTime;
    const osc = sfx.ctx.createOscillator();
    const gain = sfx.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(sfx.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  sfx.scan = function scan() {
    tone(660, 0.12, 'sine', 0.14);
    setTimeout(() => tone(990, 0.16, 'sine', 0.14), 110);
  };

  sfx.collect = function collect() {
    tone(520, 0.09, 'triangle', 0.14, 780);
  };

  sfx.dock = function dock() {
    tone(392, 0.14, 'sine', 0.14);
    setTimeout(() => tone(523, 0.14, 'sine', 0.14), 120);
    setTimeout(() => tone(659, 0.22, 'sine', 0.14), 240);
  };

  sfx.hit = function hit() {
    tone(140, 0.18, 'sawtooth', 0.16, 60);
  };

  sfx.win = function win() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'sine', 0.14), i * 130));
  };

  sfx.rescue = function rescue() {
    tone(440, 0.2, 'sine', 0.12, 880);
  };

  sfx.setThrust = function setThrust(on) {
    if (sfx.muted || !ensure()) { sfx.stopThrust(); return; }
    if (on && !sfx.thrustNode) {
      const osc = sfx.ctx.createOscillator();
      const gain = sfx.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      gain.gain.value = 0.045;
      const filter = sfx.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(sfx.ctx.destination);
      osc.start();
      sfx.thrustNode = osc;
      sfx.thrustGain = gain;
    } else if (!on) {
      sfx.stopThrust();
    }
  };

  sfx.stopThrust = function stopThrust() {
    if (sfx.thrustNode) {
      try { sfx.thrustNode.stop(); } catch { /* already stopped */ }
      sfx.thrustNode = null;
      sfx.thrustGain = null;
    }
  };

  sfx.toggleMute = function toggleMute() {
    sfx.muted = !sfx.muted;
    if (sfx.muted) sfx.stopThrust();
    return sfx.muted;
  };

  return sfx;
}
