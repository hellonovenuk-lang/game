/** All sound is synthesised: no audio files to download, works offline. */
const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const SONGS = [ // root progression (semitones from key), key, bpm, lead shape
  { key: 60, bpm: 116, ch: [0, 5, 9, 7], minor: false }, { key: 57, bpm: 108, ch: [0, 10, 5, 7], minor: true }, { key: 53, bpm: 122, ch: [0, 8, 3, 10], minor: true },
  { key: 62, bpm: 112, ch: [0, 9, 5, 7], minor: false }, { key: 55, bpm: 100, ch: [0, 8, 5, 10], minor: true }, { key: 50, bpm: 118, ch: [0, 3, 10, 5], minor: true },
];
export class Sound {
  ctx: AudioContext | null = null; private master!: GainNode; private sfx!: GainNode; private mus!: GainNode; private noise!: AudioBuffer; private verb!: DelayNode;
  sfxOn = true; musicOn = true; private song = 0; private step = 0; private next = 0; private timer = 0; private energy = 0; private coinN = 0; private lastCoin = 0;
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext; if (!AC) return; const c = (this.ctx = new AC());
      this.master = c.createGain(); this.master.gain.value = 0.8; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; this.master.connect(comp).connect(c.destination);
      this.sfx = c.createGain(); this.mus = c.createGain(); this.sfx.connect(this.master); this.mus.connect(this.master);
      this.verb = c.createDelay(1); this.verb.delayTime.value = 0.27; const fb = c.createGain(); fb.gain.value = 0.33; const wet = c.createGain(); wet.gain.value = 0.3; const lp = c.createBiquadFilter(); lp.frequency.value = 2400; this.verb.connect(lp).connect(fb).connect(this.verb); lp.connect(wet).connect(this.mus);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.apply(); this.next = c.currentTime + 0.1; this.timer = window.setInterval(() => this.schedule(), 60);
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  suspend() { this.ctx?.suspend().catch(() => {}); }
  apply() { if (!this.ctx) return; this.sfx.gain.value = this.sfxOn ? 0.85 : 0; this.mus.gain.setTargetAtTime(this.musicOn ? 0.5 : 0, this.ctx.currentTime, 0.1); }
  /** 0 menu, 1 flying, 2 final approach */
  mood(song: number, energy: number) { this.song = song % SONGS.length; this.energy = energy; }
  private tone(f: number, t: number, len: number, type: OscillatorType, vol: number, out: AudioNode, f2?: number, att = 0.004) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02); return g;
  }
  private hiss(t: number, len: number, vol: number, out: AudioNode, freq: number, q = 1, type: BiquadFilterType = 'bandpass', f2?: number) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + len); f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len);
  }
  private schedule() {
    const c = this.ctx!; if (c.state !== 'running') return; if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.2) { if (this.musicOn) this.beat(this.next, this.step); const S = SONGS[this.song]; this.next += 60 / (S.bpm + (this.energy > 1 ? 10 : 0)) / 4; this.step = (this.step + 1) % 128; }
  }
  private beat(t: number, s: number) {
    const S = SONGS[this.song], bar = Math.floor(s / 16), i = s % 16, root = S.key + S.ch[bar % 4], minorChord = S.minor ? S.ch[bar % 4] === 0 || S.ch[bar % 4] === 5 || S.ch[bar % 4] === 7 : S.ch[bar % 4] === 9;
    const tri = [0, minorChord ? 3 : 4, 7], m = this.mus, e = this.energy;
    if (i === 0) for (const k of tri) { const g = this.tone(NOTE(root + k), t, 60 / S.bpm * 4.2, 'triangle', 0.05, m, undefined, 0.25); g.connect(this.verb); }
    const arp = [0, 1, 2, 1, 0, 2, 1, 2], oct = [12, 12, 12, 24];
    if (i % 2 === 0 && (e > 0 || i % 4 === 0)) { const k = arp[(i / 2 + bar) % 8]; const g = this.tone(NOTE(root + tri[k] + oct[(i / 2) % 4]), t, 0.22, e > 1 ? 'square' : 'triangle', e > 1 ? 0.028 : 0.07, m); g.connect(this.verb); }
    if (e > 0) {
      if ([0, 3, 6, 8, 11, 14].includes(i)) this.tone(NOTE(root - 24 + (i === 11 ? 7 : i === 14 ? 12 : 0)), t, 0.2, 'sawtooth', 0.085, m, NOTE(root - 24));
      if (i % 4 === 0 && (e > 1 || i % 8 === 0)) this.tone(150, t, 0.16, 'sine', 0.42, m, 42);
      if (i % 8 === 4) this.hiss(t, 0.13, 0.15, m, 1900, 0.7);
      if (i % 2 === 0 || e > 1) this.hiss(t, 0.035, i % 4 === 2 ? 0.07 : 0.035, m, 8200, 1, 'highpass');
      // Little melodic hook on alternating phrases
      const hook = [7, -1, -1, 9, -1, -1, 12, -1, 9, -1, 7, -1, 4, -1, -1, -1]; if (bar % 2 === 1 && hook[i] >= 0 && e < 2) { const deg = S.minor ? [0, 3, 5, 7, 10, 12] : [0, 2, 4, 7, 9, 12]; const n = deg[Math.min(5, Math.round(hook[i] / 2.4))]; this.tone(NOTE(S.key + 12 + n), t, 0.28, 'square', 0.024, m).connect(this.verb); }
    }
  }
  private get ok() { return !!this.ctx && this.sfxOn && this.ctx.state === 'running'; }
  /** Continuous wind and engine bed. */
  flight(speed: number, engine: number, tier: number, on: boolean) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    if (!this.windG) { const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; this.windF = c.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.Q.value = 0.6; this.windG = c.createGain(); this.windG.gain.value = 0; n.connect(this.windF).connect(this.windG).connect(this.sfx); n.start(); this.engO = c.createOscillator(); this.engO.type = 'sawtooth'; const lp = c.createBiquadFilter(); lp.frequency.value = 520; this.engG = c.createGain(); this.engG.gain.value = 0; this.engO.connect(lp).connect(this.engG).connect(this.sfx); this.engO.start(); }
    this.windF!.frequency.setTargetAtTime(300 + speed * 16, t, 0.1); this.windG!.gain.setTargetAtTime(on ? Math.min(0.16, speed * 0.0016) : 0, t, 0.12); this.engO!.frequency.setTargetAtTime(48 + tier * 5 + speed * 0.5, t, 0.08); this.engG!.gain.setTargetAtTime(on && tier > 0 ? engine * 0.05 : 0, t, 0.1);
  }
  private windG?: GainNode; private windF?: BiquadFilterNode; private engO?: OscillatorNode; private engG?: GainNode;
  launch(q: number) { if (!this.ok) return; const t = this.ctx!.currentTime; this.hiss(t, 0.7, 0.3, this.sfx, 300, 0.7, 'bandpass', 3500 + q * 3000); this.tone(110, t, 0.5, 'sawtooth', 0.12, this.sfx, 420 + q * 400); if (q > 0.9) this.unlockGate(); }
  turbo() { if (!this.ok) return; const t = this.ctx!.currentTime; this.hiss(t, 0.9, 0.25, this.sfx, 500, 0.8, 'bandpass', 5200); this.tone(160, t, 0.7, 'sawtooth', 0.1, this.sfx, 680); }
  whoosh() { if (!this.ok) return; const t = this.ctx!.currentTime; this.hiss(t, 0.45, 0.2, this.sfx, 700, 1.2, 'bandpass', 2600); }
  splash() { if (!this.ok) return; const t = this.ctx!.currentTime; this.hiss(t, 0.5, 0.32, this.sfx, 2600, 0.4, 'lowpass', 300); }
  pop() { if (!this.ok) return; const t = this.ctx!.currentTime; this.hiss(t, 0.07, 0.3, this.sfx, 1800, 0.8); this.tone(700, t, 0.08, 'triangle', 0.2, this.sfx, 1300); }
  evolve() { if (!this.ok) return; const t = this.ctx!.currentTime; this.hiss(t, 0.5, 0.12, this.sfx, 400, 1.2, 'bandpass', 6000); [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => { this.tone(NOTE(60 + n), t + 0.05 + i * 0.055, 0.5, 'square', 0.045, this.sfx); this.tone(NOTE(60 + n), t + 0.05 + i * 0.055, 0.6, 'triangle', 0.13, this.sfx); }); this.tone(130, t + 0.42, 0.7, 'sine', 0.35, this.sfx, 48); }
  boom(k = 1) { if (!this.ok) return; const t = this.ctx!.currentTime; this.hiss(t, 0.28 + k * 0.22, 0.2 + k * 0.12, this.sfx, 1100, 0.5, 'lowpass', 90); this.tone(140, t, 0.2 + k * 0.15, 'sine', 0.24 + k * 0.1, this.sfx, 36); }
  coin() { if (!this.ok) return; const t = this.ctx!.currentTime; if (t - this.lastCoin < 0.04) return; this.coinN = t - this.lastCoin < 0.45 ? Math.min(12, this.coinN + 1) : 0; this.lastCoin = t; const f = NOTE(83 + [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21][this.coinN]); this.tone(f, t, 0.05, 'square', 0.03, this.sfx); this.tone(f * 1.335, t + 0.045, 0.13, 'square', 0.03, this.sfx); }
  unlockGate() { if (!this.ok) return; const t = this.ctx!.currentTime; this.hiss(t, 0.18, 0.16, this.sfx, 3600, 2); [76, 83, 88].forEach((n, i) => this.tone(NOTE(n), t + i * 0.05, 0.3, 'triangle', 0.15, this.sfx)); }
  warn() { if (!this.ok) return; const t = this.ctx!.currentTime; for (let i = 0; i < 3; i++) this.tone(880, t + i * 0.14, 0.08, 'square', 0.05, this.sfx); }
  row(n: number) { if (!this.ok) return; this.tone(NOTE(67 + Math.min(24, n)), this.ctx!.currentTime, 0.16, 'square', 0.055, this.sfx); }
  ui() { if (!this.ok) return; const t = this.ctx!.currentTime; this.tone(560, t, 0.06, 'triangle', 0.15, this.sfx, 760); }
  buy() { if (!this.ok) return; const t = this.ctx!.currentTime; [72, 76, 79, 84].forEach((n, i) => this.tone(NOTE(n), t + i * 0.04, 0.16, 'triangle', 0.15, this.sfx)); }
  win() { if (!this.ok) return; const t = this.ctx!.currentTime; [60, 64, 67, 72, 67, 72, 76, 79].forEach((n, i) => { this.tone(NOTE(n + 12), t + i * 0.09, 0.32, 'triangle', 0.14, this.sfx); this.tone(NOTE(n), t + i * 0.09, 0.3, 'square', 0.03, this.sfx); }); }
  lose() { if (!this.ok) return; const t = this.ctx!.currentTime; [67, 63, 60, 55].forEach((n, i) => this.tone(NOTE(n), t + i * 0.16, 0.4, 'triangle', 0.16, this.sfx)); }
}
