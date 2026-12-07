// audio.js — generated WebAudio sounds, no audio files.
// One job: whistle, kick thump and goal cheer, synthesized on the spot.

export function createSoundEngine() {
  let ctx = null;
  let muted = false;
  const engine = {
    ensure() {
      if (!ctx) {
        try {
          const AudioContext = window.AudioContext || window.webkitAudioContext;
          ctx = new AudioContext();
        } catch {
          ctx = null;
        }
      }
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return ctx;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    tone(freq, duration, type, volume, slideTo) {
      const audio = this.ensure();
      if (!audio || muted) return;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, audio.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + duration);
      gain.gain.setValueAtTime(volume || 0.15, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
      osc.connect(gain).connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + duration);
    },
    // Short low thump when a foot meets the ball.
    kick(power) {
      this.tone(150, 0.12, 'triangle', 0.25 * (power || 1), 60);
    },
    // Two-blast referee whistle.
    whistle(long) {
      this.tone(2350, long ? 0.7 : 0.28, 'square', 0.07);
      setTimeout(() => this.tone(2350, long ? 0.7 : 0.28, 'square', 0.07), long ? 750 : 320);
    },
    // Rising cheer: filtered noise swell plus a happy arpeggio.
    cheer() {
      const audio = this.ensure();
      if (!audio || muted) return;
      const length = Math.floor(audio.sampleRate * 1.4);
      const buffer = audio.createBuffer(1, length, audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length) * 0.5;
      }
      const source = audio.createBufferSource();
      source.buffer = buffer;
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0.35, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 1.4);
      source.connect(filter).connect(gain).connect(audio.destination);
      source.start();
      [523, 659, 784, 1047].forEach((freq, i) => {
        setTimeout(() => this.tone(freq, 0.22, 'sine', 0.12), i * 90);
      });
    },
    click() {
      this.tone(880, 0.06, 'sine', 0.08);
    },
  };
  return engine;
}
