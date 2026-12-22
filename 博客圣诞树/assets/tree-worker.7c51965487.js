/* ── tree-common.js ── */
(function (root) {
  "use strict";
  var SL = root.SL = root.SL || {};
  var TAU = Math.PI * 2;
  var FOV_Y = 38 * Math.PI / 180;
  var FOCAL = 1 / Math.tan(FOV_Y / 2);
  var NEAR = 0.1;
  var FAR = 90;
  var BASE_DIST = 6.4;
  var TARGET = [0, 2.72, 0];
  var TOPPER_POS = [0, 5.56, 0];
  var REST_YAW = 0.05;
  var REST_PITCH = 0.075;
  var REST_ZOOM = 1;
  var GEOMETRY_PRESETS = ["frost", "emerald", "berry", "galaxy", "rose"];

  var PALETTES = {
    frost: {
      deep: [0.025, 0.19, 0.29],
      mid: [0.14, 0.48, 0.6],
      tip: [0.68, 0.91, 0.96],
      ground: [0.34, 0.54, 0.68]
    },
    emerald: {
      deep: [0.025, 0.17, 0.105],
      mid: [0.18, 0.46, 0.275],
      tip: [0.76, 0.86, 0.57],
      ground: [0.37, 0.5, 0.36]
    },
    berry: {
      deep: [0.14, 0.055, 0.22],
      mid: [0.44, 0.2, 0.47],
      tip: [0.97, 0.7, 0.84],
      ground: [0.48, 0.31, 0.54]
    },
    galaxy: {
      deep: [0.035, 0.065, 0.23],
      mid: [0.1, 0.36, 0.66],
      tip: [1.0, 0.9, 0.7],
      ground: [0.16, 0.48, 0.7]
    },
    rose: {
      deep: [0.24, 0.035, 0.12],
      mid: [0.76, 0.23, 0.42],
      tip: [1.0, 0.83, 0.9],
      ground: [0.64, 0.24, 0.38]
    }
  };

  var PHOTO_SPECS = [
    { angle: 0.84, t: 0.25, tilt: -4 },
    { angle: 2.30, t: 0.27, tilt: 4 },
    { angle: 0.48, t: 0.46, tilt: 3 },
    { angle: 2.66, t: 0.45, tilt: -5 },
    { angle: 1.57, t: 0.61, tilt: 2 },
    { angle: 1.57, t: 0.145, tilt: -3 }
  ];

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function mix3(a, b, t) {
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }

  function smoothstep(edge0, edge1, x) {
    var t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function easeOutCubic(t) {
    var x = clamp(t, 0, 1);
    return 1 - Math.pow(1 - x, 3);
  }

  function makeRng(seed) {
    var a = (seed >>> 0) || 1225;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function treeRadius(t) {
    return 1.9 * Math.pow(Math.max(0, 1 - t), 0.86) + 0.075;
  }

  function coneRadiusAtY(y) {
    return treeRadius(clamp((y - 0.32) / 4.6, 0, 1));
  }

  function makeWriter(capacity) {
    var data = new Float32Array(capacity * 10);
    var count = 0;
    return {
      add: function (x, y, z, r, g, b, a, size, phase, motion) {
        if (count >= capacity) return;
        var i = count * 10;
        data[i] = x; data[i + 1] = y; data[i + 2] = z;
        data[i + 3] = r; data[i + 4] = g; data[i + 5] = b; data[i + 6] = a;
        data[i + 7] = size; data[i + 8] = phase; data[i + 9] = motion;
        count++;
      },
      finish: function () {
        return { data: data.subarray(0, count * 10), count: count, stride: 10 };
      }
    };
  }

  function buildBranches(rng) {
    var tierCount = 9;
    var perTier = 46;
    var list = [];
    var cumulative = [];
    var sum = 0;
    for (var k = 0; k < tierCount; k++) {
      var t = k / (tierCount - 1);
      var yBase = 0.32 + Math.pow(t, 0.94) * 4.58;
      var R = treeRadius(t);
      var tierOffset = k * 0.69 + rng() * 0.35;
      for (var b = 0; b < perTier; b++) {
        var ang = tierOffset + b * TAU / perTier + (rng() - 0.5) * 0.13;
        var L = R * (0.73 + 0.31 * rng()) + 0.04;
        var branch = {
          ang: ang,
          y: yBase + (rng() - 0.5) * 0.13,
          L: L,
          lift: 0.16 + 0.11 * rng(),
          droop: 0.3 + 0.22 * rng(),
          twist: (rng() - 0.5) * 0.62,
          R: R
        };
        sum += L;
        list.push(branch);
        cumulative.push(sum);
      }
    }
    return { list: list, cumulative: cumulative, total: sum };
  }

  function pickBranch(branches, rng) {
    var target = rng() * branches.total;
    var lo = 0;
    var hi = branches.cumulative.length - 1;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (branches.cumulative[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    return branches.list[lo];
  }

  function generateTree(rng, palette, seed) {
    var count = 28000;
    var w = makeWriter(count);
    var branches = buildBranches(rng);
    var white = [0.93, 0.98, 1.0];
    var accentSpark = [1.0, 0.8, 0.56];
    for (var i = 0; i < count; i++) {
      if (i % 25 === 0) {
        // Frost suspended on the branch canopy catches extra light.
        var tt = Math.pow(rng(), 0.92);
        var yy = 0.42 + tt * 4.45;
        var rr = treeRadius(tt) * (0.45 + 0.57 * rng());
        var aa = rng() * TAU;
        var sparkColor = mix3(palette.tip, white, 0.48 + rng() * 0.4);
        w.add(Math.cos(aa) * rr, yy, Math.sin(aa) * rr,
          sparkColor[0], sparkColor[1], sparkColor[2],
          0.32 + 0.44 * rng(), 0.046 + 0.05 * rng(), rng(), 0.3 + rng() * 0.7);
        continue;
      }
      var br = pickBranch(branches, rng);
      var s = 0.025 + 0.975 * Math.pow(rng(), 0.8);
      var radial = br.L * Math.pow(s, 0.9);
      var ang = br.ang + br.twist * s;
      var y = br.y + br.lift * Math.sin(s * Math.PI * 0.74) - br.droop * s * s * (1.18 - 0.28 * s);
      y += (rng() - 0.5) * 0.05 * (0.3 + s);
      var rOff = (rng() - 0.5) * (0.035 + 0.045 * s);
      var side = (rng() + rng() + rng() - 1.5) * (0.028 + 0.075 * s) * Math.sin(Math.min(1, s * 1.45) * Math.PI * 0.5);
      var ca = Math.cos(ang);
      var sa = Math.sin(ang);
      var x = ca * (radial + rOff) - sa * side;
      var z = sa * (radial + rOff) + ca * side;
      var col = mix3(palette.deep, palette.mid, clamp(0.18 + s * 0.95, 0, 1));
      col = mix3(col, palette.tip, clamp((s - 0.5) / 0.5, 0, 1) * 0.64);
      if (rng() < 0.018) col = mix3(col, accentSpark, 0.62);
      else if (rng() < 0.055) col = mix3(col, white, 0.42);
      var dim = 0.78 + rng() * 0.34;
      var alpha = (0.32 + 0.48 * s) * (0.74 + 0.36 * rng());
      var size = 0.034 + 0.033 * Math.pow(rng(), 1.4) + (s > 0.86 ? 0.012 : 0);
      w.add(x, y, z, col[0] * dim, col[1] * dim, col[2] * dim, alpha, size, rng(), 0.55 + rng() * 0.45);
    }
    return w.finish();
  }

  function generateRibbon(rng) {
    var count = 2500;
    var w = makeWriter(count);
    var turns = 5.8;
    for (var i = 0; i < count; i++) {
      var core = i % 8 !== 0;
      var u = (i + rng()) / count;
      var y = 0.5 + u * 4.18;
      var t = clamp((y - 0.32) / 4.58, 0, 1);
      var R = treeRadius(t) * 1.055;
      var theta = 0.65 + u * turns * TAU + 0.22 * Math.sin(u * 8.2);
      var dr = core ? (rng() - 0.5) * 0.065 : (rng() - 0.5) * 0.36;
      var dy = core ? (rng() - 0.5) * 0.085 : (rng() - 0.5) * 0.3;
      var rr = R + dr;
      var warm = 0.88 + rng() * 0.12;
      var a = core ? 0.66 + rng() * 0.3 : 0.09 + rng() * 0.15;
      var size = core ? 0.036 + 0.036 * Math.pow(rng(), 1.3) : 0.08 + rng() * 0.09;
      w.add(Math.cos(theta) * rr, y + dy, Math.sin(theta) * rr,
        warm, warm * 0.965, warm * 0.9, a, size, u, rng());
    }
    return w.finish();
  }

  function generateLights(rng, palette) {
    var max = 72;
    var w = makeWriter(max);
    var cool = [0.74, 0.9, 1.0];
    var warm = [1.0, 0.94, 0.82];
    for (var i = 0; i < max; i++) {
      // A permutation spreads any prefix (24, 28, … 72 lights) across the full height.
      var slot = (i * 25) % max;
      var u = (slot + 0.5) / max;
      var y = 0.68 + u * 4.08;
      var t = clamp((y - 0.32) / 4.58, 0, 1);
      var R = treeRadius(t) * (0.96 + rng() * 0.075);
      var theta = slot * 2.39996323 + 0.52 + Math.sin(slot * 1.71) * 0.3;
      var col = i % 5 === 0 ? cool : warm;
      var size = 0.135 + rng() * 0.085;
      w.add(Math.cos(theta) * R, y + (rng() - 0.5) * 0.09, Math.sin(theta) * R,
        col[0], col[1], col[2], 0.88 + rng() * 0.11, size, (slot * 0.61803) % 1, 0.45 + rng() * 0.55);
    }
    return w.finish();
  }

  function insidePolygon(x, y, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1];
      var xj = poly[j][0], yj = poly[j][1];
      var hit = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi);
      if (hit) inside = !inside;
    }
    return inside;
  }

  function generateTopperStar(rng) {
    var count = 960;
    var w = makeWriter(count);
    var outer = 0.56;
    var inner = 0.238;
    var poly = [];
    for (var k = 0; k < 10; k++) {
      var a = -Math.PI / 2 + k * Math.PI / 5;
      var rad = k % 2 === 0 ? outer : inner;
      poly.push([Math.cos(a) * rad, Math.sin(a) * rad]);
    }
    w.add(0, 0, 0, 1.0, 0.96, 0.86, 0.95, 0.34, 0.0, 0.8);
    for (var i = 1; i < count; i++) {
      var x, y;
      if (rng() < 0.78) {
        var edge = Math.floor(rng() * 10);
        var next = (edge + 1) % 10;
        var s = rng();
        x = lerp(poly[edge][0], poly[next][0], s) + (rng() - 0.5) * 0.02;
        y = lerp(poly[edge][1], poly[next][1], s) + (rng() - 0.5) * 0.02;
      } else {
        var tries = 0;
        do {
          x = (rng() * 2 - 1) * outer;
          y = (rng() * 2 - 1) * outer;
          tries++;
        } while (!insidePolygon(x, y, poly) && tries < 30);
        if (tries >= 30) { x = 0; y = 0; }
      }
      var light = 0.88 + rng() * 0.12;
      w.add(x, y, (rng() - 0.5) * 0.05, light, light * 0.97, light * 0.9,
        0.55 + rng() * 0.38, 0.022 + 0.022 * rng(), rng(), 0.5 + rng() * 0.5);
    }
    return w.finish();
  }

  function heartPoint(t) {
    var x = 16 * Math.pow(Math.sin(t), 3) / 18;
    var y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 18;
    return [x * 0.98, y * 0.98 + 0.02];
  }

  function generateTopperHeart(rng) {
    var count = 1000;
    var w = makeWriter(count);
    var centerY = -0.09;
    w.add(0, centerY, 0, 1.0, 0.96, 0.86, 0.95, 0.3, 0, 0.75);
    for (var i = 1; i < count; i++) {
      var t = rng() * TAU;
      var p = heartPoint(t);
      var x, y;
      if (rng() < 0.78) {
        var thickness = (rng() - 0.5) * 0.038;
        var n = Math.hypot(p[0], p[1] - centerY) || 1;
        x = p[0] + (p[0] / n) * thickness + (rng() - 0.5) * 0.012;
        y = p[1] + ((p[1] - centerY) / n) * thickness + (rng() - 0.5) * 0.012;
      } else {
        var sc = Math.sqrt(rng());
        x = p[0] * sc;
        y = centerY + (p[1] - centerY) * sc;
      }
      var light = 0.88 + rng() * 0.12;
      w.add(x, y, (rng() - 0.5) * 0.05, light, light * 0.97, light * 0.9,
        0.54 + rng() * 0.38, 0.022 + 0.022 * rng(), rng(), 0.5 + rng() * 0.5);
    }
    return w.finish();
  }

  function generateSnow(rng) {
    var count = 3200;
    var w = makeWriter(count);
    for (var i = 0; i < count; i++) {
      var x = (rng() * 2 - 1) * 6.2;
      var y = -2.2 + rng() * 12.2;
      var z = (rng() * 2 - 1) * 6.2;
      var warm = rng() < 0.1;
      var r = warm ? 1.0 : 0.78 + rng() * 0.14;
      var g = warm ? 0.87 : 0.88 + rng() * 0.08;
      var b = warm ? 0.68 : 0.95 + rng() * 0.05;
      var size = 0.035 + 0.058 * Math.pow(rng(), 1.6);
      w.add(x, y, z, r, g, b, 0.32 + 0.56 * rng(), size, rng(), rng());
    }
    return w.finish();
  }

  function generateGround(rng, palette) {
    var count = 2350;
    var w = makeWriter(count);
    var planeCount = 1350;
    var white = [0.88, 0.95, 1.0];
    for (var i = 0; i < planeCount; i++) {
      var r = 0.42 + 4.7 * Math.pow(rng(), 0.72);
      var ang = rng() * TAU;
      var col = mix3(palette.ground, palette.tip, rng() * 0.44);
      if (rng() < 0.12) col = mix3(col, [1.0, 0.86, 0.62], 0.34);
      var x = Math.cos(ang) * r * 1.14;
      var z = Math.sin(ang) * r * 0.95;
      w.add(x, -0.055 + (rng() - 0.5) * 0.055, z,
        col[0], col[1], col[2], 0.08 + 0.34 * Math.pow(rng(), 1.35),
        0.035 + 0.052 * Math.pow(rng(), 1.6), rng(), rng());
    }
    var reflectionCount = count - planeCount;
    for (var j = 0; j < reflectionCount; j++) {
      var tt = Math.pow(rng(), 0.86);
      var yt = 0.32 + tt * 4.45;
      var rr = treeRadius(tt) * (0.32 + 0.72 * rng());
      var aa = rng() * TAU;
      var c = mix3(palette.mid, palette.tip, rng() * 0.48);
      c = mix3(c, white, 0.08);
      w.add(Math.cos(aa) * rr, -0.1 - yt * 0.19 - rng() * 0.07, Math.sin(aa) * rr,
        c[0], c[1], c[2], 0.055 + 0.17 * rng(),
        0.038 + 0.052 * rng(), rng(), rng());
    }
    return w.finish();
  }

  function generateAmbient(rng, palette) {
    var count = 1800;
    var w = makeWriter(count);
    var white = [0.9, 0.97, 1.0];
    var dustCount = 1100;
    for (var i = 0; i < dustCount; i++) {
      var ang = rng() * TAU;
      var rad = 0.35 + Math.pow(rng(), 0.55) * 4.1;
      var y = 0.25 + Math.pow(rng(), 0.9) * 5.9;
      var c = mix3(palette.tip, white, rng() * 0.55);
      if (rng() < 0.13) c = mix3(c, [1.0, 0.86, 0.62], 0.52);
      w.add(Math.cos(ang) * rad * 1.03, y, Math.sin(ang) * rad * 0.94,
        c[0], c[1], c[2], 0.1 + 0.42 * rng(),
        0.027 + 0.038 * Math.pow(rng(), 1.6), rng(), rng());
    }
    for (var j = dustCount; j < count; j++) {
      var theta = rng() * TAU;
      var cosPhi = rng() * 2 - 1;
      var sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      var radius = 16 + rng() * 15;
      var warm = rng() < 0.22;
      var sc = warm ? [1.0, 0.91, 0.76] : [0.8 + rng() * 0.15, 0.9 + rng() * 0.08, 1.0];
      w.add(sinPhi * Math.cos(theta) * radius, Math.abs(cosPhi) * radius * 0.85 + 0.8, sinPhi * Math.sin(theta) * radius,
        sc[0], sc[1], sc[2], 0.24 + 0.54 * rng(),
        0.075 + 0.075 * rng(), rng(), 0.3 + rng() * 0.7);
    }
    return w.finish();
  }

  function generateGeometry(seed, paletteId) {
    var baseSeed = (seed >>> 0) || 1225;
    var palette = PALETTES[paletteId] || PALETTES.frost;
    return {
      seed: baseSeed,
      paletteId: PALETTES[paletteId] ? paletteId : "frost",
      tree: generateTree(makeRng(baseSeed ^ 0x51f15e), palette, baseSeed),
      ribbon: generateRibbon(makeRng(baseSeed ^ 0xa13c21)),
      lights: generateLights(makeRng(baseSeed ^ 0x10b57a), palette),
      star: generateTopperStar(makeRng(baseSeed ^ 0x57a12b)),
      heart: generateTopperHeart(makeRng(baseSeed ^ 0x4ea27c)),
      snow: generateSnow(makeRng(baseSeed ^ 0x5e0f11)),
      ground: generateGround(makeRng(baseSeed ^ 0x6d0a22), palette),
      ambient: generateAmbient(makeRng(baseSeed ^ 0x7e5e77), palette)
    };
  }

  function generateVortexGeometry(seed) {
    var baseSeed = (seed >>> 0) || 1225;
    var rng = makeRng(baseSeed ^ 0x9a7c31);
    var white = [1.0, 0.95, 0.82];
    var gold = [1.0, 0.77, 0.4];
    var cyan = [0.22, 0.68, 1.0];
    var blue = [0.24, 0.4, 0.95];
    var pink = [1.0, 0.58, 0.78];

    var galaxy = makeWriter(12000);
    for (var i = 0; i < 12000; i++) {
      var r = 0.85 + 3.55 * Math.pow(rng(), 0.82);
      var arm = Math.floor(rng() * 3);
      var angle = arm * TAU / 3 + Math.log(r / 0.85) * 2.25 + (rng() - 0.5) * 0.55;
      var rr = r + (rng() - 0.5) * 0.14;
      var color;
      if (r < 1.65) color = mix3(white, gold, rng() * 0.7);
      else if (r < 2.85) color = mix3(blue, cyan, rng());
      else color = mix3(gold, white, 0.2 + rng() * 0.65);
      if (rng() < 0.12) color = mix3(color, white, 0.55);
      galaxy.add(Math.cos(angle) * rr, 0.03 + rng() * 0.16, Math.sin(angle) * rr * 0.82,
        color[0], color[1], color[2], 0.28 + 0.56 * rng(),
        0.032 + 0.03 * Math.pow(rng(), 1.5) + (r < 1.65 ? 0.018 : 0), rng(), 0.45 + rng() * 0.9);
    }

    var streams = makeWriter(8000);
    for (var j = 0; j < 8000; j++) {
      var lane = j % 5;
      var base = (Math.floor(j / 5) + rng()) / 1600;
      var y = 0.24 + Math.pow(base, 0.92) * 5.3;
      var t = clamp((y - 0.32) / 4.58, 0, 1);
      var radius = treeRadius(t) * 1.05;
      if (base < 0.17) radius += Math.pow(1 - base / 0.17, 1.6) * 2.25;
      var sa = lane * TAU / 5 + base * TAU * 1.35 + (rng() - 0.5) * 0.14;
      var sr = radius + (rng() - 0.5) * 0.16;
      var sc = rng() < 0.46 ? mix3(white, gold, rng() * 0.7) : (rng() < 0.78 ? mix3(cyan, blue, rng() * 0.5) : mix3(pink, white, rng() * 0.55));
      streams.add(Math.cos(sa) * sr, y + (rng() - 0.5) * 0.08, Math.sin(sa) * sr,
        sc[0], sc[1], sc[2], 0.34 + 0.5 * rng(),
        (rng() < 0.055 ? 0.07 : 0.026) + 0.036 * Math.pow(rng(), 1.4), rng(), 0.55 + rng() * 0.75);
    }

    var sparkles = makeWriter(170);
    var sparkPalette = [white, gold, cyan, blue, pink, [0.62, 0.96, 0.86]];
    var heroSizes = [0.56, 0.4, 0.32, 0.28, 0.24, 0.22];
    for (var k = 0; k < 170; k++) {
      var sx, sy, sz, ss;
      if (k < heroSizes.length) {
        sx = (rng() - 0.5) * (k === 0 ? 0.1 : 0.75); sy = 5.56 + (rng() - 0.5) * 0.55; sz = (rng() - 0.5) * 0.25; ss = heroSizes[k];
      } else if (rng() < 0.72) {
        var st = 0.14 + rng() * 0.82; sy = 0.6 + st * 4.35;
        var sr2 = treeRadius(st) * (0.7 + 0.3 * rng()); var sa2 = rng() * TAU;
        sx = Math.cos(sa2) * sr2; sz = Math.sin(sa2) * sr2; ss = 0.12 + rng() * 0.18;
      } else {
        var sa3 = rng() * TAU; var sr3 = 1.0 + rng() * 2.5;
        sx = Math.cos(sa3) * sr3; sz = Math.sin(sa3) * sr3 * 0.82; sy = 0.15 + rng() * 0.55; ss = 0.1 + rng() * 0.16;
      }
      var spc = sparkPalette[k % sparkPalette.length];
      sparkles.add(sx, sy, sz, spc[0], spc[1], spc[2], 0.65 + rng() * 0.32, ss, rng(), 0.55 + rng() * 1.5);
    }

    var orbits = makeWriter(720);
    for (var ring = 1; ring <= 3; ring++) {
      for (var q = 0; q < 240; q++) {
        var th = q / 240 * TAU + rng() * 0.04;
        var oc = ring === 1 ? mix3(white, gold, rng() * 0.6) : (ring === 2 ? mix3(cyan, white, rng() * 0.65) : mix3(gold, white, rng() * 0.35));
        orbits.add(Math.cos(th), Math.sin(th), 0, oc[0], oc[1], oc[2],
          0.4 + rng() * 0.38, 0.018 + rng() * 0.02, rng(), ring);
      }
    }
    return { galaxy: galaxy.finish(), streams: streams.finish(), sparkles: sparkles.finish(), orbits: orbits.finish() };
  }

  function generateCrystalGeometry(seed) {
    var baseSeed = (seed >>> 0) || 1225;
    var rng = makeRng(baseSeed ^ 0xc0ffee);
    var white = [1.0, 0.95, 0.98], pink = [1.0, 0.6, 0.8], rose = [1.0, 0.3, 0.6], gold = [1.0, 0.86, 0.72], ice = [0.78, 0.9, 1.0];

    var portal = makeWriter(3200);
    for (var i = 0; i < 3200; i++) {
      var ring = i % 3;
      var a = rng() * TAU;
      var rx = 2.15 + ring * 0.52 + (rng() - 0.5) * 0.14;
      var ry = 0.72 + ring * 0.13;
      var pc = ring === 0 ? mix3(white, gold, rng() * 0.5) : (rng() < 0.6 ? mix3(pink, white, rng() * 0.5) : mix3(rose, pink, rng()));
      portal.add(Math.cos(a) * rx, 2.9 + Math.sin(a) * ry, Math.sin(a) * rx * 0.2 + (rng() - 0.5) * 0.12,
        pc[0], pc[1], pc[2], 0.24 + rng() * 0.6, 0.022 + rng() * 0.042, rng(), 0.6 + rng() * 0.8 + ring * 0.25);
    }

    var gift = makeWriter(920);
    var hx = 0.72, hy = 0.56, hz = 0.64, gy = 0.72;
    for (var j = 0; j < 920; j++) {
      var gx, gy2, gz, gc;
      if (j < 660) {
        var edge = Math.floor(rng() * 12), u = rng(), v = rng() < 0.5 ? -1 : 1;
        var ox = (rng() < 0.5 ? -hx : hx), oy = gy + (rng() < 0.5 ? -hy : hy), oz = v * hz;
        if (edge < 4) { gx = u * 2 * hx - hx; gy2 = gy - hy; gz = v * hz; }
        else if (edge < 8) { gx = (rng() < 0.5 ? -hx : hx); gy2 = gy + u * 2 * hy - hy; gz = v * hz; }
        else { gx = u * 2 * hx - hx; gy2 = gy + (rng() < 0.5 ? -hy : hy); gz = rng() * 2 * hz - hz; }
        gc = rng() < 0.5 ? mix3(white, pink, rng()) : mix3(pink, gold, rng() * 0.5);
      } else if (j < 780) {
        gx = (rng() - 0.5) * 0.28; gy2 = gy + rng() * 2 * hy; gz = hz + 0.01;
        gc = mix3(gold, white, rng() * 0.55);
      } else {
        gx = (rng() - 0.5) * 2 * hx; gy2 = gy + hy; gz = (rng() - 0.5) * 2 * hz;
        gc = mix3(pink, white, rng() * 0.6);
      }
      gift.add(gx, gy2, gz, gc[0], gc[1], gc[2], 0.35 + rng() * 0.5, 0.026 + rng() * 0.028, rng(), rng());
    }

    var crystals = makeWriter(210);
    for (var k = 0; k < 210; k++) {
      var cx, cy, cz, cs, cm, cc;
      if (k < 24) {
        var pa = rng() * TAU, pr = 2.15 + (k % 3) * 0.56;
        cx = Math.cos(pa) * pr; cy = 2.9 + Math.sin(pa) * (0.74 + (k % 3) * 0.13); cz = Math.sin(pa) * pr * 0.22;
        cs = 0.16 + rng() * 0.2; cm = -0.55 - rng() * 0.4;
        cc = rng() < 0.5 ? mix3(white, pink, rng() * 0.7) : mix3(pink, rose, rng() * 0.55);
      } else {
        var t = 0.1 + rng() * 0.88; cy = 0.6 + t * 4.5;
        var rad = treeRadius(t) * (0.5 + rng() * 0.56); var ca = rng() * TAU;
        cx = Math.cos(ca) * rad; cz = Math.sin(ca) * rad; cs = 0.09 + rng() * 0.2; cm = 0.25 + rng() * 0.75;
        var pick = rng();
        cc = pick < 0.4 ? mix3(white, pink, rng() * 0.7) : (pick < 0.7 ? mix3(pink, rose, rng() * 0.8) : (pick < 0.88 ? mix3(gold, white, rng() * 0.5) : mix3(ice, white, rng() * 0.5)));
      }
      crystals.add(cx, cy, cz, cc[0], cc[1], cc[2], 0.7 + rng() * 0.28, cs, rng(), cm);
    }

    var heartHalo = makeWriter(420);
    for (var h = 0; h < 420; h++) {
      if (h < 300) {
        var ht = h / 300 * TAU;
        var hxp = 16 * Math.pow(Math.sin(ht), 3) / 16;
        var hyp = (13 * Math.cos(ht) - 5 * Math.cos(2 * ht) - 2 * Math.cos(3 * ht) - Math.cos(4 * ht)) / 16;
        var hc = rng() < 0.55 ? mix3(pink, white, rng() * 0.65) : mix3(rose, pink, rng() * 0.6);
        heartHalo.add(hxp * 0.95 + (rng() - 0.5) * 0.06, hyp * 0.95 + 0.05 + (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.08,
          hc[0], hc[1], hc[2], 0.4 + rng() * 0.5, 0.026 + rng() * 0.036, rng(), 0);
      } else {
        var oa = rng() * TAU, or = 0.78 + (h % 3) * 0.15;
        var oc = (h % 3) === 0 ? mix3(gold, white, rng() * 0.4) : mix3(pink, white, rng() * 0.65);
        heartHalo.add(Math.cos(oa) * or, Math.sin(oa) * or * 0.46, (rng() - 0.5) * 0.05,
          oc[0], oc[1], oc[2], 0.35 + rng() * 0.4, 0.02 + rng() * 0.026, rng(), 1 + (h % 3));
      }
    }
    var shock = makeWriter(520);
    for (var s = 0; s < 520; s++) {
      var sha = rng() * TAU;
      var sc = rng() < 0.55 ? mix3(white, pink, rng() * 0.6) : (rng() < 0.8 ? mix3(pink, rose, rng() * 0.7) : mix3(gold, white, rng() * 0.6));
      shock.add(Math.cos(sha) * (1.08 + rng() * 0.12), 2.8 + Math.sin(sha) * (0.46 + rng() * 0.04), Math.sin(sha) * 0.55,
        sc[0], sc[1], sc[2], 0.32 + rng() * 0.45, 0.026 + rng() * 0.04, rng(), rng());
    }
    return { portal: portal.finish(), gift: gift.finish(), crystals: crystals.finish(), heartHalo: heartHalo.finish(), shock: shock.finish() };
  }

  function normalize3(v) {
    var len = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / len, v[1] / len, v[2] / len];
  }

  function cross3(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }

  function dot3(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function lookAt(eye, target, up) {
    var zAxis = normalize3([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
    var xAxis = normalize3(cross3(up, zAxis));
    var yAxis = cross3(zAxis, xAxis);
    return new Float32Array([
      xAxis[0], yAxis[0], zAxis[0], 0,
      xAxis[1], yAxis[1], zAxis[1], 0,
      xAxis[2], yAxis[2], zAxis[2], 0,
      -dot3(xAxis, eye), -dot3(yAxis, eye), -dot3(zAxis, eye), 1
    ]);
  }

  function perspective(fovY, aspect, near, far) {
    var f = 1 / Math.tan(fovY / 2);
    var nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function multiply4(a, b) {
    var out = new Float32Array(16);
    for (var col = 0; col < 4; col++) {
      for (var row = 0; row < 4; row++) {
        out[col * 4 + row] =
          a[row] * b[col * 4] +
          a[4 + row] * b[col * 4 + 1] +
          a[8 + row] * b[col * 4 + 2] +
          a[12 + row] * b[col * 4 + 3];
      }
    }
    return out;
  }

  function buildCamera(orbit) {
    var yaw = orbit.yaw;
    var pitch = orbit.pitch;
    var cp = Math.cos(pitch);
    var sp = Math.sin(pitch);
    var eye = [
      TARGET[0] + Math.sin(yaw) * cp * BASE_DIST,
      TARGET[1] + sp * BASE_DIST,
      TARGET[2] + Math.cos(yaw) * cp * BASE_DIST
    ];
    var forward = normalize3([TARGET[0] - eye[0], TARGET[1] - eye[1], TARGET[2] - eye[2]]);
    var right = normalize3(cross3(forward, [0, 1, 0]));
    var up = normalize3(cross3(right, forward));
    var view = lookAt(eye, TARGET, [0, 1, 0]);
    var fov = FOV_Y;
    return {
      eye: eye,
      target: TARGET,
      forward: forward,
      right: right,
      up: up,
      view: view,
      yaw: yaw,
      pitch: pitch,
      dist: BASE_DIST,
      fovY: fov,
      focal: FOCAL
    };
  }

  function computeFraming(focus, width, height, userZoom, treeScalePercent) {
    var safeW = Math.max(1, width);
    var safeH = Math.max(1, height);
    var rect = focus && focus.width > 10 && focus.height > 10 ? focus : {
      x: safeW * 0.32, y: safeH * 0.08, width: safeW * 0.64, height: safeH * 0.82
    };
    var aspect = safeW / safeH;
    var scaleFactor = clamp((treeScalePercent || 104) / 100, 0.75, 1.35);
    var camZoom = clamp(userZoom || 1, 0.6, 1.7) * scaleFactor;
    var zoomH = (rect.height / safeH) * 0.58 * camZoom;
    var zoomW = (rect.width / safeW) * 0.92 * aspect / 0.443 * camZoom;
    var zoom = clamp(Math.min(zoomH, zoomW), 0.18, 2.2);
    var cx = (rect.x + rect.width * 0.5) / safeW;
    // Leave a little extra headroom for star/heart toppers under the top bar.
    var cy = (rect.y + rect.height * 0.535) / safeH;
    return {
      zoom: zoom,
      shiftX: cx * 2 - 1,
      shiftY: 1 - cy * 2,
      focus: rect,
      width: safeW,
      height: safeH,
      aspect: aspect
    };
  }

  function viewTransform(view, x, y, z) {
    return [
      view[0] * x + view[4] * y + view[8] * z + view[12],
      view[1] * x + view[5] * y + view[9] * z + view[13],
      view[2] * x + view[6] * y + view[10] * z + view[14]
    ];
  }

  function projectViewPoint(vp, camera, framing) {
    var depth = -vp[2];
    if (depth <= 0.12) return null;
    var ndcX = (camera.focal / framing.aspect) * vp[0] / depth;
    var ndcY = camera.focal * vp[1] / depth;
    var nx = ndcX * framing.zoom + framing.shiftX;
    var ny = ndcY * framing.zoom + framing.shiftY;
    return {
      x: (nx * 0.5 + 0.5) * framing.width,
      y: (1 - (ny * 0.5 + 0.5)) * framing.height,
      nx: nx,
      ny: ny,
      depth: depth
    };
  }

  function projectPoint(x, y, z, camera, framing) {
    return projectViewPoint(viewTransform(camera.view, x, y, z), camera, framing);
  }

  function pointPixelSize(worldSize, depth, framing, pixelHeight) {
    return worldSize * (pixelHeight * 0.5 * FOCAL * framing.zoom) / Math.max(depth, 0.12);
  }

  function photoWorldPosition(index) {
    var spec = PHOTO_SPECS[index % PHOTO_SPECS.length];
    var y = 0.32 + spec.t * 4.6;
    var R = treeRadius(spec.t) * 0.975;
    return [Math.cos(spec.angle) * R, y + 0.02, Math.sin(spec.angle) * R];
  }

  function computePhotoScreens(camera, framing, photos) {
    var out = [];
    if (!photos || !photos.length) return out;
    var toEye = [camera.eye[0] - TARGET[0], camera.eye[1] - TARGET[1], camera.eye[2] - TARGET[2]];
    for (var i = 0; i < photos.length; i++) {
      var world = photoWorldPosition(i);
      var vp = viewTransform(camera.view, world[0], world[1], world[2]);
      var projected = projectViewPoint(vp, camera, framing);
      if (!projected) continue;
      var fromCenter = [world[0] - TARGET[0], world[1] - TARGET[1], world[2] - TARGET[2]];
      var facing = dot3(fromCenter, toEye) >= -0.05;
      var spec = PHOTO_SPECS[i % PHOTO_SPECS.length];
      var baseScale = clamp(0.82 + (framing.zoom - 0.54) * 0.9, 0.65, 1.13);
      var depthFactor = clamp(6.4 / Math.max(4.8, projected.depth), 0.8, 1.16);
      var scale = baseScale * depthFactor * (facing ? 1 : 0.88);
      out.push({
        id: photos[i].id,
        index: i,
        x: projected.x,
        y: projected.y,
        depth: projected.depth,
        scale: scale,
        opacity: facing ? 1 : 0.42,
        facing: facing,
        tilt: spec.tilt
      });
    }
    return out;
  }

  function topperLocalPoint(index, x, y) {
    var p = [x, y, 0];
    return p;
  }

  function OrbitController(canvas, onChange) {
    this.canvas = canvas;
    this.onChange = typeof onChange === "function" ? onChange : function () {};
    this.yaw = REST_YAW;
    this.pitch = REST_PITCH;
    this.zoom = REST_ZOOM;
    this.targetYaw = REST_YAW;
    this.targetPitch = REST_PITCH;
    this.targetZoom = REST_ZOOM;
    this.enabled = false;
    this.auto = true;
    this.paused = false;
    this.reduced = false;
    this.lastInteract = -100;
    this.pointers = new Map();
    this.pinch = null;
    this.dragOrigin = null;
    this._bind();
  }

  OrbitController.prototype.now = function () {
    return performance.now() / 1000;
  };

  OrbitController.prototype._bind = function () {
    var self = this;
    var canvas = this.canvas;
    this._onPointerDown = function (e) {
      if (!self.enabled) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      self.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { canvas.setPointerCapture(e.pointerId); } catch (error) { /* noop */ }
      self.lastInteract = self.now();
      if (self.pointers.size === 1) {
        self.dragOrigin = { x: e.clientX, y: e.clientY };
        self.pinch = null;
      } else if (self.pointers.size === 2) {
        var pts = Array.from(self.pointers.values());
        self.pinch = {
          startDist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1,
          startZoom: self.targetZoom
        };
      }
    };
    this._onPointerMove = function (e) {
      if (!self.enabled || !self.pointers.has(e.pointerId)) return;
      var prev = self.pointers.get(e.pointerId);
      if (self.pointers.size === 1) {
        var dx = e.clientX - prev.x;
        var dy = e.clientY - prev.y;
        self.targetYaw -= dx * 0.0055;
        self.targetPitch = clamp(self.targetPitch + dy * 0.0032, -0.1, 0.44);
      }
      self.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      self.lastInteract = self.now();
      if (self.pointers.size >= 2 && self.pinch) {
        var pts = Array.from(self.pointers.values());
        var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        self.targetZoom = clamp(self.pinch.startZoom * dist / self.pinch.startDist, 0.82, 1.35);
      }
      self.onChange();
    };
    this._onPointerEnd = function (e) {
      self.pointers.delete(e.pointerId);
      if (self.pointers.size < 2) self.pinch = null;
      try { canvas.releasePointerCapture(e.pointerId); } catch (error) { /* noop */ }
      self.lastInteract = self.now();
    };
    this._onWheel = function (e) {
      if (!self.enabled) return;
      e.preventDefault();
      self.targetZoom = clamp(self.targetZoom * Math.exp(-e.deltaY * 0.0009), 0.82, 1.35);
      self.lastInteract = self.now();
      self.onChange();
    };
    this._onDblClick = function (e) {
      if (!self.enabled) return;
      e.preventDefault();
      self.reset();
    };
    this._onKeyDown = function (e) {
      if (!self.enabled) return;
      var handled = true;
      if (e.key === "ArrowLeft") self.targetYaw -= 0.16;
      else if (e.key === "ArrowRight") self.targetYaw += 0.16;
      else if (e.key === "ArrowUp") self.targetPitch = clamp(self.targetPitch + 0.045, -0.1, 0.44);
      else if (e.key === "ArrowDown") self.targetPitch = clamp(self.targetPitch - 0.045, -0.1, 0.44);
      else if (e.key === "+" || e.key === "=") self.targetZoom = clamp(self.targetZoom * 1.08, 0.82, 1.35);
      else if (e.key === "-" || e.key === "_") self.targetZoom = clamp(self.targetZoom / 1.08, 0.82, 1.35);
      else if (e.key === "Home" || e.key === "0") self.reset();
      else handled = false;
      if (handled) {
        e.preventDefault();
        self.lastInteract = self.now();
        self.onChange();
      }
    };
    this._onContextMenu = function (e) {
      if (self.enabled) e.preventDefault();
    };
    canvas.addEventListener("pointerdown", this._onPointerDown);
    canvas.addEventListener("pointermove", this._onPointerMove);
    canvas.addEventListener("pointerup", this._onPointerEnd);
    canvas.addEventListener("pointercancel", this._onPointerEnd);
    canvas.addEventListener("wheel", this._onWheel, { passive: false });
    canvas.addEventListener("dblclick", this._onDblClick);
    canvas.addEventListener("keydown", this._onKeyDown);
    canvas.addEventListener("contextmenu", this._onContextMenu);
  };

  OrbitController.prototype.setEnabled = function (enabled) {
    this.enabled = !!enabled;
    if (!enabled) {
      this.pointers.clear();
      this.pinch = null;
    } else {
      this.lastInteract = this.now();
    }
  };

  OrbitController.prototype.setAuto = function (auto) {
    this.auto = !!auto;
  };

  OrbitController.prototype.setPaused = function (paused) {
    this.paused = !!paused;
  };

  OrbitController.prototype.setReducedMotion = function (reduced) {
    this.reduced = !!reduced;
  };

  OrbitController.prototype.reset = function (instant) {
    this.targetYaw = REST_YAW;
    this.targetPitch = REST_PITCH;
    var turns = Math.round((this.yaw - REST_YAW) / TAU);
    this.targetYaw = REST_YAW + turns * TAU;
    this.targetZoom = REST_ZOOM;
    if (instant) {
      this.yaw = this.targetYaw;
      this.pitch = this.targetPitch;
      this.zoom = this.targetZoom;
    }
    this.lastInteract = this.now();
    this.onChange();
  };

  OrbitController.prototype.update = function (dt) {
    var elapsed = this.now() - this.lastInteract;
    if (this.auto && !this.reduced && this.enabled && !this.paused && elapsed > 2.7) {
      this.targetYaw += dt * 0.085;
    }
    var k = 1 - Math.exp(-Math.max(0, dt) * 7.5);
    var kz = 1 - Math.exp(-Math.max(0, dt) * 9);
    this.yaw += (this.targetYaw - this.yaw) * k;
    this.pitch += (this.targetPitch - this.pitch) * k;
    this.zoom += (this.targetZoom - this.zoom) * kz;
  };

  OrbitController.prototype.settle = function () {
    this.yaw = this.targetYaw;
    this.pitch = this.targetPitch;
    this.zoom = this.targetZoom;
  };

  OrbitController.prototype.isMoving = function () {
    return Math.abs(this.targetYaw - this.yaw) > 0.0004 ||
      Math.abs(this.targetPitch - this.pitch) > 0.0004 ||
      Math.abs(this.targetZoom - this.zoom) > 0.0006;
  };

  OrbitController.prototype.destroy = function () {
    var canvas = this.canvas;
    canvas.removeEventListener("pointerdown", this._onPointerDown);
    canvas.removeEventListener("pointermove", this._onPointerMove);
    canvas.removeEventListener("pointerup", this._onPointerEnd);
    canvas.removeEventListener("pointercancel", this._onPointerEnd);
    canvas.removeEventListener("wheel", this._onWheel);
    canvas.removeEventListener("dblclick", this._onDblClick);
    canvas.removeEventListener("keydown", this._onKeyDown);
    canvas.removeEventListener("contextmenu", this._onContextMenu);
  };

  SL.TreeMath = {
    TAU: TAU,
    FOV_Y: FOV_Y,
    FOCAL: FOCAL,
    NEAR: NEAR,
    FAR: FAR,
    BASE_DIST: BASE_DIST,
    TARGET: TARGET,
    TOPPER_POS: TOPPER_POS,
    REST_YAW: REST_YAW,
    REST_PITCH: REST_PITCH,
    REST_ZOOM: REST_ZOOM,
    PALETTES: PALETTES,
    PHOTO_SPECS: PHOTO_SPECS,
    GEOMETRY_PRESETS: GEOMETRY_PRESETS,
    clamp: clamp,
    mix3: mix3,
    smoothstep: smoothstep,
    easeOutCubic: easeOutCubic,
    makeRng: makeRng,
    treeRadius: treeRadius,
    coneRadiusAtY: coneRadiusAtY,
    generateGeometry: generateGeometry,
    generateVortexGeometry: generateVortexGeometry,
    generateCrystalGeometry: generateCrystalGeometry,
    buildCamera: buildCamera,
    perspective: perspective,
    multiply4: multiply4,
    computeFraming: computeFraming,
    viewTransform: viewTransform,
    projectViewPoint: projectViewPoint,
    projectPoint: projectPoint,
    pointPixelSize: pointPixelSize,
    photoWorldPosition: photoWorldPosition,
    computePhotoScreens: computePhotoScreens,
    OrbitController: OrbitController
  };
})(typeof window !== "undefined" ? window : self);

/* ── geometry-worker.js ── */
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
