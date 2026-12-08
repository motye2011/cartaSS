/* ==========================================================================
   Banda sonora original para Carta para Shophi.
   Piano, cuerdas, viento, subgrave y latido sintetizados con Web Audio.
   No usa grabaciones ni archivos externos.
   ========================================================================== */
(function () {
  "use strict";

  const MOODS = {
    cover: {
      pad: .55, strings: 0, wind: .55, sub: .55, piano: .38,
      cutoff: 690, gap: 5.6, heart: 1, notes: [1, 2], register: 0
    },
    intro: {
      pad: .64, strings: .07, wind: .48, sub: .52, piano: .56,
      cutoff: 760, gap: 5.0, heart: .8, notes: [1, 2], register: 0
    },
    ch1: {
      pad: .74, strings: .15, wind: .38, sub: .52, piano: .68,
      cutoff: 850, gap: 4.6, heart: .55, notes: [1, 2, 3], register: 0
    },
    ch2: {
      pad: .82, strings: .23, wind: .3, sub: .54, piano: .78,
      cutoff: 940, gap: 4.2, heart: .4, notes: [2, 3], register: 0
    },
    ch3: {
      pad: .9, strings: .31, wind: .24, sub: .56, piano: .86,
      cutoff: 1020, gap: 3.9, heart: .3, notes: [2, 3], register: 0
    },
    ch4: {
      pad: .72, strings: .43, wind: .36, sub: .62, piano: .62,
      cutoff: 770, gap: 5.0, heart: .62, notes: [1, 2], register: 0
    },
    promise: {
      pad: .96, strings: .38, wind: .18, sub: .56, piano: .94,
      cutoff: 1140, gap: 3.5, heart: .35, notes: [2, 3], register: 0,
      major: true
    },
    close: {
      pad: 1.05, strings: .5, wind: .14, sub: .6, piano: 1,
      cutoff: 1260, gap: 3.0, heart: .5, notes: [3, 4], register: 12,
      major: true
    }
  };

  const N = {
    d1: 36.71, d2: 73.42, a2: 110.00, d3: 146.83, f3: 174.61,
    fs3: 185.00, a3: 220.00, bb3: 233.08, b3: 246.94, c4: 261.63,
    d4: 293.66, e4: 329.63, f4: 349.23, fs4: 369.99, g4: 392.00,
    a4: 440.00, bb4: 466.16, b4: 493.88, c5: 523.25, d5: 587.33,
    e5: 659.25, f5: 698.46, fs5: 739.99, a5: 880.00, d6: 1174.66
  };

  const MINOR_SCALE = [N.d4, N.e4, N.f4, N.g4, N.a4, N.bb4, N.c5, N.d5, N.e5, N.f5];
  const MAJOR_SCALE = [N.d4, N.e4, N.fs4, N.g4, N.a4, N.b4, N.c5, N.d5, N.e5, N.fs5];

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const rand = (min, max) => min + Math.random() * (max - min);

  class CartaScore {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.compressor = null;
      this.reverb = null;
      this.reverbGain = null;
      this.dryBus = null;
      this.padBus = null;
      this.stringBus = null;
      this.windBus = null;
      this.subBus = null;
      this.pianoBus = null;
      this.heartBus = null;
      this.padOscs = [];
      this.stringOscs = [];
      this.heartTimer = null;
      this.scheduler = null;
      this.nextPhrase = 0;
      this.nextHeart = 0;
      this.scene = "cover";
      this.enabled = false;
      this.muted = true;
      this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      this._layersStarted = false;
    }

    get supported() {
      return Boolean(window.AudioContext || window.webkitAudioContext);
    }

    async enable() {
      if (!this.supported) return false;
      if (!this.ctx) this._build();
      if (!this.ctx) return false;

      try {
        if (this.ctx.state !== "running") await this.ctx.resume();
      } catch (error) {
        return false;
      }

      this.enabled = true;
      this.muted = false;
      this._startLayers();
      this._setMaster(1);
      this.setMood(this.scene, true);
      this._startScheduler();
      return true;
    }

    disable() {
      if (!this.ctx) {
        this.muted = true;
        return;
      }
      this.muted = true;
      this._setMaster(0);
    }

    async toggle() {
      if (this.enabled && !this.muted) {
        this.disable();
        return false;
      }
      await this.enable();
      return !this.muted;
    }

    _build() {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;

      try {
        this.ctx = new AudioContextClass();
      } catch (error) {
        this.ctx = null;
        return;
      }

      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0;

      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -22;
      this.compressor.knee.value = 24;
      this.compressor.ratio.value = 3;
      this.compressor.attack.value = .01;
      this.compressor.release.value = .35;

      this.master.connect(this.compressor);
      this.compressor.connect(ctx.destination);

      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this._impulse(4.2, 2.7);
      this.reverbGain = ctx.createGain();
      this.reverbGain.gain.value = .42;
      this.reverb.connect(this.reverbGain);
      this.reverbGain.connect(this.master);

      this.dryBus = ctx.createGain();
      this.dryBus.gain.value = .9;
      this.dryBus.connect(this.master);

      this.padBus = ctx.createGain();
      this.padBus.gain.value = 0;
      this._route(this.padBus, .52);

      this.stringBus = ctx.createGain();
      this.stringBus.gain.value = 0;
      this._route(this.stringBus, .58);

      this.windBus = ctx.createGain();
      this.windBus.gain.value = 0;
      this._route(this.windBus, .5);

      this.subBus = ctx.createGain();
      this.subBus.gain.value = 0;
      this._route(this.subBus, .26);

      this.pianoBus = ctx.createGain();
      this.pianoBus.gain.value = 0;
      this._route(this.pianoBus, .5);

      this.heartBus = ctx.createGain();
      this.heartBus.gain.value = 0;
      this._route(this.heartBus, .2);

      this._buildPads();
      this._buildStrings();
      this._buildWind();
    }

    _route(node, wet) {
      node.connect(this.dryBus);
      const send = this.ctx.createGain();
      send.gain.value = wet;
      node.connect(send);
      send.connect(this.reverb);
    }

    _impulse(seconds, decay) {
      const ctx = this.ctx;
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * seconds);
      const impulse = ctx.createBuffer(2, length, rate);

      for (let channel = 0; channel < 2; channel += 1) {
        const data = impulse.getChannelData(channel);
        for (let i = 0; i < length; i += 1) {
          const envelope = Math.pow(1 - i / length, decay);
          data[i] = (Math.random() * 2 - 1) * envelope;
        }
      }

      return impulse;
    }

    _noiseBuffer(seconds) {
      const ctx = this.ctx;
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * seconds);
      const buffer = ctx.createBuffer(1, length, rate);
      const data = buffer.getChannelData(0);
      let last = 0;

      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = last * .96 + white * .04;
        data[i] = last * 2.8;
      }

      return buffer;
    }

    _buildPads() {
      const ctx = this.ctx;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 760;
      filter.Q.value = .65;
      filter.connect(this.padBus);

      const notes = [N.d2, N.a2, N.d3, N.f3, N.a3];
      notes.forEach((frequency, index) => {
        [-4, 4].forEach((detune, pair) => {
          const osc = ctx.createOscillator();
          osc.type = index < 2 ? "sine" : "triangle";
          osc.frequency.value = frequency;
          osc.detune.value = detune + (pair ? 2.5 : -2.5);
          const gain = ctx.createGain();
          gain.gain.value = index < 2 ? .028 : .012;
          osc.connect(gain);
          gain.connect(filter);
          osc.start();
          this.padOscs.push({ osc, gain, base: frequency, index });
        });
      });

      const lfo = ctx.createOscillator();
      lfo.frequency.value = .045;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 120;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      this.padFilter = filter;
    }

    _buildStrings() {
      const ctx = this.ctx;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1500;
      filter.Q.value = .4;
      filter.connect(this.stringBus);

      const notes = [N.a3, N.d4, N.f4];
      notes.forEach((frequency) => {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = frequency;
        osc.detune.value = rand(-4, 4);
        const gain = ctx.createGain();
        gain.gain.value = .014;

        const tremolo = ctx.createOscillator();
        tremolo.frequency.value = rand(.12, .22);
        const tremoloGain = ctx.createGain();
        tremoloGain.gain.value = .004;
        tremolo.connect(tremoloGain);
        tremoloGain.connect(gain.gain);
        tremolo.start();

        osc.connect(gain);
        gain.connect(filter);
        osc.start();
        this.stringOscs.push({ osc, gain, base: frequency, tremolo, tremoloGain });
      });

      this.stringFilter = filter;
    }

    _buildWind() {
      const ctx = this.ctx;
      const source = ctx.createBufferSource();
      source.buffer = this._noiseBuffer(3.4);
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      filter.Q.value = .8;

      const gain = ctx.createGain();
      gain.gain.value = .55;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.windBus);
      source.start();

      const lfo = ctx.createOscillator();
      lfo.frequency.value = .07;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 130;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      this.windFilter = filter;
    }

    _startLayers() {
      if (!this.ctx || this._layersStarted) return;
      this._layersStarted = true;

      const ctx = this.ctx;
      const sub = ctx.createOscillator();
      sub.type = "sine";
      sub.frequency.value = N.d1;
      const subGain = ctx.createGain();
      subGain.gain.value = .038;
      sub.connect(subGain);
      subGain.connect(this.subBus);
      sub.start();

      const ghost = ctx.createOscillator();
      ghost.type = "sine";
      ghost.frequency.value = N.a5;
      const ghostGain = ctx.createGain();
      ghostGain.gain.value = .0024;
      ghost.connect(ghostGain);
      ghostGain.connect(this.reverb);
      ghost.start();

      this.heartTimer = window.setInterval(() => this._tickHeart(), 900);
    }

    _setMaster(value) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const target = value * .6;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.master.gain.value, now);
      this.master.gain.linearRampToValueAtTime(target, now + (value ? 1.9 : .8));
    }

    setMood(name, immediate = false) {
      this.scene = name;
      const mood = MOODS[name] || MOODS.cover;
      if (!this.ctx) return;

      const time = immediate ? .5 : 2.5;
      this._ramp(this.padBus.gain, mood.pad, time);
      this._ramp(this.stringBus.gain, mood.strings, time);
      this._ramp(this.windBus.gain, mood.wind, time);
      this._ramp(this.subBus.gain, mood.sub, time);
      this._ramp(this.pianoBus.gain, mood.piano, time);
      this._ramp(this.heartBus.gain, mood.heart, time);
      this._ramp(this.padFilter.frequency, mood.cutoff, time);
      this._ramp(this.stringFilter.frequency, mood.cutoff * 1.4, time);

      const major = Boolean(mood.major);
      const padTargets = major
        ? [N.d2, N.a2, N.d3, N.fs3, N.a3]
        : [N.d2, N.a2, N.d3, N.f3, N.a3];

      this.padOscs.forEach((entry) => {
        this._ramp(entry.osc.frequency, padTargets[entry.index], time * 1.4);
      });

      const stringTargets = major ? [N.a3, N.d4, N.fs4] : [N.a3, N.d4, N.f4];
      this.stringOscs.forEach((entry, index) => {
        this._ramp(entry.osc.frequency, stringTargets[index] || N.a3, time * 1.4);
      });

      this._ramp(this.reverbGain.gain, name === "close" ? .55 : .42, time);

      if (name === "promise") this._chime(time * .9);
      if (name === "close") this._shimmer();
    }

    _ramp(param, value, time) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(value, now + time);
    }

    _startScheduler() {
      if (this.scheduler) return;
      this.nextPhrase = this.ctx.currentTime + 1.2;
      this.scheduler = window.setInterval(() => this._tick(), 250);
    }

    _tick() {
      if (!this.ctx || !this.enabled || this.muted) return;
      const now = this.ctx.currentTime;
      if (now < this.nextPhrase) return;

      const mood = MOODS[this.scene] || MOODS.cover;
      if (Math.random() < .94) this._phrase(mood);

      const variance = this.reduced ? .45 : 1;
      this.nextPhrase = now + mood.gap * rand(.82, 1.18) * variance;
    }

    _phrase(mood) {
      const scale = mood.major ? MAJOR_SCALE : MINOR_SCALE;
      const count = Math.random() < .56 ? 2 : 3;
      const start = Math.floor(rand(0, 4));
      const base = this.ctx.currentTime + .05;
      let offset = 0;

      for (let i = 0; i < count; i += 1) {
        const index = clamp(start + Math.floor(rand(0, 4)), 0, scale.length - 1);
        const octave = Math.random() < (this.scene === "close" ? .42 : .16) ? 2 : 1;
        const frequency = scale[index] * octave;
        const velocity = rand(.055, .115) * (i === 0 ? 1.12 : .86);
        this._note(frequency, base + offset, rand(1.8, 3.8), velocity, rand(-.35, .35));
        offset += rand(.16, .44);
      }

      if (mood.register && Math.random() < .32) {
        this._note(
          scale[Math.floor(rand(4, 9))] * 2,
          base + rand(.4, 1.1),
          rand(2.6, 4.4),
          .032,
          rand(-.4, .4)
        );
      }
    }

    _note(frequency, time, duration, velocity, pan = 0) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const gain = ctx.createGain();
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = clamp(1800 + frequency * 2.4, 1600, 5600);
      filter.Q.value = .5;

      const fundamental = ctx.createOscillator();
      fundamental.type = "sine";
      fundamental.frequency.value = frequency;

      const overtone = ctx.createOscillator();
      overtone.type = "sine";
      overtone.frequency.value = frequency * 2.002;

      const third = ctx.createOscillator();
      third.type = "sine";
      third.frequency.value = frequency * 3.004;

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.value = .18;
      const thirdGain = ctx.createGain();
      thirdGain.gain.value = .05;

      fundamental.connect(filter);
      overtone.connect(overtoneGain);
      overtoneGain.connect(filter);
      third.connect(thirdGain);
      thirdGain.connect(filter);
      filter.connect(gain);

      if (panner) {
        panner.pan.value = clamp(pan, -1, 1);
        gain.connect(panner);
        panner.connect(this.pianoBus);
        panner.connect(this.reverb);
      } else {
        gain.connect(this.pianoBus);
        gain.connect(this.reverb);
      }

      gain.gain.setValueAtTime(.0001, time);
      gain.gain.linearRampToValueAtTime(velocity, time + .012);
      gain.gain.exponentialRampToValueAtTime(.0001, time + duration);

      const stop = time + duration + .1;
      [fundamental, overtone, third].forEach((osc) => {
        osc.start(time);
        osc.stop(stop);
      });
    }

    _tickHeart() {
      if (!this.ctx || !this.enabled || this.muted) return;
      const mood = MOODS[this.scene] || MOODS.cover;
      if (!mood.heart || mood.heart < .18) return;

      const now = this.ctx.currentTime;
      if (now < this.nextHeart) return;

      const interval = this.reduced ? 3.6 : rand(2.3, 3.1);
      this.nextHeart = now + interval;

      this._thump(now + .02, .045 * mood.heart);
      this._thump(now + .27, .03 * mood.heart);
    }

    _thump(time, velocity) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(64, time);
      osc.frequency.exponentialRampToValueAtTime(38, time + .22);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(.0001, time);
      gain.gain.linearRampToValueAtTime(velocity, time + .018);
      gain.gain.exponentialRampToValueAtTime(.0001, time + .28);

      osc.connect(gain);
      gain.connect(this.heartBus);
      osc.start(time);
      osc.stop(time + .32);
    }

    _chime(delay = 0) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + delay;
      [N.d5, N.a5, N.d6].forEach((frequency, index) => {
        this._note(frequency, now + index * .18, 2.4, .026, index % 2 ? .2 : -.2);
      });
    }

    _shimmer() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [N.d5, N.e5, N.fs5, N.a5, N.d6].forEach((frequency, index) => {
        this._note(frequency, now + index * .1, 3.4, .03, (index / 4 - .5) * .7);
      });
    }

    heartbeat() {
      if (!this.ctx || !this.enabled || this.muted) return;
      const now = this.ctx.currentTime;
      this._thump(now + .02, .07);
      this._thump(now + .27, .045);
      this._chime(.4);
    }

    uiTick(high = false) {
      if (!this.ctx || !this.enabled || this.muted) return;
      this._note(high ? N.a5 : N.d5, this.ctx.currentTime + .01, .9, .016, .1);
    }

    suspendForVisibility() {
      if (!this.ctx) return;
      if (document.hidden) {
        this.ctx.suspend().catch(() => {});
      } else if (this.enabled && !this.muted) {
        this.ctx.resume().catch(() => {});
      }
    }

    setReduced(reduced) {
      this.reduced = Boolean(reduced);
    }
  }

  window.CartaScore = CartaScore;
})();
