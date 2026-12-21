(function (root) {
  "use strict";
  var SL = root.SL = root.SL || {};
  var TABS = ["letter", "tree", "scene", "photos"];

  function EditorController(app) {
    this.app = app;
    this.root = app.root;
    this.panel = this.root.querySelector("#editor-panel");
    this.editBtn = this.root.querySelector("#edit-btn");
    this.editBtnLabel = this.root.querySelector("#edit-btn-label");
    this.closeBtn = this.root.querySelector("#editor-close-btn");
    this.tabs = Array.from(this.panel.querySelectorAll("[data-tab]"));
    this.panels = Array.from(this.panel.querySelectorAll(".tab-panel"));
    this.controls = Array.from(this.panel.querySelectorAll("[data-config]"));
    this.tabButtons = {};
    this.tabPanels = {};
    var self = this;
    this.tabs.forEach(function (tab) {
      self.tabButtons[tab.dataset.tab] = tab;
    });
    this.panels.forEach(function (panel) {
      self.tabPanels[panel.id.replace("panel-", "")] = panel;
    });
    this.photoList = this.panel.querySelector("#photo-list");
    this.photoEmpty = this.panel.querySelector("#photo-empty");
    this.photoCount = this.panel.querySelector("#photo-count");
    this.photoInput = this.panel.querySelector("#photo-input");
    this.photoError = this.panel.querySelector("#photo-error");
    this.messageCount = this.panel.querySelector("#message-count");
    this.resetBtn = this.panel.querySelector("#reset-btn");
    this.addPhotoBtn = this.panel.querySelector("#add-photo-btn");
    this.photoItemTemplate = this.root.querySelector("#photo-item-template");
    this.resetTimer = 0;
    this._bind();
  }

  EditorController.prototype._bind = function () {
    var self = this;
    this.editBtn.addEventListener("click", function () { self.toggle(); });
    this.closeBtn.addEventListener("click", function () { self.close({ restoreFocus: true }); });
    this.panel.addEventListener("input", function (event) { self._onInput(event); });
    this.panel.addEventListener("change", function (event) {
      if (event.target === self.photoInput) {
        var files = Array.from(event.target.files || []);
        event.target.value = "";
        self.clearPhotoError();
        self.app.addPhotos(files);
      }
    });
    this.panel.addEventListener("click", function (event) {
      var target = event.target.closest("button");
      if (!target || !self.panel.contains(target)) return;
      if (target.dataset.tab) {
        self.selectTab(target.dataset.tab, true);
      } else if (target.dataset.set) {
        self.app.changeField(target.dataset.set, target.dataset.value, { source: "choice" });
      } else if (target.dataset.musicChoice) {
        self.app.setMusicChoice(target.dataset.musicChoice);
      } else if (target.dataset.preset) {
        self.app.applyPreset(target.dataset.preset);
      } else if (target.dataset.coverChoice) {
        self.app.changeField("letter.cover", target.dataset.coverChoice, { source: "choice" });
      } else if (target.id === "add-photo-btn") {
        self.clearPhotoError();
        self.photoInput.click();
      } else if (target.dataset.photoAction) {
        self._onPhotoAction(target);
      } else if (target.id === "reset-btn") {
        self._onReset();
      }
    });
    this.tabs.forEach(function (tab, index) {
      tab.addEventListener("keydown", function (event) {
        var dir = event.key === "ArrowRight" ? 1 : (event.key === "ArrowLeft" ? -1 : 0);
        if (!dir) return;
        event.preventDefault();
        var next = self.tabs[(index + dir + self.tabs.length) % self.tabs.length];
        self.selectTab(next.dataset.tab, true);
      });
    });
    this.photoList.addEventListener("input", function (event) {
      var input = event.target.closest("input[data-photo-caption]");
      if (!input) return;
      var item = input.closest(".photo-item");
      if (item) self.app.setPhotoCaption(item.dataset.photoId, input.value);
    });
    this.panel.addEventListener("keydown", function (event) {
      if (event.key !== "Tab") return;
      self._trapFocus(event);
    });
  };

  EditorController.prototype.clearPhotoError = function () {
    this.photoError.textContent = "";
  };

  EditorController.prototype.setPhotoError = function (message) {
    this.photoError.textContent = message || "";
  };

  EditorController.prototype._trapFocus = function (event) {
    var selector = 'button:not([disabled]):not([hidden]), input:not([disabled]):not([hidden]):not([type="hidden"]), textarea:not([disabled]):not([hidden]), [tabindex]:not([tabindex="-1"]):not([hidden])';
    var items = Array.from(this.panel.querySelectorAll(selector)).filter(function (el) {
      return !el.closest("[hidden]") && el.getClientRects().length > 0;
    });
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  EditorController.prototype.selectTab = function (name, focus) {
    if (TABS.indexOf(name) < 0) return;
    var self = this;
    TABS.forEach(function (id) {
      var selected = id === name;
      var tab = self.tabButtons[id];
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
      if (self.tabPanels[id]) self.tabPanels[id].hidden = !selected;
    });
    if (focus) this.tabButtons[name].focus({ preventScroll: true });
  };

  EditorController.prototype.open = function (tab) {
    if (this.app.mode === "gift") return;
    if (tab) this.selectTab(tab, false);
    this.syncControls();
    this.lastFocus = document.activeElement;
    this.app.app.dataset.editorOpen = "true";
    this.panel.inert = false;
    this.panel.setAttribute("aria-hidden", "false");
    this.editBtn.setAttribute("aria-expanded", "true");
    this.editBtnLabel.textContent = "收起编辑";
    this.app.onEditorToggle(true);
    var self = this;
    setTimeout(function () {
      if (self.app.app.dataset.editorOpen !== "true") return;
      var selected = self.tabs.find(function (t) { return t.getAttribute("aria-selected") === "true"; });
      (selected || self.closeBtn).focus({ preventScroll: true });
    }, 90);
  };

  EditorController.prototype.close = function (options) {
    options = options || {};
    if (this.app.app.dataset.editorOpen !== "true") return;
    this.app.app.dataset.editorOpen = "false";
    this.panel.inert = true;
    this.panel.setAttribute("aria-hidden", "true");
    this.editBtn.setAttribute("aria-expanded", "false");
    this.editBtnLabel.textContent = "编辑来信";
    this.app.onEditorToggle(false);
    if (options.restoreFocus !== false) {
      var self = this;
      setTimeout(function () {
        if (self.app.app.dataset.editorOpen === "true") return;
        self.editBtn.focus({ preventScroll: true });
      }, 30);
    }
  };

  EditorController.prototype.toggle = function () {
    if (this.app.app.dataset.editorOpen === "true") this.close({ restoreFocus: true });
    else this.open();
  };

  EditorController.prototype._updateRange = function (input) {
    if (!input || input.type !== "range") return;
    var min = Number(input.min);
    var max = Number(input.max);
    var val = Number(input.value);
    var pct = max === min ? 0 : (val - min) / (max - min) * 100;
    input.style.setProperty("--fill", Math.max(0, Math.min(100, pct)) + "%");
  };

  EditorController.prototype._updateOutput = function (path) {
    var output = this.panel.querySelector('[data-output="' + path + '"]');
    if (!output) return;
    var input = this.panel.querySelector('[data-config="' + path + '"]');
    var value = SL.getPath(this.app.config, path);
    output.textContent = String(value) + (input && input.dataset.unit ? input.dataset.unit : "");
  };

  EditorController.prototype._onInput = function (event) {
    var el = event.target.closest("[data-config]");
    if (!el || !this.panel.contains(el)) return;
    var path = el.dataset.config;
    var value;
    if (el.type === "checkbox") value = el.checked;
    else if (el.type === "range" || el.type === "number") value = Number(el.value);
    else value = el.value;
    if (el.type === "range") {
      this._updateRange(el);
    }
    if (path === "letter.message") {
      this.messageCount.textContent = String(Array.from(el.value).length);
    }
    if (path === "tree.accent") {
      var label = this.panel.querySelector('[data-color-label="tree.accent"]');
      if (label) label.textContent = String(el.value).toUpperCase();
    }
    this.app.changeField(path, value, { source: "control" });
    if (el.type === "range") {
      this._updateOutput(path);
    }
  };

  EditorController.prototype._onPhotoAction = function (button) {
    var item = button.closest(".photo-item");
    if (!item) return;
    var id = item.dataset.photoId;
    var action = button.dataset.photoAction;
    if (action === "remove") this.app.removePhoto(id);
    else if (action === "up") this.app.movePhoto(id, -1);
    else if (action === "down") this.app.movePhoto(id, 1);
  };

  EditorController.prototype._resetResetButton = function () {
    clearTimeout(this.resetTimer);
    this.resetTimer = 0;
    this.resetBtn.dataset.confirm = "false";
    this.resetBtn.textContent = "恢复默认";
  };

  EditorController.prototype._onReset = function () {
    var self = this;
    if (this.resetBtn.dataset.confirm === "true") {
      this._resetResetButton();
      this.app.resetToDefaults();
      this.app.toast("已恢复默认的冬夜来信");
      return;
    }
    this.resetBtn.dataset.confirm = "true";
    this.resetBtn.textContent = "再点一次确认恢复";
    clearTimeout(this.resetTimer);
    this.resetTimer = setTimeout(function () { self._resetResetButton(); }, 3600);
  };

  EditorController.prototype.syncControls = function () {
    var config = this.app.config;
    var self = this;
    this.controls.forEach(function (el) {
      var path = el.dataset.config;
      var value = SL.getPath(config, path);
      if (el.type === "checkbox") {
        el.checked = !!value;
      } else if (el.type === "color") {
        el.value = SL.normalizeHex(value, "#f3cf8b");
      } else {
        el.value = value == null ? "" : String(value);
      }
      if (el.type === "range") {
        self._updateRange(el);
        self._updateOutput(path);
      }
    });
    this.panel.querySelectorAll("[data-output]").forEach(function (out) {
      self._updateOutput(out.dataset.output);
    });
    this.panel.querySelectorAll("[data-color-label]").forEach(function (label) {
      var path = label.dataset.colorLabel;
      label.textContent = String(SL.getPath(config, path) || "").toUpperCase();
    });
    if (this.messageCount) {
      this.messageCount.textContent = String(Array.from(config.letter.message).length);
    }
    this.panel.querySelectorAll("[data-set]").forEach(function (button) {
      var selected = SL.getPath(config, button.dataset.set) === button.dataset.value;
      button.setAttribute("aria-pressed", selected ? "true" : "false");
    });
    this.panel.querySelectorAll("[data-preset]").forEach(function (button) {
      button.setAttribute("aria-pressed", config.scene.preset === button.dataset.preset ? "true" : "false");
    });
    this.panel.querySelectorAll("[data-cover-choice]").forEach(function (button) {
      button.setAttribute("aria-pressed", config.letter.cover === button.dataset.coverChoice ? "true" : "false");
    });
    this.panel.querySelectorAll("[data-music-choice]").forEach(function (button) {
      var choice = button.dataset.musicChoice;
      var selected = choice === "mute"
        ? !config.audio.enabled
        : (config.audio.enabled && config.audio.track === choice);
      button.setAttribute("aria-pressed", selected ? "true" : "false");
    });
    this.syncPhotos();
  };

  EditorController.prototype.syncPhotos = function () {
    var photos = this.app.config.photos || [];
    this.photoList.textContent = "";
    var self = this;
    this.photoCount.textContent = photos.length + " / " + SL.MAX_PHOTOS;
    this.photoEmpty.hidden = photos.length > 0;
    this.addPhotoBtn.disabled = photos.length >= SL.MAX_PHOTOS;
    photos.forEach(function (photo, index) {
      var fragment = self.photoItemTemplate.content.cloneNode(true);
      var item = fragment.querySelector(".photo-item");
      item.dataset.photoId = photo.id;
      var img = fragment.querySelector(".photo-thumb img");
      img.src = photo.dataUrl;
      img.alt = "第 " + (index + 1) + " 张照片";
      var input = fragment.querySelector("input");
      input.dataset.photoCaption = "true";
      input.value = photo.caption || "";
      input.setAttribute("aria-label", "第 " + (index + 1) + " 张照片的小字");
      var up = fragment.querySelector('[data-photo-action="up"]');
      var down = fragment.querySelector('[data-photo-action="down"]');
      if (index === 0) up.disabled = true;
      if (index === photos.length - 1) down.disabled = true;
      self.photoList.appendChild(fragment);
    });
  };

  EditorController.prototype.destroy = function () {
    clearTimeout(this.resetTimer);
  };

  SL.EditorController = EditorController;
})(window);
