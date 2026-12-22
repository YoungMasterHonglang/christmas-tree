(function (root) {
  "use strict";
  var SL = root.SL;
  var doc = root.document;

  function noop() {}

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes)) return "";
    if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + " MB";
    return Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  function decodeImageFile(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        resolve({
          source: img,
          width: img.naturalWidth,
          height: img.naturalHeight,
          cleanup: function () { URL.revokeObjectURL(url); }
        });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("无法读取图片"));
      };
      img.src = url;
    });
  }

  async function preparePhoto(file) {
    if (!file || !/^image\/(?:jpeg|png|webp)$/i.test(file.type || "")) {
      throw new Error("不是支持的图片格式");
    }
    if (file.size > 20 * 1024 * 1024) throw new Error("图片超过 20 MB");
    var source = null;
    var width = 0;
    var height = 0;
    var cleanup = noop;
    try {
      if (typeof createImageBitmap === "function") {
        var bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
        source = bitmap;
        width = bitmap.width;
        height = bitmap.height;
        cleanup = function () { try { bitmap.close(); } catch (error) { /* noop */ } };
      }
    } catch (error) {
      source = null;
    }
    if (!source) {
      var decoded = await decodeImageFile(file);
      source = decoded.source;
      width = decoded.width;
      height = decoded.height;
      cleanup = decoded.cleanup;
    }
    try {
      if (!width || !height || !Number.isFinite(width) || !Number.isFinite(height)) {
        throw new Error("图片尺寸无效");
      }
      var size = 720;
      var canvas = doc.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      var ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("浏览器无法处理图片");
      ctx.fillStyle = "#0c1623";
      ctx.fillRect(0, 0, size, size);
      var side = Math.min(width, height);
      ctx.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, size, size);
      var dataUrl = canvas.toDataURL("image/jpeg", 0.84);
      if (!/^data:image\/jpeg;base64,/.test(dataUrl)) throw new Error("图片压缩失败");
      if (dataUrl.length > SL.LIMITS.dataUrlLength) throw new Error("图片内容过大");
      return dataUrl;
    } finally {
      cleanup();
    }
  }

  function WinterStarApp() {
    var self = this;
    this._toastTimer = 0;
    this._draftTimer = 0;
    this._focusRaf = 0;
    this._exporting = false;
    this._photoBusy = false;
    this._photoSignature = "";
    this.photoPins = [];
    this.photoPinById = new Map();
    this.fallbackUsed = false;
    this._swappingRenderer = false;
    this.renderer = null;
    this.provider = null;
    this._geometryPayload = null;
    this._geometrySeed = 0;
    this._graphicsStarted = false;
    this._graphicsReady = false;
    this._graphicsPromise = null;
    this._pendingTreeEnter = false;
    this._fallbackToastShown = false;

    var host = doc.getElementById("app-root");
    var template = doc.getElementById("app-shell-template");
    host.textContent = "";
    host.appendChild(template.content.cloneNode(true));
    this.root = host;
    this.app = host.querySelector("#app");

    var boot = root.__STARLETTER_BOOT__ || null;
    this.boot = boot;
    this.mode = boot && ["main", "gift", "editable"].indexOf(boot.mode) >= 0 ? boot.mode : "main";
    this.app.dataset.mode = this.mode;

    if ((this.mode === "gift" || this.mode === "editable") && boot && boot.config) {
      this.config = SL.normalizeConfig(boot.config);
    } else if (this.mode === "main") {
      this.config = SL.storage.loadDraft() || SL.getDefaults();
    } else {
      this.config = SL.getDefaults();
    }

    this.reducedQuery = root.matchMedia("(prefers-reduced-motion: reduce)");
    this.reduced = this.reducedQuery.matches;
    this.paused = false;
    this.force2d = new URLSearchParams(root.location.search).get("renderer") === "2d";
    this.workerUrl = (boot && boot.workerUrl) || null;
    this.runtimeUrl = (boot && boot.runtimeUrl) || null;
    var inlineWorker = doc.getElementById("geometry-worker-inline");
    this.inlineWorkerSource = inlineWorker ? inlineWorker.textContent : "";
    this.app.dataset.rendererReady = "false";

    this._cacheRefs();
    this._cacheRefsAfterClone();

    this.editor = new SL.EditorController(this);
    this.audio = new SL.WinterAudio();
    this.audio.enabled = false;
    this.audio.setVolume(this.config.audio.volume);
    this.audio.setTrack(this.config.audio.track);
    this.audio.setEnabled(this.config.audio.enabled);
    this.applyConfig({ controls: true, initial: true });
    this._bindControls();
    this._bindDialogs();
    this._initStory();
    this._bindGlobal();
    this._initObservers();
    this._setSaveState(this.mode === "main" ? "修改会自动保存在此浏览器" : "修改会随下次导出写入文件");
    this._startBootScene();
    this._scheduleGraphicsInit();
  }

  WinterStarApp.prototype._cacheRefs = function () {
    this.templateFocus = null;
  };

  WinterStarApp.prototype._cacheRefsAfterClone = function () {
    var r = this.root;
    var q = function (sel) { return r.querySelector(sel); };
    this.topbar = q(".topbar");
    this.brandBtn = q("#brand-btn");
    this.pauseBtn = q("#pause-btn");
    this.pauseLabel = q("#pause-btn .btn-label");
    this.soundBtn = q("#sound-btn");
    this.soundLabel = q("#sound-btn .btn-label");
    this.replayBtn = q("#replay-btn");
    this.cleanBtn = q("#clean-btn");
    this.rereadBtn = q("#reread-btn");
    this.editBtn = q("#edit-btn");
    this.saveBtn = q("#save-btn");
    this.dock = q(".dock");
    this.dockCaption = q("#dock-caption");
    this.treeUi = q("#tree-ui");
    this.treeFocus = q("#tree-focus");
    this.treeCanvas = q("#tree-canvas");
    this.photoLayer = q("#tree-photo-layer");
    this.photoPinTemplate = q("#photo-pin-template");
    this.letterOverlay = q("#letter-overlay");
    this.treeHint = q("#tree-hint");
    this.rendererNote = q("#renderer-note");
    this.cleanRestore = q("#clean-restore");
    this.transitionCanvas = q("#transition-canvas");
    this.toastEl = q("#toast");
    this.saveDialog = q("#save-dialog");
    this.saveTitle = q("#save-title");
    this.exportStatus = q("#export-status");
    this.importJsonBtn = q("#import-json-btn");
    this.importInput = q("#import-json-input");
    this.photoDialog = q("#photo-dialog");
    this.lightboxImg = q("#lightbox-img");
    this.lightboxCaption = q("#lightbox-caption");
    this.saveState = q("#save-state");
    this.bookCover = q("#book-cover");
    this.cardScene = q("#card-scene");
    this.tabs = Array.from(r.querySelectorAll(".editor-tab"));
    this.topbarButtons = [this.brandBtn, this.rereadBtn, this.soundBtn, this.pauseBtn, this.replayBtn, this.cleanBtn, q("#skip-story-btn")];
  };

  WinterStarApp.prototype._initStory = function () {
    var self = this;
    this.story = new SL.StoryController({
      app: this.app,
      root: this.root,
      reduced: this.reduced,
      callbacks: {
        onTreeEnter: function (options) { self._onTreeEnter(options); },
        onTreeLeave: function (reason) { self._onTreeLeave(reason); },
        onSceneChange: function (scene) { self._onSceneChange(scene); },
        getAccent: function () { return self.config.tree.accent; }
      }
    });
  };

  WinterStarApp.prototype._bindControls = function () {
    var self = this;
    this.brandBtn.addEventListener("click", function () {
      if (self.story.scene === "tree") self.story.showSeal({ focus: true });
      else if (self.story.scene === "card") self.story.showSeal({ focus: true });
    });
    this.pauseBtn.addEventListener("click", function () { self.setPaused(!self.paused); });
    this.replayBtn.addEventListener("click", function () { self.replayTree(); });
    this.soundBtn.addEventListener("click", function () { self.toggleSound(); });
    this.cleanBtn.addEventListener("click", function () { self._setClean(true, true); });
    this.cleanRestore.addEventListener("click", function () { self._setClean(false, true); });
    this.saveBtn.addEventListener("click", function () { self.openSaveDialog(); });
    this.rereadBtn.addEventListener("click", function () { self.story.reread(); });
  };

  WinterStarApp.prototype._bindDialogs = function () {
    var self = this;
    this.root.querySelectorAll("[data-close-dialog]").forEach(function (button) {
      button.addEventListener("click", function () {
        var dialog = button.closest("dialog");
        if (dialog) dialog.close();
      });
    });
    [this.saveDialog, this.photoDialog].forEach(function (dialog) {
      dialog.addEventListener("click", function (event) {
        if (event.target === dialog) dialog.close();
      });
    });
    this.saveDialog.addEventListener("close", function () {
      if (!self.story || self.story.scene !== "tree") return;
      setTimeout(function () {
        if (!self.saveDialog.open && self.app.dataset.editorOpen !== "true") {
          try { self.saveBtn.focus({ preventScroll: true }); } catch (error) { /* noop */ }
        }
      }, 20);
    });
    this.saveDialog.addEventListener("click", function (event) {
      var button = event.target.closest("[data-export]");
      if (!button || !self.saveDialog.contains(button)) return;
      self._runExport(button.dataset.export);
    });
    this.importJsonBtn.addEventListener("click", function () {
      self.importInput.value = "";
      self.importInput.click();
    });
    this.importInput.addEventListener("change", function () {
      var file = self.importInput.files && self.importInput.files[0];
      self.importInput.value = "";
      if (file) self._importConfigFile(file);
    });
  };

  WinterStarApp.prototype._bindGlobal = function () {
    var self = this;
    doc.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (self.app.dataset.clean === "true") {
        event.preventDefault();
        self._setClean(false, true);
        return;
      }
      if (doc.querySelector("dialog[open]")) return;
      if (self.app.dataset.editorOpen === "true") {
        event.preventDefault();
        self.editor.close({ restoreFocus: true });
      }
    });
    var retryAudio = function () {
      if (self.story && self.story.scene === "tree") self.audio.retry();
    };
    root.addEventListener("pointerdown", retryAudio, true);
    root.addEventListener("keydown", retryAudio, true);
    root.addEventListener("pagehide", function () {
      if (self.mode === "main" && self._draftTimer) {
        clearTimeout(self._draftTimer);
        self._draftTimer = 0;
        SL.storage.saveDraft(self.config);
      }
    });
    if (this.reducedQuery.addEventListener) {
      this.reducedQuery.addEventListener("change", function (event) {
        self.reduced = event.matches;
        if (self.renderer) self.renderer.setReducedMotion(self.reduced);
        if (self.story) self.story.setReducedMotion(self.reduced);
      });
    }
  };

  WinterStarApp.prototype._initObservers = function () {
    var self = this;
    this._focusObserver = new ResizeObserver(function () {
      if (self.story && self.story.scene === "tree") self._updateFocusRect();
    });
    this._focusObserver.observe(this.treeFocus);
    root.addEventListener("resize", function () {
      if (self.story && self.story.scene === "tree") self._updateFocusRectSoon();
    });
  };

  WinterStarApp.prototype._startBootScene = function () {
    var start = this.boot && this.boot.start ? this.boot.start : null;
    if (this.mode === "editable") {
      this.story.boot("tree");
      var self = this;
      setTimeout(function () {
        if (self.app.dataset.editorOpen !== "true") self.editor.open("letter");
      }, 260);
    } else if (this.mode === "gift") {
      this.story.boot("seal");
    } else if (root.location.hash === "#tree" || start === "tree") {
      this.story.boot("tree");
    } else {
      this.story.boot("seal");
    }
  };

  WinterStarApp.prototype._createRenderer = function (force2d) {
    var self = this;
    var options = {
      canvas: this.treeCanvas,
      onPhotos: function (positions) { self._updatePhotoPositions(positions); },
      onFatal: function (error) { self._handleRendererFatal(error); }
    };
    if (!force2d) {
      try {
        return new SL.WebGLTreeRenderer(options);
      } catch (error) {
        if (root.console && console.warn) console.warn("WebGL2 渲染器不可用，切换到 Canvas 2D：", error);
        this.fallbackUsed = true;
      }
    } else {
      this.fallbackUsed = true;
    }
    // A canvas can only own one context kind. Once WebGL has been attempted on it,
    // swap in a pristine element so the Canvas 2D fallback gets a clean backing store.
    var oldCanvas = this.treeCanvas;
    var freshCanvas = oldCanvas.cloneNode(false);
    freshCanvas.removeAttribute("width");
    freshCanvas.removeAttribute("height");
    oldCanvas.parentNode.replaceChild(freshCanvas, oldCanvas);
    this.treeCanvas = freshCanvas;
    if (this.story) this.story.treeCanvas = freshCanvas;
    options.canvas = freshCanvas;
    return new SL.Canvas2DTreeRenderer(options);
  };

  WinterStarApp.prototype._mountRenderer = function (force2d) {
    if (this.renderer) this.renderer.destroy();
    this.renderer = this._createRenderer(force2d);
    this.app.dataset.renderer = this.renderer.kind === "canvas2d" ? "2d" : "webgl2";
    this.renderer.setConfig(this.config, true);
    this.renderer.setReducedMotion(this.reduced);
    this._updateFocusRect();
    this.renderer.setPaused(this.paused);
    if (this.renderer.kind === "canvas2d") {
      this.rendererNote.hidden = false;
      this.rendererNote.textContent = "兼容模式 · 2D 星尘";
    } else {
      this.rendererNote.hidden = true;
      this.rendererNote.textContent = "";
    }
  };

  WinterStarApp.prototype._scheduleGraphicsInit = function () {
    if (this._graphicsStarted) return;
    var self = this;
    var kick = function () { self._initGraphics(); };
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(function () { setTimeout(kick, 0); });
    } else {
      setTimeout(kick, 0);
    }
  };

  WinterStarApp.prototype._initGraphics = function () {
    if (this._graphicsPromise) return this._graphicsPromise;
    this._graphicsStarted = true;
    var self = this;
    this._graphicsPromise = (async function () {
      try {
        self.provider = new SL.GeometryProvider({
          workerUrl: self.workerUrl,
          inlineSource: self.inlineWorkerSource
        });
        var geometryPromise = self.provider.get(self.config.tree.seed);
        if (!self.renderer) self._mountRenderer(self.force2d);
        var presets = await geometryPromise;
        if (self.destroyed) return;
        self._geometryPayload = presets;
        self._geometrySeed = self.config.tree.seed;
        if (self.renderer) self.renderer.setGeometry(presets);
        self._finishGraphicsInit();
      } catch (error) {
        if (root.console) console.error(error);
        self.toast("星树初始化失败，请刷新页面重试", 3200);
      }
    })();
    return this._graphicsPromise;
  };

  WinterStarApp.prototype._finishGraphicsInit = function () {
    this._graphicsReady = true;
    this.app.dataset.rendererReady = "true";
    if (this.renderer) {
      this.renderer.setConfig(this.config, true);
      this.renderer.setReducedMotion(this.reduced);
      this.renderer.setPaused(this.paused);
    }
    if (this.story && this.story.scene === "tree") {
      this._pendingTreeEnter = false;
      this._enterTreeVisualsNow();
    } else {
      this._pendingTreeEnter = false;
    }
    if (this.fallbackUsed && !this._fallbackToastShown) {
      this._fallbackToastShown = true;
      this.toast("已启用 2D 兼容渲染，星树依旧会发光", 3600);
    }
  };

  WinterStarApp.prototype._enterTreeVisualsNow = function () {
    if (!this._graphicsReady || !this.renderer) return;
    this.renderer.setConfig(this.config, true);
    this.renderer.setReducedMotion(this.reduced);
    this.renderer.setPaused(this.paused);
    this._updateFocusRect();
    this._updateFocusRectSoon();
    this.renderer.setActive(true);
    if (!this.paused) this.renderer.replay();
    this._restartTitleIntro();
  };

  WinterStarApp.prototype._reloadGeometry = function (seed) {
    if (!this.provider || !this._graphicsStarted) return;
    var self = this;
    this.provider.get(seed).then(function (presets) {
      if (self.destroyed || self.config.tree.seed !== seed) return;
      self._geometryPayload = presets;
      self._geometrySeed = seed;
      if (self.renderer && self._graphicsReady) {
        self.renderer.setGeometry(presets);
        if (self.story && self.story.scene === "tree" && !self.paused) self.renderer.replay();
      }
    });
  };

  WinterStarApp.prototype._handleRendererFatal = function (error) {
    if (this._swappingRenderer || !this.renderer) return;
    if (root.console && console.warn) console.warn("星树渲染器需要回退：", error);
    this._swappingRenderer = true;
    var wasPaused = this.paused;
    try {
      this.fallbackUsed = true;
      this._mountRenderer(true);
      this.paused = wasPaused;
      if (this._geometryPayload) {
        this.renderer.setGeometry(this._geometryPayload);
        this._graphicsReady = true;
        this._fallbackToastShown = false;
        this._finishGraphicsInit();
      } else {
        this._needsFallbackWhenReady = true;
      }
    } catch (fallbackError) {
      if (root.console) console.error(fallbackError);
      this.toast("当前浏览器无法渲染星树，请更换较新的浏览器");
    } finally {
      this._swappingRenderer = false;
    }
  };

  WinterStarApp.prototype._updateFocusRect = function () {
    if (!this.renderer || !this._graphicsReady || !this.story || this.story.scene !== "tree") return;
    var focus = this.treeFocus.getBoundingClientRect();
    var canvas = this.treeCanvas.getBoundingClientRect();
    if (focus.width < 8 || focus.height < 8) return;
    this.renderer.setFocusRect({
      x: focus.left - canvas.left,
      y: focus.top - canvas.top,
      width: focus.width,
      height: focus.height
    });
  };

  WinterStarApp.prototype._updateFocusRectSoon = function () {
    var self = this;
    if (this._focusRaf) cancelAnimationFrame(this._focusRaf);
    this._focusRaf = requestAnimationFrame(function () {
      self._focusRaf = 0;
      self._updateFocusRect();
    });
  };

  WinterStarApp.prototype.onEditorToggle = function (open) {
    this._updateFocusRect();
    this._updateFocusRectSoon();
  };

  WinterStarApp.prototype._onSceneChange = function (scene) {
    if (scene !== "tree" && this.app.dataset.clean === "true") this._setClean(false, false);
  };

  WinterStarApp.prototype._onTreeEnter = function (options) {
    this._setClean(false, false);
    this.paused = false;
    this._setPausedUi(false);
    this._updateFocusRectSoon();
    this._pendingTreeEnter = true;
    if (this._graphicsReady) {
      this._pendingTreeEnter = false;
      this._enterTreeVisualsNow();
    } else {
      this._scheduleGraphicsInit();
    }
    this.audio.setPaused(false);
    this.audio.setVolume(this.config.audio.volume);
    this.audio.setTrack(this.config.audio.track);
    this.audio.setEnabled(this.config.audio.enabled);
    this.audio.setActive(true);
    this._updateDockCaption();
  };

  WinterStarApp.prototype._onTreeLeave = function (reason) {
    this._pendingTreeEnter = false;
    if (this._graphicsReady && this.renderer) this.renderer.setActive(false);
    this.audio.setActive(false);
    this.audio.setPaused(false);
    this.paused = false;
    this._setPausedUi(false);
    this._setClean(false, false);
    if (this.app.dataset.editorOpen === "true") this.editor.close({ restoreFocus: false });
    if (this.saveDialog.open) this.saveDialog.close();
    if (this.photoDialog.open) this.photoDialog.close();
    this._updateDockCaption();
  };

  WinterStarApp.prototype._setPausedUi = function (paused) {
    this.pauseBtn.setAttribute("aria-pressed", paused ? "true" : "false");
    this.pauseBtn.setAttribute("aria-label", paused ? "继续动画" : "暂停动画");
    this.pauseLabel.textContent = paused ? "继续" : "暂停";
    this._updateDockCaption();
  };

  WinterStarApp.prototype._updateDockCaption = function () {
    if (!this.dockCaption) return;
    var weather = { snow: "落雪", motes: "光尘", none: "静谧" }[this.config.scene.weather] || "落雪";
    var preset = SL.PRESETS[this.config.scene.preset] || SL.PRESETS.frost;
    this.dockCaption.textContent = preset.label + " · " + weather + (this.paused ? " · 已暂停" : "");
  };

  WinterStarApp.prototype._syncSoundUi = function () {
    var enabled = !!this.config.audio.enabled;
    var track = SL.MUSIC_TRACKS[this.config.audio.track] || SL.MUSIC_TRACKS["first-snow"];
    this.soundBtn.setAttribute("aria-pressed", enabled ? "true" : "false");
    this.soundBtn.setAttribute("aria-label", enabled ? "关闭八音盒 · " + track.label : "开启八音盒 · " + track.label);
    this.soundBtn.title = enabled ? "正在播放原创八音盒「" + track.label + "」（点击静音）" : "八音盒已静音 · 当前曲目「" + track.label + "」";
    this.soundLabel.textContent = enabled ? "音乐" : "静音";
  };

  WinterStarApp.prototype._syncAudioEngine = function () {
    if (!this.audio) return;
    this.audio.setVolume(this.config.audio.volume);
    this.audio.setTrack(this.config.audio.track);
    this.audio.setEnabled(this.config.audio.enabled);
  };

  WinterStarApp.prototype.applyConfig = function (options) {
    options = options || {};
    var c = this.config;
    var self = this;
    var setText = function (selector, text) {
      var el = self.root.querySelector(selector);
      if (el && el.textContent !== text) el.textContent = text;
    };
    var recipient = (c.letter.recipient || "").trim() || "你";
    var title = (c.letter.title || "").trim() || "冬夜星信";
    var signature = (c.letter.signature || "").trim();
    var message = c.letter.message || "";
    setText("#tree-letter-to", "给 " + recipient);
    setText("#tree-letter-title", title);
    setText("#tree-letter-message", message);
    setText("#tree-letter-sign", signature || "——");
    setText("#tree-letter-date", c.letter.date || "");
    setText("#letter-to", "致 " + recipient);
    setText("#letter-title", title);
    setText("#letter-message", message || "……");
    setText("#letter-sign", signature);
    setText("#letter-date", c.letter.date || "");
    setText("#cover-recipient", "致 " + recipient);
    setText("#cover-title", title);
    setText("#card-aside-name", recipient);
    this.bookCover.dataset.cover = c.letter.cover;
    this.cardScene.dataset.cover = c.letter.cover;
    this.app.dataset.effect = c.scene.effect;
    this.app.dataset.codePoem = c.scene.codePoem ? "true" : "false";
    setText(".eyebrow-copy", c.scene.effect === "vortex" ? "A GALAXY FOR WINTER · 2026" : "A WISH UNDER THE STARS");
    this.treeLetterMessage = this.root.querySelector("#tree-letter-message");
    this._syncSoundUi();
    this._updateDockCaption();
    if (this.renderer) this.renderer.setConfig(c, true);
    var signatureNow = c.photos.map(function (p) { return p.id + ":" + p.dataUrl.length + ":" + p.dataUrl.slice(-16); }).join("|");
    if (signatureNow !== this._photoSignature) {
      this._rebuildPhotoPins();
    } else {
      this._updatePinMeta();
    }
    if (options.controls !== false && this.editor && this.app.dataset.editorOpen === "true") this.editor.syncControls();
  };

  WinterStarApp.prototype.changeField = function (path, value, options) {
    options = options || {};
    var next = SL.clone(this.config);
    SL.setPath(next, path, value);
    this._commitConfig(next, { source: options.source || "control", path: path });
  };

  WinterStarApp.prototype._commitConfig = function (next, options) {
    options = options || {};
    var previousSeed = this.config.tree.seed;
    var previousEffect = this.config.scene.effect;
    this.config = SL.normalizeConfig(next);
    var needsControls = options.source !== "control" && options.source !== "caption";
    this.applyConfig({ controls: needsControls });
    if (this.config.scene.effect !== previousEffect && this.config.scene.effect === "vortex") this._restartTitleIntro();
    this._syncAudioEngine();
    this._scheduleDraftSave();
    if (this.config.tree.seed !== previousSeed) this._reloadGeometry(this.config.tree.seed);
    if (options.path === "letter.message") {
      var msg = this.root.querySelector("#tree-letter-message");
      if (msg) msg.scrollTop = 0;
    }
  };

  WinterStarApp.prototype.applyPreset = function (id) {
    var preset = SL.PRESETS[id];
    if (!preset) return;
    var next = SL.mergePatch(this.config, preset.patch);
    this._commitConfig(next, { source: "choice", path: "scene.preset" });
  };

  WinterStarApp.prototype.resetToDefaults = function () {
    this._commitConfig(SL.getDefaults(), { source: "choice", path: "reset" });
    if (this.editor) this.editor.clearPhotoError();
    this._syncAudioEngine();
  };

  WinterStarApp.prototype.setMusicChoice = function (choice) {
    var next = SL.clone(this.config);
    if (choice === "mute") {
      next.audio.enabled = false;
    } else if (SL.AUDIO_TRACK_IDS.indexOf(choice) >= 0) {
      next.audio.enabled = true;
      next.audio.track = choice;
    } else {
      return;
    }
    this._commitConfig(next, { source: "choice", path: "audio.choice" });
    this._syncAudioEngine();
    if (this.config.audio.enabled) this.audio.retry();
    var label = SL.MUSIC_TRACKS[this.config.audio.track].label;
    this.toast(this.config.audio.enabled ? "原创八音盒 · " + label : "八音盒已静音");
  };

  WinterStarApp.prototype._scheduleDraftSave = function () {
    var self = this;
    if (this.mode !== "main") {
      this._setSaveState("修改会随下次导出写入文件");
      return;
    }
    if (this._draftTimer) clearTimeout(this._draftTimer);
    this._setSaveState("正在保存…");
    this._draftTimer = setTimeout(function () {
      self._draftTimer = 0;
      var ok = SL.storage.saveDraft(self.config);
      self._setSaveState(ok ? "修改已保存在此浏览器" : "浏览器未允许本地保存，请使用导出", !ok);
    }, 260);
  };

  WinterStarApp.prototype._setSaveState = function (text, isError) {
    if (!this.saveState) return;
    this.saveState.textContent = text;
    this.saveState.style.color = isError ? "var(--danger)" : "";
  };

  WinterStarApp.prototype._updatePinMeta = function () {
    var photos = this.config.photos;
    for (var i = 0; i < this.photoPins.length; i++) {
      var pin = this.photoPins[i];
      var photo = photos[i];
      if (!photo) continue;
      var img = pin.querySelector("img");
      var captionEl = pin.querySelector(".photo-pin-caption");
      var label = photo.caption ? "查看照片：" + photo.caption : "查看第 " + (i + 1) + " 张照片";
      img.alt = photo.caption || "挂在星树上的第 " + (i + 1) + " 张照片";
      captionEl.textContent = photo.caption || "";
      pin.setAttribute("aria-label", label);
      pin.title = photo.caption || "轻触放大照片";
    }
  };

  WinterStarApp.prototype._rebuildPhotoPins = function () {
    var photos = this.config.photos;
    var self = this;
    this.photoLayer.textContent = "";
    this.photoPins = [];
    this.photoPinById = new Map();
    photos.forEach(function (photo, index) {
      var fragment = self.photoPinTemplate.content.cloneNode(true);
      var button = fragment.querySelector(".photo-pin");
      var frame = fragment.querySelector(".photo-pin-frame");
      var img = fragment.querySelector("img");
      var captionEl = fragment.querySelector(".photo-pin-caption");
      button.dataset.photoId = photo.id;
      img.src = photo.dataUrl;
      img.draggable = false;
      var spec = SL.TreeMath.PHOTO_SPECS[index % SL.TreeMath.PHOTO_SPECS.length];
      frame.style.transform = "rotate(" + spec.tilt + "deg)";
      var label = photo.caption ? "查看照片：" + photo.caption : "查看第 " + (index + 1) + " 张照片";
      img.alt = photo.caption || "挂在星树上的第 " + (index + 1) + " 张照片";
      captionEl.textContent = photo.caption || "";
      button.setAttribute("aria-label", label);
      button.title = photo.caption || "轻触放大照片";
      button.addEventListener("click", function () { self.openPhotoDialog(photo.id); });
      self.photoLayer.appendChild(fragment);
      var pin = self.photoLayer.lastElementChild;
      self.photoPins.push(pin);
      self.photoPinById.set(photo.id, pin);
    });
    this._photoSignature = photos.map(function (p) { return p.id + ":" + p.dataUrl.length + ":" + p.dataUrl.slice(-16); }).join("|");
  };

  WinterStarApp.prototype._updatePhotoPositions = function (positions) {
    if (!this.photoPins.length) return;
    var list = positions || [];
    for (var i = 0; i < list.length; i++) {
      var pos = list[i];
      var pin = this.photoPinById.get(pos.id);
      if (!pin) continue;
      pin.style.transform = "translate3d(" + pos.x.toFixed(1) + "px, " + pos.y.toFixed(1) + "px, 0) scale(" + pos.scale.toFixed(3) + ")";
      pin.style.opacity = pos.opacity.toFixed(2);
      pin.style.zIndex = String(20 + Math.round((18 - pos.depth) * 10));
      pin.style.visibility = "visible";
    }
  };

  WinterStarApp.prototype.setPhotoCaption = function (id, value) {
    var next = SL.clone(this.config);
    var photo = next.photos.find(function (p) { return p.id === id; });
    if (!photo) return;
    photo.caption = value;
    this._commitConfig(next, { source: "caption", path: "photos.caption" });
  };

  WinterStarApp.prototype.addPhotos = async function (files) {
    if (this._photoBusy) return;
    var self = this;
    var existing = this.config.photos.length;
    var remaining = SL.MAX_PHOTOS - existing;
    if (!files || !files.length) return;
    this.editor.clearPhotoError();
    if (remaining <= 0) {
      this.editor.setPhotoError("最多只能挂六张照片。可以先移除一张再添加。");
      return;
    }
    var accepted = files.slice(0, remaining);
    var extra = files.length - accepted.length;
    this._photoBusy = true;
    var dataUrls = [];
    var errors = [];
    for (var i = 0; i < accepted.length; i++) {
      try {
        dataUrls.push(await preparePhoto(accepted[i]));
      } catch (error) {
        errors.push(error && error.message ? error.message : "无法读取图片");
      }
    }
    this._photoBusy = false;
    if (dataUrls.length) {
      var next = SL.clone(this.config);
      var stamp = Date.now().toString(36);
      dataUrls.forEach(function (dataUrl, index) {
        next.photos.push({
          id: "p" + stamp + index + Math.random().toString(36).slice(2, 6),
          dataUrl: dataUrl,
          caption: ""
        });
      });
      this._commitConfig(next, { source: "photos", path: "photos.add" });
      this.toast(dataUrls.length + " 张照片已挂上星树");
    }
    var notes = [];
    if (errors.length) notes.push(errors.length + " 张照片无法读取，请换一张 JPG、PNG 或 WebP 图片");
    if (extra > 0) notes.push("最多挂六张，已忽略多出的 " + extra + " 张");
    if (notes.length) this.editor.setPhotoError(notes.join("；") + "。");
  };

  WinterStarApp.prototype.setPhotoError = function (message) {
    this.editor.setPhotoError(message);
  };

  WinterStarApp.prototype.removePhoto = function (id) {
    var index = this.config.photos.findIndex(function (p) { return p.id === id; });
    if (index < 0) return;
    var next = SL.clone(this.config);
    next.photos.splice(index, 1);
    this._commitConfig(next, { source: "photos", path: "photos.remove" });
    this.editor.clearPhotoError();
    this.toast("已取下一张照片");
    var addBtn = this.root.querySelector("#add-photo-btn");
    if (addBtn) addBtn.focus({ preventScroll: true });
  };

  WinterStarApp.prototype.movePhoto = function (id, direction) {
    var index = this.config.photos.findIndex(function (p) { return p.id === id; });
    var target = index + direction;
    if (index < 0 || target < 0 || target >= this.config.photos.length) return;
    var next = SL.clone(this.config);
    var temp = next.photos[index];
    next.photos[index] = next.photos[target];
    next.photos[target] = temp;
    this._commitConfig(next, { source: "photos", path: "photos.move" });
    var action = direction < 0 ? "up" : "down";
    var other = direction < 0 ? "down" : "up";
    var selector = '.photo-item[data-photo-id="' + id + '"] [data-photo-action="' + action + '"]';
    var btn = this.root.querySelector(selector);
    if (btn && btn.disabled) btn = this.root.querySelector('.photo-item[data-photo-id="' + id + '"] [data-photo-action="' + other + '"]');
    if (btn) btn.focus({ preventScroll: true });
  };

  WinterStarApp.prototype.openPhotoDialog = function (id) {
    var photo = this.config.photos.find(function (p) { return p.id === id; });
    if (!photo) return;
    this.lightboxImg.src = photo.dataUrl;
    this.lightboxImg.alt = photo.caption || "挂在星树上的照片";
    this.lightboxCaption.textContent = photo.caption || "冬夜星信 · 这张照片被挂在星树上";
    if (!this.photoDialog.open) this.photoDialog.showModal();
  };

  WinterStarApp.prototype.setPaused = function (paused) {
    if (!this.story || this.story.scene !== "tree") return;
    paused = !!paused;
    if (this.paused === paused) return;
    this.paused = paused;
    if (this._graphicsReady && this.renderer) this.renderer.setPaused(paused);
    this.app.dataset.paused = paused ? "true" : "false";
    this.audio.setPaused(paused);
    this._setPausedUi(paused);
  };

  WinterStarApp.prototype.replayTree = function () {
    if (!this.story || this.story.scene !== "tree" || this._swappingRenderer) return;
    if (this.paused) this.setPaused(false);
    if (this._graphicsReady && this.renderer) this.renderer.replay();
    this._restartTitleIntro();
    this.audio.retry();
  };

  WinterStarApp.prototype._restartTitleIntro = function () {
    var overlay = this.root.querySelector(".letter-overlay");
    if (!overlay) return;
    overlay.style.animation = "none";
    void overlay.offsetWidth;
    overlay.style.animation = "";
    var poem = this.root.querySelector(".code-poem");
    if (poem) {
      poem.classList.remove("is-typing");
      void poem.offsetWidth;
      poem.classList.add("is-typing");
    }
  };

  WinterStarApp.prototype.toggleSound = function () {
    var next = !this.config.audio.enabled;
    this.changeField("audio.enabled", next, { source: "choice" });
    this._syncAudioEngine();
    if (next) this.audio.retry();
    var label = SL.MUSIC_TRACKS[this.config.audio.track].label;
    this.toast(next ? "原创八音盒 · " + label : "八音盒已静音");
  };

  WinterStarApp.prototype._setClean = function (clean, restoreFocus) {
    clean = !!clean;
    if (clean && (!this.story || this.story.scene !== "tree")) return;
    if (clean && this.app.dataset.editorOpen === "true") this.editor.close({ restoreFocus: false });
    this.app.dataset.clean = clean ? "true" : "false";
    this.cleanRestore.hidden = !clean;
    this.cleanRestore.tabIndex = clean ? 0 : -1;
    var inert = clean;
    [this.topbar, this.treeUi, this.dock, this.photoLayer].forEach(function (el) {
      if (!el) return;
      el.inert = inert;
    });
    if (clean) {
      try { this.cleanRestore.focus({ preventScroll: true }); } catch (error) { /* noop */ }
    } else if (restoreFocus && this.story && this.story.scene === "tree") {
      try { this.cleanBtn.focus({ preventScroll: true }); } catch (error) { /* noop */ }
    }
  };

  WinterStarApp.prototype.openSaveDialog = function () {
    this.exportStatus.textContent = "";
    this.exportStatus.classList.remove("is-error");
    this.saveDialog.setAttribute("aria-busy", "false");
    this.saveDialog.querySelectorAll("[data-export]").forEach(function (button) {
      button.disabled = false;
      button.classList.remove("is-busy");
    });
    if (!this.saveDialog.open) this.saveDialog.showModal();
    var first = this.saveDialog.querySelector('[data-export="gift-html"]');
    if (first) {
      setTimeout(function () {
        try { first.focus({ preventScroll: true }); } catch (error) { /* noop */ }
      }, 60);
    }
  };

  WinterStarApp.prototype._runExport = async function (type) {
    if (this._exporting) return;
    var self = this;
    this._exporting = true;
    var buttons = Array.from(this.saveDialog.querySelectorAll("[data-export]"));
    buttons.forEach(function (button) {
      button.disabled = true;
      button.classList.add("is-busy");
    });
    this.saveDialog.setAttribute("aria-busy", "true");
    this.exportStatus.classList.remove("is-error");
    this.exportStatus.textContent = type === "png" ? "正在映出星树并排版海报…" : "正在准备离线文件…";
    await new Promise(function (resolve) { setTimeout(resolve, 60); });
    try {
      var result = await SL.Exporter.exportType(this, type);
      this.exportStatus.textContent = "已生成「" + result.filename + "」 · " + formatBytes(result.bytes) + "。请查看浏览器下载。";
      this.toast("文件已生成，请查看浏览器下载");
    } catch (error) {
      if (root.console) console.error(error);
      this.exportStatus.classList.add("is-error");
      this.exportStatus.textContent = "导出失败：" + (error && error.message ? error.message : "请稍后再试");
    } finally {
      this._exporting = false;
      buttons.forEach(function (button) {
        button.disabled = false;
        button.classList.remove("is-busy");
      });
      this.saveDialog.setAttribute("aria-busy", "false");
    }
  };

  WinterStarApp.prototype._importConfigFile = async function (file) {
    this.exportStatus.classList.remove("is-error");
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      this.exportStatus.classList.add("is-error");
      this.exportStatus.textContent = "导入失败：配置文件超过 12 MB。";
      return;
    }
    try {
      var text = await file.text();
      var parsed = SL.parseConfigJSON(text);
      this._commitConfig(parsed, { source: "choice", path: "import" });
      if (this.saveDialog.open) this.saveDialog.close();
      this.editor.clearPhotoError();
      this.editor.open("letter");
      this.toast("配置已导入，可以继续定制这封来信");
    } catch (error) {
      this.exportStatus.classList.add("is-error");
      this.exportStatus.textContent = "导入失败：" + (error && error.message ? error.message : "请选择有效的配置 JSON 文件");
    }
  };

  WinterStarApp.prototype.toast = function (message, duration) {
    if (!this.toastEl) return;
    clearTimeout(this._toastTimer);
    this.toastEl.textContent = message;
    this.toastEl.classList.add("is-visible");
    var self = this;
    this._toastTimer = setTimeout(function () {
      self.toastEl.classList.remove("is-visible");
    }, duration || 2400);
  };

  WinterStarApp.prototype.destroy = function () {
    clearTimeout(this._toastTimer);
    clearTimeout(this._draftTimer);
    if (this._focusRaf) cancelAnimationFrame(this._focusRaf);
    if (this.story) this.story.destroy();
    if (this.editor) this.editor.destroy();
    if (this.renderer) this.renderer.destroy();
    if (this.audio) this.audio.destroy();
    if (this.provider) this.provider.destroy();
    if (this._focusObserver) this._focusObserver.disconnect();
  };

  function start() {
    try {
      var app = new WinterStarApp();
      root.__winterStar = app;
    } catch (error) {
      if (root.console) console.error(error);
      var host = doc.getElementById("app-root");
      if (host) {
        host.innerHTML = '<div style="padding:40px;color:#f4efe5;font-family:sans-serif">冬夜星信启动时遇到问题。请刷新页面，或更换较新的浏览器再试。</div>';
      }
    }
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start);
  else start();
})(window);
