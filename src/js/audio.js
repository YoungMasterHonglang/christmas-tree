(function (root) {
  "use strict";
  var SL = root.SL = root.SL || {};

  // Two original music-box miniatures, written as note tables and synthesized at runtime.
  // Every value below is original: no samples, no third-party music, no audio files.
  var TRACKS = {
    "first-snow": {
      id: "first-snow",
      label: "初雪",
      subtitle: "D 大调 · 六拍摇篮曲",
      stepDuration: 0.34,
      barDuration: 2.04,
      bellGain: 0.054,
      padGain: 0.036,
      echoOffset: 1.5,
      accent: [1.0, 0.72, 0.72, 0.9, 0.72, 0.72],
      melody: [
        [69, 66, 69, 74, 69, 66],
        [71, 67, 71, 76, 71, 67],
        [69, 66, 69, 74, 78, 76],
        [74, 69, 66, 62, null, null],
        [71, 74, 71, 78, 74, 71],
        [69, 73, 69, 76, 73, 69],
        [67, 71, 74, 79, 76, 74],
        [74, 71, 67, 62, null, null],
        [78, 74, 71, 74, 78, 81],
        [76, 73, 69, 73, 76, 69],
        [74, 71, 67, 71, 74, 76],
        [78, 76, 74, 69, 66, 62],
        [71, 69, 67, 69, 71, 74],
        [73, 69, 66, 69, 73, 76],
        [74, 71, 67, 69, 66, 62],
        [62, null, 69, null, 74, null]
      ],
      pads: [
        [50, 57, 62], [43, 50, 55], [50, 57, 62], [50, 57, 62],
        [47, 54, 59], [45, 52, 57], [43, 50, 55], [50, 57, 62],
        [43, 50, 55], [45, 52, 57], [47, 54, 59], [50, 57, 62],
        [43, 50, 55], [45, 52, 57], [50, 57, 62], [50, 57, 62]
      ]
    },
    starlight: {
      id: "starlight",
      label: "星河",
      subtitle: "G 大调 · 三拍子小夜曲",
      stepDuration: 0.39,
      barDuration: 2.34,
      bellGain: 0.048,
      padGain: 0.031,
      echoOffset: 2.0,
      accent: [1.0, 0.7, 0.76, 0.92, 0.7, 0.76],
      melody: [
        [67, 71, 74, 79, 74, 71],
        [64, 67, 71, 76, 71, 67],
        [64, 67, 72, 76, 72, 67],
        [62, 66, 69, 74, 69, 66],
        [67, 71, 74, 79, 83, 79],
        [76, 71, 67, 64, 67, 71],
        [67, 72, 76, 79, 76, 72],
        [69, 66, 62, 69, 74, 69],
        [71, 76, 79, 76, 71, 67],
        [64, 67, 72, 76, 79, 76],
        [67, 71, 74, 79, 74, 71],
        [69, 74, 78, 81, 78, 74],
        [71, 76, 79, 83, 79, 76],
        [72, 76, 79, 84, 79, 76],
        [69, 74, 78, 81, 78, 74],
        [67, 71, 74, 79, 74, 67]
      ],
      pads: [
        [43, 50, 55], [40, 47, 52], [48, 52, 55], [50, 57, 62],
        [43, 50, 55], [40, 47, 52], [48, 52, 55], [50, 57, 62],
        [40, 47, 52], [48, 52, 55], [43, 50, 55], [50, 57, 62],
        [40, 47, 52], [48, 52, 55], [50, 57, 62], [43, 50, 55]
      ]
    }
  };

  var DEFAULT_TRACK = "first-snow";

  function midiToHz(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function safeResume(ctx) {
    if (!ctx) return;
    try {
      var p = ctx.resume();
      if (p && p.catch) p.catch(function () {});
    } catch (error) { /* noop */ }
  }

  function safeSuspend(ctx) {
    if (!ctx) return;
    try {
      var p = ctx.suspend();
      if (p && p.catch) p.catch(function () {});
    } catch (error) { /* noop */ }
  }

  function WinterAudio() {
    this.ctx = null;
    this.master = null;
    this.input = null;
    this.timer = 0;
    this.restartTimer = 0;
    this.suspendTimer = 0;
    this.running = false;
    this.active = false;
    this.enabled = true;
    this.paused = false;
    this.step = 0;
    this.nextStepTime = 0;
    this.trackId = DEFAULT_TRACK;
    this.track = TRACKS[DEFAULT_TRACK];
    this.volume = 55;
    this.trackDirty = false;
  }

  WinterAudio.prototype._makeImpulse = function (ctx, seconds, decay) {
    var rate = ctx.sampleRate;
    var length = Math.floor(rate * seconds);
    var buffer = ctx.createBuffer(2, length, rate);
    var seed = 908172;
    var rand = function () {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (var channel = 0; channel < 2; channel++) {
      var data = buffer.getChannelData(channel);
      for (var i = 0; i < length; i++) {
        var t = i / length;
        var env = Math.pow(1 - t, decay);
        var reflection = (i === 1800 || i === 3350 || i === 5200) ? 0.34 : 0;
        data[i] = ((rand() * 2 - 1) * 0.7 + reflection) * env;
      }
    }
    return buffer;
  };

  WinterAudio.prototype._ensure = function () {
    if (this.ctx) return true;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    try {
      var ctx = new AC({ latencyHint: "playback" });
      if (!ctx) return false;
      var master = ctx.createGain();
      master.gain.value = 0.0001;
      var compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 18;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.025;
      compressor.release.value = 0.32;
      master.connect(compressor);
      compressor.connect(ctx.destination);
      var dry = ctx.createGain();
      dry.gain.value = 0.72;
      dry.connect(master);
      var wet = ctx.createGain();
      wet.gain.value = 0.38;
      wet.connect(master);
      var convolver = ctx.createConvolver();
      convolver.buffer = this._makeImpulse(ctx, 2.9, 2.8);
      convolver.connect(wet);
      var input = ctx.createGain();
      input.gain.value = 1;
      input.connect(dry);
      input.connect(convolver);

      // A quiet, looped winter-air bed. It is generated once with a deterministic seed.
      var buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 4), ctx.sampleRate);
      var data = buffer.getChannelData(0);
      var last = 0;
      var seed = 1225;
      for (var i = 0; i < data.length; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        var white = seed / 2147483648 - 1;
        last = last * 0.985 + white * 0.015;
        data[i] = last * 2.8;
      }
      var noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      var noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = "lowpass";
      noiseFilter.frequency.value = 560;
      noiseFilter.Q.value = 0.4;
      var noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.028;
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(master);
      noise.start();

      this.ctx = ctx;
      this.master = master;
      this.input = input;
      this.noiseGain = noiseGain;
      return true;
    } catch (error) {
      this.ctx = null;
      return false;
    }
  };

  WinterAudio.prototype._targetGain = function () {
    return Math.max(0.0001, Math.min(1, this.volume / 100));
  };

  WinterAudio.prototype._fadeMaster = function (target, seconds) {
    if (!this.ctx) return;
    try {
      var now = this.ctx.currentTime;
      var gain = this.master.gain;
      if (typeof gain.cancelAndHoldAtTime === "function") {
        gain.cancelAndHoldAtTime(now);
      } else {
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(Math.max(0.0001, gain.value), now);
      }
      gain.linearRampToValueAtTime(Math.max(0.0001, target), now + Math.max(0.05, seconds));
    } catch (error) { /* noop */ }
  };

  WinterAudio.prototype._bell = function (midi, when, gainAmount, pan, decay) {
    var ctx = this.ctx;
    var freq = midiToHz(midi);
    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainAmount), when + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, when + decay);
    var sink = env;
    if (typeof ctx.createStereoPanner === "function") {
      var panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      env.connect(panner);
      sink = panner;
    }
    sink.connect(this.input);
    var partials = [
      [1, 1.0],
      [2.005, 0.23],
      [3.012, 0.075],
      [4.18, 0.028]
    ];
    for (var i = 0; i < partials.length; i++) {
      var osc = ctx.createOscillator();
      var pg = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq * partials[i][0];
      pg.gain.value = partials[i][1];
      osc.connect(pg);
      pg.connect(env);
      osc.start(when);
      osc.stop(when + decay + 0.06);
    }
  };

  WinterAudio.prototype._pad = function (notes, when, duration, gainAmount, track) {
    var ctx = this.ctx;
    var bus = ctx.createGain();
    var release = 1.1;
    bus.gain.setValueAtTime(0.0001, when);
    bus.gain.linearRampToValueAtTime(gainAmount, when + 0.68);
    bus.gain.setValueAtTime(gainAmount, when + duration);
    bus.gain.exponentialRampToValueAtTime(0.0001, when + duration + release);
    bus.connect(this.input);
    for (var n = 0; n < notes.length; n++) {
      var freq = midiToHz(notes[n]);
      for (var detune = -1; detune <= 1; detune += 2) {
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = n === 0 ? "sine" : "triangle";
        osc.frequency.value = freq;
        osc.detune.value = detune * (track.id === "starlight" ? 5.5 : 4.5);
        g.gain.value = n === 0 ? 0.52 : 0.3;
        var filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = (track.id === "starlight" ? 680 : 760) + n * 130;
        osc.connect(g);
        g.connect(filter);
        filter.connect(bus);
        osc.start(when);
        osc.stop(when + duration + release + 0.08);
      }
    }
  };

  WinterAudio.prototype._scheduleStep = function (bar, pulse, when) {
    var tr = this.track;
    var note = tr.melody[bar][pulse];
    if (note != null) {
      var accent = tr.accent[pulse] || 0.72;
      var pan = ((note * 7 + pulse * 3) % 9 - 4) / 16;
      this._bell(note, when, tr.bellGain * accent, pan, 2.3);
      if (pulse === 0 || pulse === 3) {
        this._bell(note + 12, when + tr.stepDuration * tr.echoOffset, 0.013, -pan, 1.9);
      }
    }
    if (pulse === 0) {
      this._pad(tr.pads[bar], when, tr.barDuration * 0.96, tr.padGain, tr);
    }
  };

  WinterAudio.prototype._tick = function () {
    if (!this.running || !this.ctx || this.ctx.state !== "running") return;
    var now = this.ctx.currentTime;
    var tr = this.track;
    if (this.nextStepTime < now - 0.12) this.nextStepTime = now + 0.06;
    var guard = 0;
    while (this.nextStepTime < now + 0.2 && guard < 8) {
      var bar = Math.floor(this.step / 6) % tr.melody.length;
      var pulse = this.step % 6;
      this._scheduleStep(bar, pulse, this.nextStepTime);
      this.nextStepTime += tr.stepDuration;
      this.step++;
      guard++;
    }
  };

  WinterAudio.prototype._clearTimer = function () {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = 0;
    }
  };

  WinterAudio.prototype._begin = function (reset) {
    if (!this.enabled || !this.active || this.paused) return;
    // Autoplay policy: never create an AudioContext before a real user gesture.
    if (!this.ctx && root.navigator && root.navigator.userActivation && !root.navigator.userActivation.hasBeenActive) return;
    if (!this._ensure()) return;
    var ctx = this.ctx;
    clearTimeout(this.suspendTimer);
    clearTimeout(this.restartTimer);
    this.restartTimer = 0;
    this.running = true;
    if (reset !== false) {
      this.step = 0;
      this.nextStepTime = ctx.currentTime + 0.12;
    }
    this.trackDirty = false;
    if (!this.timer) {
      var self = this;
      this.timer = setInterval(function () { self._tick(); }, 80);
    }
    if (ctx.state === "suspended") safeResume(ctx);
    this._fadeMaster(this._targetGain(), reset === false ? 0.3 : 0.9);
    this._tick();
  };

  WinterAudio.prototype._halt = function () {
    this.running = false;
    this._clearTimer();
    clearTimeout(this.restartTimer);
    this.restartTimer = 0;
    this._fadeMaster(0.0001, 0.45);
    clearTimeout(this.suspendTimer);
    var self = this;
    this.suspendTimer = setTimeout(function () {
      if (!self.active && self.ctx && self.ctx.state === "running") safeSuspend(self.ctx);
    }, 900);
  };

  WinterAudio.prototype._restartTrack = function () {
    if (!this.running || !this.ctx) return;
    this.running = false;
    this._clearTimer();
    this._fadeMaster(0.0001, 0.18);
    clearTimeout(this.restartTimer);
    var self = this;
    this.restartTimer = setTimeout(function () {
      self.restartTimer = 0;
      if (!self.enabled || !self.active || self.paused) return;
      self._begin(true);
    }, 210);
  };

  WinterAudio.prototype.setActive = function (active) {
    active = !!active;
    if (this.active === active) {
      if (active) this._begin(true);
      return;
    }
    this.active = active;
    if (active) this._begin(true);
    else this._halt();
  };

  WinterAudio.prototype.setEnabled = function (enabled) {
    enabled = !!enabled;
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    if (!enabled) {
      this._halt();
    } else if (this.active && !this.paused) {
      this._begin(true);
    }
  };

  WinterAudio.prototype.setTrack = function (trackId) {
    if (!TRACKS[trackId] || trackId === this.trackId) return;
    this.trackId = trackId;
    this.track = TRACKS[trackId];
    if (this.paused) {
      this.trackDirty = true;
    } else if (this.running && this.ctx) {
      this._restartTrack();
    } else if (this.active && this.enabled) {
      this._begin(true);
    }
  };

  WinterAudio.prototype.setVolume = function (volume) {
    var v = Number(volume);
    if (!Number.isFinite(v)) return;
    v = Math.max(0, Math.min(100, Math.round(v)));
    if (this.volume === v) return;
    this.volume = v;
    if (this.running && this.ctx) this._fadeMaster(this._targetGain(), 0.14);
  };

  WinterAudio.prototype.setPaused = function (paused) {
    paused = !!paused;
    if (this.paused === paused) return;
    this.paused = paused;
    if (!this.ctx) return;
    if (paused) {
      clearTimeout(this.restartTimer);
      this.restartTimer = 0;
      safeSuspend(this.ctx);
    } else if (this.active && this.enabled) {
      if (!this.running) {
        this._begin(true);
        return;
      }
      if (this.trackDirty) {
        this.trackDirty = false;
        this.step = 0;
        this.nextStepTime = this.ctx.currentTime + 0.1;
      }
      safeResume(this.ctx);
      this._fadeMaster(this._targetGain(), 0.28);
      if (this.nextStepTime < this.ctx.currentTime + 0.06) this.nextStepTime = this.ctx.currentTime + 0.08;
      this._tick();
    }
  };

  WinterAudio.prototype.retry = function () {
    if (this.restartTimer) return;
    if (this.active && this.enabled && !this.paused) {
      if (!this.running || (this.ctx && this.ctx.state === "suspended")) {
        if (this.trackDirty) {
          this.trackDirty = false;
          this.step = 0;
        }
        this._begin(true);
      }
    }
  };

  WinterAudio.prototype.destroy = function () {
    this.active = false;
    this.enabled = false;
    this._halt();
    clearTimeout(this.restartTimer);
    clearTimeout(this.suspendTimer);
    if (this.ctx) {
      try { var p = this.ctx.close(); if (p && p.catch) p.catch(function () {}); } catch (error) { /* noop */ }
    }
    this.ctx = null;
  };

  SL.MUSIC_TRACKS = TRACKS;
  SL.WinterAudio = WinterAudio;
})(typeof window !== "undefined" ? window : self);
