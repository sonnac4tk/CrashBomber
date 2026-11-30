/* CrashBomber - sons e música
 * Sons gravados: Kenney (kenney.nl) e "Apple Cider Juiced!" de Zane Little Music (OpenGameArt), todos CC0.
 * Explosões e efeitos especiais são sintetizados. Se um arquivo não carregar, cai para um som sintetizado. */
(function (G) {
  'use strict';
  const CB = (G.CB = G.CB || {});

  const SONS = ['clique', 'compra', 'erro', 'moeda', 'vitoria', 'derrota', 'pedra', 'quebra', 'batida_2', 'madeira'];

  const Audio = {
    ctx: null, enabled: true, musicOn: true, buf: {}, loading: {},
    music: null, musicName: null, wantMusic: null, lastBoom: 0,
    init() {
      if (this.ctx) return;
      try {
        const AC = G.AudioContext || G.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.enabled ? 0.8 : 0;
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicOn ? 0.32 : 0;
        this.musicGain.connect(this.master);
        for (const n of SONS) this._load(n);
        if (this.wantMusic) this.playMusic(this.wantMusic);
      } catch (e) { this.ctx = null; }
    },
    _load(name) {
      if (this.buf[name] || this.loading[name] || !this.ctx) return this.loading[name] || Promise.resolve(this.buf[name] || null);
      const p = fetch('audio/' + name + '.ogg')
        .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(a => new Promise((ok, fail) => this.ctx.decodeAudioData(a, ok, fail)))
        .then(b => { this.buf[name] = b; return b; })
        .catch(() => null);
      this.loading[name] = p;
      return p;
    },
    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
    setEnabled(on) { this.enabled = on; if (this.master) this.master.gain.value = on ? 0.8 : 0; },
    setMusic(on) { this.musicOn = on; if (this.musicGain) this.musicGain.gain.value = on ? 0.32 : 0; },

    play(name, vol, rate) {
      if (!this.ctx || !this.enabled) return true;
      const b = this.buf[name];
      if (!b) { this._load(name); return false; }
      const s = this.ctx.createBufferSource();
      s.buffer = b;
      s.playbackRate.value = rate || (0.92 + Math.random() * 0.16);
      const g = this.ctx.createGain();
      g.gain.value = vol === undefined ? 1 : vol;
      s.connect(g); g.connect(this.master);
      s.start();
      return true;
    },

    // ---------- música ----------
    playMusic(name) {
      this.wantMusic = name;
      if (!this.ctx) return;
      if (this.musicName === name && this.music) return;
      this.stopMusic(true);
      this.musicName = name;
      this._load(name).then(b => {
        if (!b || this.musicName !== name || this.music) return;
        const s = this.ctx.createBufferSource();
        s.buffer = b; s.loop = true;
        s.connect(this.musicGain);
        s.start();
        this.music = s;
      });
    },
    stopMusic(keepWish) {
      if (!keepWish) this.wantMusic = null;
      if (this.music) { try { this.music.stop(); } catch (e) { /* já parou */ } this.music = null; }
      this.musicName = null;
    },
    levelMusic(n) { this.playMusic('musica_' + ((CB.worldOf(n) % 5) + 1)); },

    // ---------- sintetizados ----------
    _noise(dur, freq, vol, type) {
      if (!this.ctx || !this.enabled) return;
      const c = this.ctx, n = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
      const s = c.createBufferSource(); s.buffer = buf;
      const f = c.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq;
      const g = c.createGain(); g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(this.master); s.start();
    },
    _tone(freq, dur, type, vol, slide, delay) {
      if (!this.ctx || !this.enabled) return;
      const c = this.ctx, now = c.currentTime + (delay || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'square'; o.frequency.setValueAtTime(freq, now);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, now + dur);
      g.gain.setValueAtTime(vol || 0.15, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      o.connect(g); g.connect(this.master); o.start(now); o.stop(now + dur + 0.02);
    },

    // ---------- efeitos do jogo ----------
    on(ev) {
      switch (ev) {
        case 'boom': {
          const now = performance.now();
          if (now - this.lastBoom < 60) return;
          this.lastBoom = now;
          this._noise(0.7, 600, 0.75); this._tone(110, 0.35, 'sawtooth', 0.12, 35);
          this.play('pedra', 0.55, 0.55 + Math.random() * 0.1);
          break;
        }
        case 'place': this._tone(220, 0.08, 'square', 0.1, 160); break;
        case 'kick': this._tone(300, 0.1, 'square', 0.1, 600); this.play('madeira', 0.5, 1.3); break;
        case 'break': this.play('quebra', 0.35, 1.1 + Math.random() * 0.2); break;
        case 'powerup': [659, 880, 1175].forEach((f, i) => this._tone(f, 0.12, 'square', 0.08, 0, i * 0.06)); break;
        case 'coin': if (!this.play('moeda', 0.5, 1 + Math.random() * 0.1)) this._tone(1319, 0.12, 'square', 0.08); break;
        case 'hurt': this._tone(440, 0.35, 'sawtooth', 0.14, 110); this.play('batida_2', 0.6, 1.2); break;
        case 'enemyDie': this._tone(700, 0.18, 'square', 0.08, 200); this._noise(0.15, 3000, 0.15); break;
        case 'enemyHit': this._tone(300, 0.08, 'square', 0.1, 200); break;
        case 'bossHit': this._tone(160, 0.25, 'sawtooth', 0.16, 70); this.play('batida_2', 0.8, 0.8); break;
        case 'bossDie': this._noise(1.6, 400, 0.8); [523, 392, 262, 131].forEach((f, i) => this._tone(f, 0.3, 'sawtooth', 0.12, 0, i * 0.18)); break;
        case 'door': [523, 659, 784].forEach((f, i) => this._tone(f, 0.12, 'triangle', 0.12, 0, i * 0.07)); break;
        case 'doorOpen': [392, 523, 659, 1047].forEach((f, i) => this._tone(f, 0.16, 'square', 0.09, 0, i * 0.09)); break;
        case 'fuse': this._noise(0.9, 4000, 0.12, 'highpass'); break;
        case 'shoot': this._tone(500, 0.12, 'square', 0.07, 180); break;
        case 'roar': this._tone(90, 0.6, 'sawtooth', 0.2, 60); this._noise(0.6, 500, 0.3); break;
        case 'thud': this._tone(70, 0.25, 'sine', 0.35, 40); this._noise(0.25, 300, 0.3); break;
        case 'charge': this._tone(200, 0.4, 'triangle', 0.08, 800); break;
        case 'teleport': this._tone(1200, 0.25, 'sine', 0.1, 300); break;
        case 'summon': this._tone(150, 0.3, 'square', 0.08, 450); break;
        case 'jump': this._tone(160, 0.3, 'square', 0.08, 420); break;
        case 'click': if (!this.play('clique', 0.6, 1)) this._tone(600, 0.05, 'square', 0.06); break;
        case 'buy': if (!this.play('compra', 0.8, 1)) { this._tone(523, 0.1, 'square', 0.1); this._tone(784, 0.15, 'square', 0.1, 0, 0.09); } break;
        case 'error': if (!this.play('erro', 0.6, 1)) this._tone(200, 0.15, 'square', 0.08); break;
        case 'win': this.stopMusic(); if (!this.play('vitoria', 0.9, 1)) [523, 659, 784, 1047].forEach((f, i) => this._tone(f, 0.22, 'square', 0.12, 0, i * 0.14)); break;
        case 'lose': this.stopMusic(); if (!this.play('derrota', 0.9, 1)) [392, 330, 262, 196].forEach((f, i) => this._tone(f, 0.25, 'sawtooth', 0.1, 0, i * 0.16)); break;
      }
    }
  };

  CB.Audio = Audio;
})(typeof window !== 'undefined' ? window : globalThis);
