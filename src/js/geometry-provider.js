(function (root) {
  "use strict";
  var SL = root.SL = root.SL || {};

  function GeometryProvider(options) {
    options = options || {};
    this.workerUrl = options.workerUrl || null;
    this.inlineSource = options.inlineSource || "";
    this.worker = null;
    this.workerFailed = false;
    this.objectUrl = null;
    this.cache = new Map();
    this.pending = new Map();
    this.pendingBySeed = new Map();
    this.sequence = 0;
  }

  GeometryProvider.prototype._createWorker = function () {
    if (this.worker || this.workerFailed) return this.worker;
    var self = this;
    try {
      if (this.workerUrl) {
        this.worker = new Worker(this.workerUrl);
      } else if (this.inlineSource && typeof Blob !== "undefined" && typeof URL !== "undefined" && URL.createObjectURL) {
        this.objectUrl = URL.createObjectURL(new Blob([this.inlineSource], { type: "text/javascript" }));
        this.worker = new Worker(this.objectUrl);
      } else {
        this.workerFailed = true;
        return null;
      }
      this.worker.onmessage = function (event) {
        var data = event.data || {};
        var request = self.pending.get(data.id);
        if (!request) return;
        self.pending.delete(data.id);
        self.pendingBySeed.delete(request.seed);
        if (data.error || !data.presets) {
          self._fallback(request.seed, request.resolve);
          return;
        }
        var payload = { presets: data.presets, vortex: data.vortex || null, crystal: data.crystal || null };
        if (self.cache.size > 3) {
          var oldest = self.cache.keys().next().value;
          self.cache.delete(oldest);
        }
        self.cache.set(request.seed, payload);
        request.resolve(payload);
      };
      this.worker.onerror = function () {
        self.workerFailed = true;
        var pending = Array.from(self.pending.values());
        self.pending.clear();
        self.pendingBySeed.clear();
        if (self.worker) {
          try { self.worker.terminate(); } catch (error) { /* noop */ }
          self.worker = null;
        }
        pending.forEach(function (request) { self._fallback(request.seed, request.resolve); });
      };
    } catch (error) {
      this.workerFailed = true;
      this.worker = null;
    }
    return this.worker;
  };

  GeometryProvider.prototype._fallback = function (seed, resolve) {
    var self = this;
    setTimeout(function () {
      var presets = {};
      var TM = SL.TreeMath;
      TM.GEOMETRY_PRESETS.forEach(function (preset) {
        presets[preset] = TM.generateGeometry(seed, preset);
      });
      var payload = { presets: presets, vortex: TM.generateVortexGeometry(seed), crystal: TM.generateCrystalGeometry(seed) };
      self.cache.set(seed, payload);
      resolve(payload);
    }, 0);
  };

  GeometryProvider.prototype.get = function (seed) {
    var key = seed >>> 0;
    if (this.cache.has(key)) return Promise.resolve(this.cache.get(key));
    if (this.pendingBySeed.has(key)) return this.pendingBySeed.get(key);
    var self = this;
    var promise = new Promise(function (resolve) {
      var worker = self._createWorker();
      if (!worker) {
        self._fallback(key, resolve);
        return;
      }
      var id = ++self.sequence;
      self.pending.set(id, { seed: key, resolve: resolve });
      self.pendingBySeed.set(key, promise);
      try {
        worker.postMessage({ id: id, seed: key });
      } catch (error) {
        self.pending.delete(id);
        self.pendingBySeed.delete(key);
        self.workerFailed = true;
        self._fallback(key, resolve);
      }
    });
    return promise;
  };

  GeometryProvider.prototype.destroy = function () {
    if (this.worker) {
      try { this.worker.terminate(); } catch (error) { /* noop */ }
      this.worker = null;
    }
    if (this.objectUrl) {
      try { URL.revokeObjectURL(this.objectUrl); } catch (error) { /* noop */ }
      this.objectUrl = null;
    }
    this.pending.clear();
    this.pendingBySeed.clear();
  };

  SL.GeometryProvider = GeometryProvider;
})(window);
