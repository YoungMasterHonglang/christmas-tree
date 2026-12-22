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
      var vortex = TM.generateVortexGeometry(request.seed);
      for (var vname in vortex) {
        if (!Object.prototype.hasOwnProperty.call(vortex, vname)) continue;
        var vb = vortex[vname];
        if (vb && vb.data && transfer.indexOf(vb.data.buffer) < 0) transfer.push(vb.data.buffer);
      }
      var crystal = TM.generateCrystalGeometry(request.seed);
      for (var cname in crystal) {
        if (!Object.prototype.hasOwnProperty.call(crystal, cname)) continue;
        var cb = crystal[cname];
        if (cb && cb.data && transfer.indexOf(cb.data.buffer) < 0) transfer.push(cb.data.buffer);
      }
      root.postMessage({ id: request.id, seed: request.seed, presets: presets, vortex: vortex, crystal: crystal }, transfer);
    } catch (error) {
      root.postMessage({ id: request.id, seed: request.seed, error: String(error && error.message || error) });
    }
  };
})(self);
