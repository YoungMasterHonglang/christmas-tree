(function (root) {
  "use strict";
  root.onmessage = function (event) {
    var request = event.data || {};
    if (!request.id || !request.seed) return;
    try {
      var TM = root.SL.TreeMath;
      var presets = {};
      var transfer = [];
      TM.GEOMETRY_PRESETS.forEach(function (preset) {
        var geo = TM.generateGeometry(request.seed, preset);
        presets[preset] = geo;
        for (var name in geo) {
          if (!Object.prototype.hasOwnProperty.call(geo, name)) continue;
          var buffer = geo[name];
          if (!buffer || !buffer.data) continue;
          var arrayBuffer = buffer.data.buffer;
          if (transfer.indexOf(arrayBuffer) < 0) transfer.push(arrayBuffer);
        }
      });
      root.postMessage({ id: request.id, seed: request.seed, presets: presets }, transfer);
    } catch (error) {
      root.postMessage({ id: request.id, seed: request.seed, error: String(error && error.message || error) });
    }
  };
})(self);
