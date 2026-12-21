(function (root) {
  "use strict";
  var SL = root.SL = root.SL || {};
  var TAU = Math.PI * 2;

  function noop() {}

  function StoryController(options) {
    this.app = options.app;
    this.root = options.root;
    this.callbacks = Object.assign({
      onTreeEnter: noop,
      onTreeLeave: noop,
      onSceneChange: noop,
      getAccent: function () { return "#f4d79d"; }
    }, options.callbacks || {});
    this.reduced = !!options.reduced;
    this.scene = "seal";
    this.cardOpen = false;
    this.busy = false;
    this.token = 0;
    this.timers = new Set();
    this.transitionRaf = 0;
    this.transition = null;
    this._cacheElements();
    this._bind();
  }

  StoryController.prototype._cacheElements = function () {
    var r = this.root;
    var q = function (sel) { return r.querySelector(sel); };
    this.sealScene = q("#seal-scene");
    this.cardScene = q("#card-scene");
    this.treeUi = q("#tree-ui");
    this.treeCanvas = q("#tree-canvas");
    this.treeFocus = q("#tree-focus");
    this.envelopeBtn = q("#envelope-btn");
    this.openLetterBtn = q("#open-letter-btn");
    this.skipSealBtn = q("#skip-seal-btn");
    this.skipStoryBtn = q("#skip-story-btn");
    this.backSealBtn = q("#back-seal-btn");
    this.book = q("#book");
    this.bookCover = q("#book-cover");
    this.bookInside = q("#book .book-inside");
    this.cardCoverHit = q("#card-cover-hit");
    this.cardPrimaryBtn = q("#card-primary-btn");
    this.cardPrimaryLabel = this.cardPrimaryBtn.querySelector("span");
    this.cardCloseBtn = q("#card-close-btn");
    this.cardStepHint = q("#card-step-hint");
    this.letterMessage = q("#letter-message");
    this.treeTitle = q("#tree-letter-title");
    this.overlay = q("#transition-canvas");
    this.scenes = { seal: this.sealScene, card: this.cardScene, tree: this.treeUi };
  };

  StoryController.prototype._bind = function () {
    var self = this;
    this._onEnvelope = function () { self.openEnvelope(); };
    this._onOpenLetter = function () { self.openEnvelope(); };
    this._onSkip = function () { self.skipToTree({ focus: true }); };
    this._onCardHit = function () { self.openCard(); };
    this._onCardPrimary = function () {
      if (self.scene !== "card" || self.busy) return;
      if (self.cardOpen) self.lightTreeFromCard();
      else self.openCard();
    };
    this._onCardClose = function () { self.closeCard(); };
    this._onBackSeal = function () { self.showSeal({ focus: true }); };
    this._onOverlayKey = function (event) {
      if (event.key === "Escape" && self.busy) {
        event.preventDefault();
        self.skipToTree({ focus: true });
      }
    };
    this.envelopeBtn.addEventListener("click", this._onEnvelope);
    this.openLetterBtn.addEventListener("click", this._onOpenLetter);
    this.skipSealBtn.addEventListener("click", this._onSkip);
    this.skipStoryBtn.addEventListener("click", this._onSkip);
    this.cardCoverHit.addEventListener("click", this._onCardHit);
    this.cardPrimaryBtn.addEventListener("click", this._onCardPrimary);
    this.cardCloseBtn.addEventListener("click", this._onCardClose);
    this.backSealBtn.addEventListener("click", this._onBackSeal);
    document.addEventListener("keydown", this._onOverlayKey);
  };

  StoryController.prototype._later = function (fn, ms) {
    var self = this;
    var id = setTimeout(function () {
      self.timers.delete(id);
      fn();
    }, ms);
    this.timers.add(id);
    return id;
  };

  StoryController.prototype._cancelTimers = function () {
    this.timers.forEach(function (id) { clearTimeout(id); });
    this.timers.clear();
  };

  StoryController.prototype._cancelTransition = function () {
    if (this.transitionRaf) cancelAnimationFrame(this.transitionRaf);
    this.transitionRaf = 0;
    this.transition = null;
    if (this.overlay) {
      this.overlay.hidden = true;
      var ctx = this.overlay.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, this.overlay.width, this.overlay.height);
    }
  };

  StoryController.prototype._cancelAll = function () {
    this._cancelTimers();
    this._cancelTransition();
    this.token++;
    this.busy = false;
  };

  StoryController.prototype.setReducedMotion = function (reduced) {
    this.reduced = !!reduced;
  };

  StoryController.prototype._setScene = function (scene) {
    this.scene = scene;
    this.app.dataset.scene = scene;
    Object.keys(this.scenes).forEach(function (name) {
      this.scenes[name].hidden = name !== scene;
    }, this);
    this.callbacks.onSceneChange(scene);
  };

  StoryController.prototype._focus = function (el) {
    if (!el || typeof el.focus !== "function") return;
    try { el.focus({ preventScroll: true }); } catch (error) { el.focus(); }
  };

  StoryController.prototype._focusSoon = function (el) {
    var self = this;
    this._later(function () { self._focus(el); }, 40);
  };

  StoryController.prototype._syncCardUi = function () {
    var open = this.cardOpen;
    this.cardCloseBtn.hidden = !open;
    this.cardCoverHit.disabled = open;
    if (open) this.cardCoverHit.setAttribute("aria-hidden", "true");
    else this.cardCoverHit.removeAttribute("aria-hidden");
    this.cardPrimaryLabel.textContent = open ? "收下祝福 · 点亮星树" : "展开信笺";
    if (open) {
      this.cardStepHint.textContent = "第 3 封 · 让文字变成一棵发光的树";
    } else {
      this.cardStepHint.textContent = "第 2 封 · 轻触封面，或按回车打开";
    }
  };

  StoryController.prototype._showCard = function (open, focus) {
    this.cardOpen = !!open;
    this.book.dataset.open = open ? "true" : "false";
    this.cardScene.classList.remove("is-dissolving");
    this._setScene("card");
    this._syncCardUi();
    if (focus) {
      this._focusSoon(open ? this.cardPrimaryBtn : this.cardCoverHit);
    }
  };

  StoryController.prototype.boot = function (startScene) {
    this._cancelAll();
    this.sealScene.classList.remove("is-leaving");
    this.cardScene.classList.remove("is-dissolving");
    this.envelopeBtn.classList.remove("is-opening");
    this.envelopeBtn.disabled = false;
    if (startScene === "tree") {
      this.cardOpen = true;
      this.book.dataset.open = "true";
      this._syncCardUi();
      this._setScene("tree");
      this.callbacks.onTreeEnter({ animate: true, origin: "boot", focus: false });
    } else {
      this._showCard(false, false);
      this._setScene("seal");
    }
  };

  StoryController.prototype._resetSealVisual = function () {
    this.envelopeBtn.classList.remove("is-opening");
    this.envelopeBtn.disabled = false;
    this.sealScene.classList.remove("is-leaving");
  };

  StoryController.prototype.openEnvelope = function () {
    if (this.scene !== "seal" || this.busy) return;
    var self = this;
    var token = ++this.token;
    this.busy = true;
    this.envelopeBtn.disabled = true;
    this.envelopeBtn.classList.add("is-opening");
    var leaveAt = this.reduced ? 15 : 820;
    var doneAt = this.reduced ? 80 : 1220;
    this._later(function () {
      if (token !== self.token) return;
      self.sealScene.classList.add("is-leaving");
    }, leaveAt);
    this._later(function () {
      if (token !== self.token) return;
      self._resetSealVisual();
      self.busy = false;
      self._showCard(false, true);
    }, doneAt);
  };

  StoryController.prototype.openCard = function () {
    if (this.scene !== "card" || this.cardOpen || this.busy) return;
    this.cardOpen = true;
    this.book.dataset.open = "true";
    this._syncCardUi();
    this._focusSoon(this.cardPrimaryBtn);
  };

  StoryController.prototype.closeCard = function () {
    if (this.scene !== "card" || !this.cardOpen || this.busy) return;
    this.cardOpen = false;
    this.book.dataset.open = "false";
    this._syncCardUi();
    this._focusSoon(this.cardCoverHit);
  };

  StoryController.prototype.showSeal = function (options) {
    options = options || {};
    var previous = this.scene;
    this._cancelAll();
    if (previous === "tree") this.callbacks.onTreeLeave("seal");
    this._resetSealVisual();
    this.cardOpen = false;
    this.book.dataset.open = "false";
    this.cardScene.classList.remove("is-dissolving");
    this._syncCardUi();
    this._setScene("seal");
    if (options.focus !== false) this._focusSoon(this.openLetterBtn);
  };

  StoryController.prototype._enterTreeNow = function (origin, focus) {
    this._setScene("tree");
    this.callbacks.onTreeEnter({ animate: true, origin: origin });
    if (focus) this._focusSoon(this.treeTitle);
  };

  StoryController.prototype.enterTreeDirect = function (options) {
    options = options || {};
    var previous = this.scene;
    this._cancelAll();
    if (previous === "tree" && this.scene === "tree") return;
    if (previous === "tree") this.callbacks.onTreeLeave("tree");
    this._enterTreeNow(options.origin || "direct", options.focus !== false);
  };

  StoryController.prototype.skipToTree = function (options) {
    options = options || {};
    if (this.scene === "tree") return;
    this._cancelAll();
    this._resetSealVisual();
    this.cardScene.classList.remove("is-dissolving");
    this._enterTreeNow("skip", options.focus !== false);
  };

  StoryController.prototype.reread = function () {
    if (this.scene === "tree") {
      this._cancelAll();
      this.callbacks.onTreeLeave("reread");
      this._showCard(true, true);
    } else if (this.scene === "card" && !this.busy && !this.cardOpen) {
      this.openCard();
    } else if (this.scene === "seal" && !this.busy) {
      this._cancelAll();
      this._resetSealVisual();
      this._showCard(true, true);
    }
  };

  StoryController.prototype._easeInOutCubic = function (t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };

  StoryController.prototype._startCardDissolve = function (startRect) {
    var self = this;
    var accent = this.callbacks.getAccent() || "#f4d79d";
    var overlay = this.overlay;
    var w = window.innerWidth;
    var h = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    overlay.width = Math.max(1, Math.round(w * dpr));
    overlay.height = Math.max(1, Math.round(h * dpr));
    overlay.hidden = false;
    var ctx = overlay.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Reveal the tree scene first so its responsive focus box is measurable.
    this._setScene("tree");
    this.callbacks.onTreeEnter({ animate: true, origin: "card" });
    var focus = this.treeFocus.getBoundingClientRect();
    if (!focus.width || !focus.height) {
      focus = { left: w * 0.36, top: h * 0.09, width: w * 0.58, height: h * 0.8 };
    }
    var palette = [accent, "#fff4dd", "#d4edf3"];
    var count = this.reduced ? 80 : 340;
    var particles = [];
    var rng = SL.TreeMath.makeRng(Math.floor(Date.now() % 900000) + 77);
    var coneBottom = focus.top + focus.height * 0.93;
    var coneTop = focus.top + focus.height * 0.13;
    var coneH = coneBottom - coneTop;
    var midX = focus.left + focus.width * 0.5;
    for (var i = 0; i < count; i++) {
      var color = palette[i % palette.length];
      var sx, sy;
      if (i < count * 0.35) {
        var vertical = rng() < 0.5;
        if (vertical) { sx = startRect.left + rng() * startRect.width; sy = startRect.top + (rng() < 0.5 ? 0 : startRect.height) + (rng() - 0.5) * 14; }
        else { sx = startRect.left + (rng() < 0.5 ? 0 : startRect.width) + (rng() - 0.5) * 14; sy = startRect.top + rng() * startRect.height; }
      } else {
        sx = startRect.left + rng() * startRect.width;
        sy = startRect.top + rng() * startRect.height;
      }
      var t, tx, ty;
      if (i % 11 === 0) {
        var ang = rng() * TAU;
        var rad = Math.pow(rng(), 0.7) * focus.width * 0.092;
        tx = midX + Math.cos(ang) * rad;
        ty = (coneTop + focus.height * 0.02) + Math.sin(ang) * rad;
      } else {
        t = Math.pow(rng(), 0.78);
        var y = coneBottom - t * coneH * 0.92;
        var half = focus.width * 0.3 * Math.pow(1 - t, 0.88) + 5;
        tx = midX + (rng() * 2 - 1) * half;
        ty = y;
      }
      particles.push({
        sx: sx, sy: sy, tx: tx, ty: ty,
        color: color,
        size: 1.1 + rng() * 2.6,
        delay: rng() * 0.27,
        phase: rng(),
        sway: 28 + rng() * 100,
        star: i % 11 === 0
      });
    }
    var startTime = performance.now();
    var duration = 1120;
    this.transition = { particles: particles, ctx: ctx, w: w, h: h };
    function frame(now) {
      if (!self.transition) return;
      var elapsed = now - startTime;
      var u = Math.min(1, elapsed / duration);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (var j = 0; j < particles.length; j++) {
        var p = particles[j];
        var local = Math.max(0, Math.min(1, (u - p.delay) / (1 - p.delay)));
        var e = self._easeInOutCubic(local);
        var dx = p.tx - p.sx;
        var dy = p.ty - p.sy;
        var len = Math.hypot(dx, dy) || 1;
        var perpX = -dy / len;
        var perpY = dx / len;
        var arc = Math.sin(e * Math.PI) * p.sway * (0.55 + 0.45 * Math.sin(p.phase * TAU + e * 4.1));
        var x = p.sx + dx * e + perpX * arc;
        var y = p.sy + dy * e + perpY * arc - Math.sin(e * Math.PI) * 22;
        var fade = Math.sin(Math.min(1, local * 1.02) * Math.PI);
        var alpha = Math.min(1, (0.1 + fade * 0.95)) * Math.min(1, (1 - u) * 9);
        if (local >= 1) alpha *= Math.max(0, 1 - (u - 0.9) * 10);
        if (alpha <= 0.01) continue;
        var e2 = Math.max(0, e - 0.045);
        var arc2 = Math.sin(e2 * Math.PI) * p.sway * (0.55 + 0.45 * Math.sin(p.phase * TAU + e2 * 4.1));
        var px = p.sx + dx * e2 + perpX * arc2;
        var py = p.sy + dy * e2 + perpY * arc2 - Math.sin(e2 * Math.PI) * 22;
        ctx.globalAlpha = Math.min(1, alpha * 0.34);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(0.7, p.size * 0.55);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        var radius = p.size * (p.star ? 1.35 : 1) * (0.64 + 0.5 * Math.sin(local * Math.PI));
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TAU);
        ctx.fill();
        if (p.star) {
          ctx.globalAlpha = alpha * 0.28;
          ctx.beginPath();
          ctx.arc(x, y, radius * 4.2, 0, TAU);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      if (u < 1) {
        self.transitionRaf = requestAnimationFrame(frame);
      } else {
        self.transitionRaf = 0;
        self.transition = null;
        overlay.hidden = true;
        ctx.clearRect(0, 0, w, h);
        self.busy = false;
      }
    }
    this.transitionRaf = requestAnimationFrame(frame);
  };

  StoryController.prototype.lightTreeFromCard = function () {
    if (this.scene !== "card" || !this.cardOpen || this.busy) return;
    var self = this;
    var previousScene = this.scene;
    if (this.reduced) {
      this.busy = true;
      var token = ++this.token;
      this.cardScene.classList.add("is-dissolving");
      this._setScene("tree");
      this.callbacks.onTreeEnter({ animate: true, origin: "card" });
      this._focusSoon(this.treeTitle);
      this._later(function () {
        if (token !== self.token) return;
        self.cardScene.classList.remove("is-dissolving");
        self.busy = false;
      }, 80);
      return;
    }
    var rect = this.bookInside.getBoundingClientRect();
    if (!rect.width || !rect.height) rect = this.book.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      this.skipToTree({ focus: true });
      return;
    }
    var token2 = ++this.token;
    this.busy = true;
    this._startCardDissolve(rect);
    this._focusSoon(this.treeTitle);
    this.cardScene.classList.remove("is-dissolving");
    // The transition frame loop clears busy at completion.
  };

  StoryController.prototype.destroy = function () {
    this._cancelAll();
    this.envelopeBtn.removeEventListener("click", this._onEnvelope);
    this.openLetterBtn.removeEventListener("click", this._onOpenLetter);
    this.skipSealBtn.removeEventListener("click", this._onSkip);
    this.skipStoryBtn.removeEventListener("click", this._onSkip);
    this.cardCoverHit.removeEventListener("click", this._onCardHit);
    this.cardPrimaryBtn.removeEventListener("click", this._onCardPrimary);
    this.cardCloseBtn.removeEventListener("click", this._onCardClose);
    this.backSealBtn.removeEventListener("click", this._onBackSeal);
    document.removeEventListener("keydown", this._onOverlayKey);
  };

  SL.StoryController = StoryController;
})(window);
