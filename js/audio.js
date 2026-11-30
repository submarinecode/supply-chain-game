export function createAudio(enabled = true) {
  let ctx = null;
  let on = enabled;

  function ac() {
    if (!on) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain) {
    const context = ac();
    if (!context) return;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, context.currentTime);
    amp.gain.setValueAtTime(gain, context.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + dur);
    osc.connect(amp);
    amp.connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + dur);
  }

  return {
    get enabled() {
      return on;
    },
    setEnabled(value) {
      on = value;
    },
    unlock() {
      ac();
    },
    blip() {
      tone(520, 0.04, 'square', 0.02);
    },
    squeak() {
      const context = ac();
      if (!context) return;
      const osc = context.createOscillator();
      const amp = context.createGain();
      const t = context.currentTime;
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.07);
      osc.frequency.exponentialRampToValueAtTime(760, t + 0.11);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.2);
      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.exponentialRampToValueAtTime(0.045, t + 0.02);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(amp);
      amp.connect(context.destination);
      osc.start();
      osc.stop(t + 0.24);
    },
  };
}
