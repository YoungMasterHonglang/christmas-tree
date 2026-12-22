(function (root) {
  "use strict";
  var SL = root.SL = root.SL || {};
  var TM = SL.TreeMath;
  var TAU = Math.PI * 2;
  var clamp = TM.clamp;
  var smoothstep = TM.smoothstep;

  function noop() {}

  function css(rgb, alpha) {
    return "rgba(" + Math.round(clamp(rgb[0], 0, 1) * 255) + "," +
      Math.round(clamp(rgb[1], 0, 1) * 255) + "," +
      Math.round(clamp(rgb[2], 0, 1) * 255) + "," +
      (alpha == null ? 1 : alpha) + ")";
  }

  function makeSprite(rgb) {
    var canvas = document.createElement("canvas");
    canvas.width = 48;
    canvas.height = 48;
    var ctx = canvas.getContext("2d");
    var light = TM.mix3(rgb, [1, 1, 1], 0.72);
    var mid = TM.mix3(rgb, [1, 1, 1], 0.25);
    var grad = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
    grad.addColorStop(0, css(light, 1));
    grad.addColorStop(0.18, css(mid, 0.95));
    grad.addColorStop(0.5, css(rgb, 0.36));
    grad.addColorStop(1, css(rgb, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 48, 48);
    return canvas;
  }

  function nearestClass(r, g, b, colors) {
    var best = 0;
    var bestD = Infinity;
    for (var i = 0; i < colors.length; i++) {
      var c = colors[i];
      var dr = r - c[0];
      var dg = g - c[1];
      var db = b - c[2];
      var d = dr * dr + dg * dg + db * db;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function classifyBuffer(buffer, colors) {
    var out = new Uint8Array(buffer.count);
    var data = buffer.data;
    for (var i = 0; i < buffer.count; i++) {
      var k = i * 10;
      out[i] = nearestClass(data[k + 3], data[k + 4], data[k + 5], colors);
    }
    return out;
  }

  var BACKGROUNDS = {
    night: {
      top: [0.018, 0.036, 0.082],
      mid: [0.038, 0.095, 0.16],
      bot: [0.015, 0.03, 0.055],
      glow: [0.16, 0.31, 0.43]
    },
    aurora: {
      top: [0.028, 0.03, 0.105],
      mid: [0.07, 0.105, 0.23],
      bot: [0.022, 0.032, 0.078],
      glow: [0.12, 0.23, 0.43]
    },
    dusk: {
      top: [0.055, 0.038, 0.098],
      mid: [0.22, 0.12, 0.21],
      bot: [0.042, 0.032, 0.062],
      glow: [0.45, 0.23, 0.27]
    },
    nebula: {
      top: [0.016, 0.02, 0.06],
      mid: [0.04, 0.07, 0.19],
      bot: [0.018, 0.024, 0.062],
      glow: [0.14, 0.22, 0.5]
    },
    roseNight: {
      top: [0.04, 0.012, 0.03],
      mid: [0.17, 0.04, 0.095],
      bot: [0.035, 0.01, 0.028],
      glow: [0.42, 0.12, 0.22]
    }
  };

  function Canvas2DTreeRenderer(options) {
    var self = this;
    this.options = options || {};
    this.canvas = this.options.canvas;
    this.ctx = this.canvas.getContext("2d", { alpha: false });
    if (!this.ctx) throw new Error("无法创建 Canvas 2D 上下文");
    this.onPhotos = typeof this.options.onPhotos === "function" ? this.options.onPhotos : noop;
    this.onFatal = typeof this.options.onFatal === "function" ? this.options.onFatal : noop;
    this.kind = "canvas2d";
    this.config = SL.normalizeConfig(null);
    this.active = false;
    this.paused = false;
    this.destroyed = false;
    this.raf = 0;
    this.simTime = 0;
    this.growStart = 0;
    this.lastTime = 0;
    this.reduced = false;
    this.qualityScale = 1;
    this.isMobile = window.matchMedia("(max-width: 900px)").matches;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.focusRect = { x: 0, y: 0, width: 1, height: 1 };
    this.geometry = null;
    this.geometryByPreset = {};
    this.vortexGeometry = null;
    this.crystalGeometry = null;
    this.vortexClasses = null;
    this.geoKey = "";
    this.resourceKey = "";
    this.sprites = [];
    this.colorList = [];
    this.classes = {};
    this.fpsFrames = 0;
    this.fpsAccum = 0;
    this._needsRender = true;
    this._inViewport = true;
    this._bgCacheKey = "";
    this._bgCacheData = null;
    this.orbit = new TM.OrbitController(this.canvas, function () { if (this._kickLoop) this._kickLoop(); }.bind(this));
    var starRng = TM.makeRng(20261225);
    this.starField = [];
    for (var i = 0; i < 92; i++) {
      this.starField.push({
        x: starRng(), y: Math.pow(starRng(), 1.2) * 0.76, r: 0.7 + starRng() * 1.1,
        phase: starRng() * TAU, speed: 0.35 + starRng() * 1.3, warm: starRng() < 0.18
      });
    }
    this._isMobileQuery = window.matchMedia("(max-width: 900px)");
    this._onResize = function () {
      if (self.destroyed) return;
      self._measure();
      self._needsRender = true;
      if (self.active) self._kickLoop();
    };
    this._onVisibility = function () {
      self.lastTime = performance.now();
      if (self.active && !document.hidden) self._kickLoop();
    };
    this._onMobileChange = function (event) { self.isMobile = event.matches; self._needsRender = true; self._kickLoop(); };
    window.addEventListener("resize", this._onResize);
    document.addEventListener("visibilitychange", this._onVisibility);
    if (this._isMobileQuery.addEventListener) this._isMobileQuery.addEventListener("change", this._onMobileChange);
    this._resizeObserver = new ResizeObserver(function () { self._onResize(); });
    this._resizeObserver.observe(this.canvas);
    if (typeof IntersectionObserver === "function") {
      this._viewObserver = new IntersectionObserver(function (entries) {
        var entry = entries[entries.length - 1];
        self._inViewport = !!entry.isIntersecting;
        if (self._inViewport) { self._needsRender = true; self._kickLoop(); }
        else self._stopLoop();
      }, { threshold: 0.01 });
      this._viewObserver.observe(this.canvas);
    }
    this._measure(true);
  }

  Canvas2DTreeRenderer.prototype._measure = function (force) {
    var rect = this.canvas.getBoundingClientRect();
    var w = rect.width || window.innerWidth || 1;
    var h = rect.height || window.innerHeight || 1;
    var dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 1.75));
    var bw = Math.max(1, Math.round(w * dpr));
    var bh = Math.max(1, Math.round(h * dpr));
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    if (force || bw !== this.canvas.width || bh !== this.canvas.height) {
      this.canvas.width = bw;
      this.canvas.height = bh;
    }
  };

  Canvas2DTreeRenderer.prototype._ensureResources = function () {
    var config = this.config;
    var preset = config.scene.preset;
    var geometry = this.geometryByPreset[preset] || this.geometryByPreset.frost || null;
    this.geometry = geometry;
    if (!geometry) return;
    var resourceKey = geometry.seed + ":" + preset + ":" + config.tree.accent;
    if (resourceKey === this.resourceKey && this.sprites.length) return;
    var palette = TM.PALETTES[preset] || TM.PALETTES.frost;
    var accent = SL.hexToRgb(config.tree.accent);
    var accentLight = TM.mix3(accent, [1, 1, 1], 0.14);
    this.colorList = [
      palette.deep,
      palette.mid,
      palette.tip,
      palette.ground,
      accentLight,
      [1.0, 0.93, 0.8],
      [0.78, 0.92, 1.0]
    ];
    this.sprites = this.colorList.map(makeSprite);
    this.classes = {
      tree: classifyBuffer(this.geometry.tree, this.colorList),
      ground: classifyBuffer(this.geometry.ground, this.colorList),
      ambient: classifyBuffer(this.geometry.ambient, this.colorList),
      snow: classifyBuffer(this.geometry.snow, this.colorList)
    };
    this.vortexClasses = null;
    if (this.vortexGeometry) {
      this.vortexClasses = {};
      for (var vk in this.vortexGeometry) {
        if (this.vortexGeometry[vk] && this.vortexGeometry[vk].data) {
          this.vortexClasses[vk] = classifyBuffer(this.vortexGeometry[vk], this.colorList);
        }
      }
    }
    this.resourceKey = resourceKey;
  };

  Canvas2DTreeRenderer.prototype.setGeometry = function (payload) {
    if (!payload) return;
    this.geometryByPreset = payload.presets || payload;
    this.vortexGeometry = payload.vortex || null;
    this.crystalGeometry = payload.crystal || null;
    this.resourceKey = "";
    this._ensureResources();
    this._needsRender = true;
    this._kickLoop();
  };

  Canvas2DTreeRenderer.prototype.setFocusRect = function (rect) {
    if (!rect) return;
    this.focusRect = {
      x: rect.x, y: rect.y,
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height)
    };
    this._needsRender = true;
    this._kickLoop();
  };

  Canvas2DTreeRenderer.prototype.setConfig = function (rawConfig, alreadyNormalized) {
    var next = alreadyNormalized ? rawConfig : SL.normalizeConfig(rawConfig);
    var prev = this.config;
    this.config = next;
    this.orbit.setAuto(next.scene.autoRotate);
    this.orbit.setReducedMotion(this.reduced);
    if (next.scene.background !== prev.scene.background || next.scene.haze !== prev.scene.haze) {
      this._bgCacheKey = "";
    }
    this._needsRender = true;
    this._kickLoop();
  };

  Canvas2DTreeRenderer.prototype.setReducedMotion = function (reduced) {
    this.reduced = !!reduced;
    this.orbit.setReducedMotion(this.reduced);
    this._needsRender = true;
  };

  Canvas2DTreeRenderer.prototype.setPaused = function (paused) {
    this.paused = !!paused;
    this.orbit.setPaused(this.paused);
    if (paused) this.orbit.settle();
    else this._needsRender = true;
    this._kickLoop();
  };

  Canvas2DTreeRenderer.prototype.replay = function () {
    this.growStart = this.simTime;
    this._needsRender = true;
    this._kickLoop();
  };

  Canvas2DTreeRenderer.prototype.resetCamera = function () {
    this.orbit.reset();
  };

  Canvas2DTreeRenderer.prototype.setActive = function (active) {
    active = !!active;
    if (this.active !== active) {
      this.active = active;
      this.orbit.setEnabled(active);
      if (active) {
        this._measure();
        this.fpsFrames = 0;
        this.fpsAccum = 0;
        this._needsRender = true;
      } else {
        this._stopLoop();
      }
    }
    if (this.active) this._kickLoop();
  };

  Canvas2DTreeRenderer.prototype._shouldContinue = function () {
    if (this._needsRender) return true;
    if (!this.paused) return true;
    if (this.orbit.pointers.size > 0) return true;
    if (this.orbit.isMoving()) return true;
    return false;
  };

  Canvas2DTreeRenderer.prototype._queueFrame = function () {
    if (this.raf || !this.active || this.destroyed || !this._inViewport) return;
    var self = this;
    this.raf = requestAnimationFrame(function (now) {
      self.raf = 0;
      if (!self.active || self.destroyed || !self._inViewport) return;
      self._frame(now);
      self._needsRender = false;
      if (self._shouldContinue()) self._queueFrame();
    });
  };

  Canvas2DTreeRenderer.prototype._kickLoop = function () {
    if (!this.active || this.destroyed || !this._inViewport) return;
    if (this.raf) return;
    this.lastTime = performance.now();
    this._queueFrame();
  };

  Canvas2DTreeRenderer.prototype._startLoop = function () {
    this._kickLoop();
  };

  Canvas2DTreeRenderer.prototype._stopLoop = function () {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  };

  Canvas2DTreeRenderer.prototype._frame = function (now) {
    var rawDt = this.lastTime ? (now - this.lastTime) / 1000 : 0.016;
    this.lastTime = now;
    var dt = Math.min(0.05, Math.max(0, rawDt));
    if (!this.paused) this.simTime += dt;
    this.orbit.update(dt);
    this._ensureResources();
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    var info = this._renderTo(this.ctx, this.width, this.height, this.focusRect);
    this.onPhotos(TM.computePhotoScreens(info.camera, info.framing, this.config.photos));
    if (!this.paused && rawDt > 0 && rawDt < 0.25 && this.simTime > 2) {
      this.fpsAccum += rawDt;
      this.fpsFrames++;
      if (this.fpsFrames >= 45) {
        var avg = this.fpsAccum / this.fpsFrames;
        this.fpsAccum = 0;
        this.fpsFrames = 0;
        if (avg > 0.037 && this.qualityScale > 0.55) this.qualityScale = Math.max(0.55, this.qualityScale - 0.15);
      }
    }
  };

  Canvas2DTreeRenderer.prototype._getBackgroundCache = function (w, h) {
    var config = this.config;
    var haze = config.scene.haze / 100;
    var key = Math.round(w) + "x" + Math.round(h) + ":" + config.scene.background + ":" + Math.round(haze * 100);
    if (this._bgCacheKey === key && this._bgCacheData) return this._bgCacheData;
    var bg = BACKGROUNDS[config.scene.background] || BACKGROUNDS.night;
    var base = document.createElement("canvas");
    base.width = Math.max(1, Math.round(w));
    base.height = Math.max(1, Math.round(h));
    var ctx = base.getContext("2d");
    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, css(bg.top));
    grad.addColorStop(0.58, css(bg.mid));
    grad.addColorStop(1, css(bg.bot));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    var rad = Math.max(w, h);
    var horizon = ctx.createRadialGradient(w * 0.56, h * 0.65, 0, w * 0.56, h * 0.65, rad * 0.6);
    horizon.addColorStop(0, css(bg.glow, 0.24 + haze * 0.32));
    horizon.addColorStop(0.45, css(bg.glow, 0.1 + haze * 0.12));
    horizon.addColorStop(1, css(bg.glow, 0));
    ctx.fillStyle = horizon;
    ctx.fillRect(0, 0, w, h);
    var moon = ctx.createRadialGradient(w * 0.76, h * 0.22, 0, w * 0.76, h * 0.22, Math.min(w, h) * 0.38);
    moon.addColorStop(0, "rgba(73, 117, 151, 0.14)");
    moon.addColorStop(1, "rgba(73, 117, 151, 0)");
    ctx.fillStyle = moon;
    ctx.fillRect(0, 0, w, h);
    var fog = ctx.createLinearGradient(0, h * 0.55, 0, h * 0.9);
    fog.addColorStop(0, "rgba(85, 118, 145, 0)");
    fog.addColorStop(0.55, "rgba(85, 118, 145," + (0.035 + haze * 0.12) + ")");
    fog.addColorStop(1, "rgba(85, 118, 145, 0)");
    ctx.fillStyle = fog;
    ctx.fillRect(0, h * 0.52, w, h * 0.42);
    var aurora = null;
    if (config.scene.background === "aurora") {
      aurora = document.createElement("canvas");
      aurora.width = base.width;
      aurora.height = base.height;
      var ac = aurora.getContext("2d");
      this._auroraEllipse(ac, w * 0.42, h * 0.23, w * 0.48, h * 0.09, -0.15, [0.2, 0.78, 0.64], 0.23);
      this._auroraEllipse(ac, w * 0.66, h * 0.33, w * 0.44, h * 0.08, -0.09, [0.5, 0.31, 0.86], 0.2);
      this._auroraEllipse(ac, w * 0.30, h * 0.38, w * 0.36, h * 0.07, 0.13, [0.18, 0.56, 0.7], 0.16);
    } else if (config.scene.background === "nebula") {
      aurora = document.createElement("canvas");
      aurora.width = base.width;
      aurora.height = base.height;
      var nc = aurora.getContext("2d");
      this._auroraEllipse(nc, w * 0.68, h * 0.27, w * 0.5, h * 0.16, -0.2, [0.2, 0.38, 0.9], 0.24);
      this._auroraEllipse(nc, w * 0.45, h * 0.42, w * 0.42, h * 0.12, 0.1, [0.5, 0.32, 0.78], 0.17);
      this._auroraEllipse(nc, w * 0.82, h * 0.52, w * 0.22, h * 0.08, -0.3, [0.9, 0.62, 0.32], 0.12);
    } else if (config.scene.background === "roseNight") {
      aurora = document.createElement("canvas");
      aurora.width = base.width;
      aurora.height = base.height;
      var rc = aurora.getContext("2d");
      this._auroraEllipse(rc, w * 0.64, h * 0.3, w * 0.52, h * 0.16, -0.2, [0.95, 0.25, 0.52], 0.25);
      this._auroraEllipse(rc, w * 0.36, h * 0.44, w * 0.4, h * 0.1, 0.12, [0.72, 0.18, 0.42], 0.2);
      this._auroraEllipse(rc, w * 0.78, h * 0.48, w * 0.22, h * 0.08, -0.25, [1.0, 0.68, 0.62], 0.13);
    }
    this._bgCacheKey = key;
    this._bgCacheData = { base: base, aurora: aurora };
    return this._bgCacheData;
  };

  Canvas2DTreeRenderer.prototype._drawBackground = function (ctx, w, h, time) {
    var config = this.config;
    var haze = config.scene.haze / 100;
    var cache = this._getBackgroundCache(w, h);
    ctx.globalAlpha = 1;
    ctx.drawImage(cache.base, 0, 0, w, h);
    if (cache.aurora) {
      ctx.save();
      ctx.globalAlpha = 0.88 + 0.1 * Math.sin(time * 0.17);
      ctx.drawImage(cache.aurora, 0, 0, w, h);
      ctx.restore();
    }
    for (var i = 0; i < this.starField.length; i++) {
      var star = this.starField[i];
      var tw = 0.45 + 0.45 * Math.sin(time * star.speed + star.phase);
      ctx.globalAlpha = (0.25 + 0.55 * Math.max(0, tw)) * (0.72 + (1 - haze) * 0.28);
      ctx.fillStyle = star.warm ? "#ffe4b9" : "#c7e3fa";
      ctx.beginPath();
      ctx.arc(star.x * w, star.y * h, star.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  Canvas2DTreeRenderer.prototype._auroraEllipse = function (ctx, cx, cy, rx, ry, rot, rgb, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(rx, ry);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, css(rgb, alpha));
    g.addColorStop(0.55, css(rgb, alpha * 0.55));
    g.addColorStop(1, css(rgb, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  Canvas2DTreeRenderer.prototype._drawBuffer = function (ctx, buffer, classMap, mode, o) {
    var data = buffer.data;
    var count = buffer.count;
    var stride = o.stride || 1;
    var m = o.view;
    var focal = TM.FOCAL;
    var zoom = o.zoom;
    var shiftX = o.shiftX;
    var shiftY = o.shiftY;
    var W = o.W;
    var H = o.H;
    var aspect = o.aspect;
    var projFactor = 0.5 * focal * zoom * H;
    var time = o.time;
    var grow = o.grow;
    var growth = mode < 3;
    var isTopper = mode === 3;
    var isWeather = mode === 4;
    var topperX = TM.TOPPER_POS[0];
    var topperY = TM.TOPPER_POS[1];
    var topperZ = TM.TOPPER_POS[2];
    var cr = o.camRight;
    var cu = o.camUp;
    var weatherMotes = o.weather === "motes";
    var weatherSpeed = o.weatherSpeed;
    var wind = o.wind;
    var sprites = this.sprites;
    var alphaMul = o.alphaMul == null ? 1 : o.alphaMul;
    var sizeMul = o.sizeMul || 1.6;
    var pass = o.pass || 0;
    for (var i = pass; i < count; i += stride) {
      var k = i * 10;
      var px = data[k], py = data[k + 1], pz = data[k + 2];
      var a = data[k + 6];
      var size = data[k + 7];
      var phase = data[k + 8];
      var motion = data[k + 9];
      var x = px, y = py, z = pz;
      var appear = 1;
      if (isTopper) {
        var floatY = Math.sin(time * 0.85) * 0.035 + Math.sin(time * 0.33 + 1.4) * 0.02;
        x = topperX + cr[0] * px + cu[0] * py;
        y = topperY + floatY + cr[1] * px + cu[1] * py;
        z = topperZ + cr[2] * px + cu[2] * py + pz * 0.35;
        var hNorm = clamp((topperY + py) / 6.15, 0, 1);
        appear = smoothstep(0, 0.09, grow * 1.18 - hNorm * 0.98);
        if (appear < 0.004) continue;
      } else if (isWeather) {
        if (weatherMotes) {
          var rise = 0.15 + motion * 0.22;
          y = ((py + 2.2 + time * rise * weatherSpeed) % 7.4 + 7.4) % 7.4 - 0.2;
          x = px + Math.sin(time * 0.35 + phase * TAU) * 0.55 + wind * (time * 0.22 + py * 0.07);
          z = pz + Math.cos(time * 0.29 + phase * 4.1) * 0.42;
          x = ((x + 6.2) % 12.4 + 12.4) % 12.4 - 6.2;
          z = ((z + 6.2) % 12.4 + 12.4) % 12.4 - 6.2;
        } else {
          var fall = 0.25 + motion * 0.42;
          y = ((py - 1.5 - time * fall * weatherSpeed) % 12 + 12) % 12 - 2.2;
          x = px + Math.sin(time * 0.55 + phase * TAU) * 0.33 + wind * (time * 0.65 + py * 0.12);
          z = pz + Math.cos(time * 0.37 + phase * 5.3) * 0.25;
          x = ((x + 6.2) % 12.4 + 12.4) % 12.4 - 6.2;
          z = ((z + 6.2) % 12.4 + 12.4) % 12.4 - 6.2;
        }
      } else if (growth) {
        var h = clamp(y / 5.6, 0, 1);
        appear = smoothstep(0, 0.12, grow * 1.18 - h * 0.98);
        if (appear < 0.004) continue;
      }
      var vx = m[0] * x + m[4] * y + m[8] * z + m[12];
      var vy = m[1] * x + m[5] * y + m[9] * z + m[13];
      var vz = m[2] * x + m[6] * y + m[10] * z + m[14];
      var depth = -vz;
      if (depth <= 0.14) continue;
      var nx = (focal / aspect * vx / depth) * zoom + shiftX;
      var ny = (focal * vy / depth) * zoom + shiftY;
      if (nx < -1.14 || nx > 1.14 || ny < -1.18 || ny > 1.18) continue;
      var tw;
      if (mode === 0) tw = 1.0 + 0.24 * Math.sin(time * (0.7 + motion * 1.25) + phase * TAU);
      else if (mode === 1) {
        var flow = 0.5 + 0.5 * Math.sin(phase * 18.8496 - time * 2.25);
        tw = 0.68 + 0.38 * Math.pow(flow, 2.4);
      } else if (mode === 2) tw = 0.64 + 0.44 * Math.pow(0.5 + 0.5 * Math.sin(time * (0.9 + motion * 0.7) + phase * TAU), 1.8);
      else if (mode === 3) tw = 0.88 + 0.16 * Math.sin(time * (1.5 + motion * 1.4) + phase * TAU);
      else if (mode === 4) tw = 1;
      else tw = 0.74 + 0.34 * Math.sin(time * (0.5 + motion * 1.1) + phase * TAU);
      var depthFade = 0.66 + 0.34 * (1 - smoothstep(4.5, 13.0, depth));
      var alpha = a * tw * (mode >= 5 ? 0.95 : appear * depthFade) * alphaMul;
      if (alpha < 0.018) continue;
      var cls;
      if (mode === 1) cls = i % 17 === 0 ? 5 : 4;
      else if (mode === 2) cls = i % 5 === 0 ? 6 : 4;
      else if (mode === 3) cls = (i === 0 || i % 7 === 0) ? 5 : 4;
      else if (mode === 4) cls = weatherMotes ? (i % 3 === 0 ? 5 : 4) : classMap[i];
      else cls = classMap[i];
      var pxSize = size * projFactor / depth * sizeMul;
      if (isTopper) pxSize *= (0.55 + 0.45 * appear) * (i === 0 ? 1.35 : 1);
      if (pxSize < 0.8) pxSize = 0.8;
      if (pxSize > 118) pxSize = 118;
      var screenX = (nx * 0.5 + 0.5) * W;
      var screenY = (1 - (ny * 0.5 + 0.5)) * H;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(sprites[cls], screenX - pxSize * 0.5, screenY - pxSize * 0.5, pxSize, pxSize);
    }
    ctx.globalAlpha = 1;
  };

  Canvas2DTreeRenderer.prototype._renderTo = function (ctx, w, h, focusRect, forceGrow) {
    var config = this.config;
    var geometry = this.geometry;
    var framing = TM.computeFraming(focusRect, w, h, this.orbit.zoom, config.tree.scale);
    var camera = TM.buildCamera(this.orbit);
    var time = this.simTime;
    var grow = forceGrow ? 1 : (this.reduced ? clamp((time - this.growStart) / 0.78, 0, 1) : clamp((time - this.growStart) / 3.8, 0, 1));
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    this._drawBackground(ctx, w, h, time);
    ctx.globalCompositeOperation = "lighter";
    var q = this.qualityScale;
    var mobile = this.isMobile;
    var density = (mobile ? 0.56 : 1) * q;
    var o = {
      view: camera.view,
      camRight: camera.right,
      camUp: camera.up,
      aspect: framing.aspect,
      zoom: framing.zoom,
      shiftX: framing.shiftX,
      shiftY: framing.shiftY,
      W: w, H: h, time: time, grow: grow,
      weather: config.scene.weather,
      weatherSpeed: config.scene.speed / 100,
      wind: config.scene.wind / 100
    };
    o.stride = Math.max(1, Math.ceil(geometry.ambient.count * 0.92 * density / 620));
    o.sizeMul = 1.42; o.alphaMul = 0.64;
    this._drawBuffer(ctx, geometry.ambient, this.classes.ambient, 5, o);
    var vortex = config.scene.effect === "vortex" && this.vortexGeometry && this.vortexClasses;
    if (vortex) {
      if (this.vortexGeometry.galaxy) {
        o.stride = Math.max(1, Math.ceil(this.vortexGeometry.galaxy.count / (mobile ? 1300 : 2300)));
        o.sizeMul = 1.55; o.alphaMul = 0.14;
        this._drawBuffer(ctx, this.vortexGeometry.galaxy, this.vortexClasses.galaxy, 5, o);
      }
    } else {
      o.stride = Math.max(1, Math.ceil(geometry.ground.count * 0.92 * density / 640));
      o.sizeMul = 1.46; o.alphaMul = 0.7;
      this._drawBuffer(ctx, geometry.ground, this.classes.ground, 5, o);
    }
    o.stride = Math.max(1, Math.ceil(geometry.tree.count * 0.92 * density / (mobile ? 3400 : 5600)));
    o.sizeMul = 1.38; o.alphaMul = 0.44;
    this._drawBuffer(ctx, geometry.tree, this.classes.tree, 0, o);
    if (config.tree.ribbon) {
      o.stride = 2; o.sizeMul = 1.35; o.alphaMul = 0.68;
      this._drawBuffer(ctx, geometry.ribbon, null, 1, o);
    }
    o.stride = 1; o.sizeMul = 1.7; o.alphaMul = 0.74;
    this._drawBuffer(ctx, geometry.lights, null, 2, o);
    o.sizeMul = 1.55; o.alphaMul = 0.68;
    if (config.tree.topper === "star") this._drawBuffer(ctx, geometry.star, null, 3, o);
    else if (config.tree.topper === "heart") this._drawBuffer(ctx, geometry.heart, null, 3, o);
    if (vortex) {
      if (this.vortexGeometry.streams) {
        o.stride = Math.max(1, Math.ceil(this.vortexGeometry.streams.count / (mobile ? 700 : 1300)));
        o.sizeMul = 1.45; o.alphaMul = 0.2;
        this._drawBuffer(ctx, this.vortexGeometry.streams, this.vortexClasses.streams, 5, o);
      }
      if (this.vortexGeometry.sparkles) {
        o.stride = 2; o.sizeMul = 1.7; o.alphaMul = 0.55;
        this._drawBuffer(ctx, this.vortexGeometry.sparkles, this.vortexClasses.sparkles, 5, o);
      }
    }
    if (config.scene.weather !== "none" && config.scene.intensity > 0) {
      var targetSnow = 2000 * (config.scene.intensity / 100) * (mobile ? 0.64 : 1) * q;
      o.stride = Math.max(1, Math.ceil(geometry.snow.count / Math.max(80, targetSnow)));
      o.sizeMul = 1.44; o.alphaMul = 0.64;
      this._drawBuffer(ctx, geometry.snow, this.classes.snow, 4, o);
    }
    ctx.globalCompositeOperation = "source-over";
    var vg = ctx.createRadialGradient(w * 0.5, h * 0.49, Math.min(w, h) * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
    vg.addColorStop(0, "rgba(2,5,11,0)");
    vg.addColorStop(0.72, "rgba(2,5,11,0.2)");
    vg.addColorStop(1, "rgba(2,5,11,0.62)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    return { camera: camera, framing: framing };
  };

  Canvas2DTreeRenderer.prototype.snapshot = function (width, height, focusRect) {
    this._ensureResources();
    var w = Math.max(2, Math.round(width));
    var h = Math.max(2, Math.round(height));
    var out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    var ctx = out.getContext("2d");
    var rect = focusRect || { x: w * 0.07, y: h * 0.035, width: w * 0.86, height: h * 0.61 };
    var info = this._renderTo(ctx, w, h, rect, true);
    var photos = TM.computePhotoScreens(info.camera, info.framing, this.config.photos);
    return { canvas: out, photos: photos, framing: info.framing };
  };

  Canvas2DTreeRenderer.prototype.getPhotoPositions = function () {
    var framing = TM.computeFraming(this.focusRect, this.width, this.height, this.orbit.zoom, this.config.tree.scale);
    var camera = TM.buildCamera(this.orbit);
    return TM.computePhotoScreens(camera, framing, this.config.photos);
  };

  Canvas2DTreeRenderer.prototype.destroy = function () {
    if (this.destroyed) return;
    this.active = false;
    this._stopLoop();
    window.removeEventListener("resize", this._onResize);
    document.removeEventListener("visibilitychange", this._onVisibility);
    if (this._isMobileQuery.removeEventListener) this._isMobileQuery.removeEventListener("change", this._onMobileChange);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    if (this._viewObserver) this._viewObserver.disconnect();
    this.orbit.destroy();
    this.geometryByPreset = {};
    this._bgCacheData = null;
    this.destroyed = true;
  };

  SL.Canvas2DTreeRenderer = Canvas2DTreeRenderer;
})(window);
