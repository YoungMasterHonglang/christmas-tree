/* ── core.js ── */
(function (root, factory) {
  var SL = factory();
  if (typeof module === "object" && module.exports) module.exports = SL;
  if (root) root.SL = Object.assign(root.SL || {}, SL);
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  var COVER_IDS = ["frost", "bells", "hearth", "galaxy"];
  var PRESET_IDS = ["frost", "emerald", "berry", "galaxy", "rose"];
  var WEATHER_IDS = ["snow", "motes", "none"];
  var BACKGROUND_IDS = ["night", "aurora", "dusk", "nebula", "roseNight"];
  var EFFECT_IDS = ["classic", "vortex", "crystal"];
  var QUALITY_IDS = ["auto", "smooth", "cinematic"];
  var AUDIO_TRACK_IDS = ["first-snow", "starlight"];
  var TOPPER_IDS = ["star", "heart", "none"];
  var DRAFT_KEY = "winter-star-letter:v1:draft";
  var MAX_PHOTOS = 6;
  var LIMITS = {
    recipient: 22,
    title: 30,
    message: 300,
    signature: 22,
    date: 24,
    caption: 20,
    dataUrlLength: 2600000
  };

  var DEFAULT_CONFIG = {
    version: 1,
    letter: {
      recipient: "想一起看雪的你",
      title: "愿你的冬天，总有微光",
      message: "雪落下来的时候，世界忽然变得很轻。\n想把这一年最温柔的夜色寄给你：愿你有炉火可亲，有星光可盼，有人陪你把平凡的日子过成诗。\n圣诞快乐。",
      signature: "一个惦记你的人",
      date: "2026 · 圣诞夜",
      cover: "frost"
    },
    scene: {
      preset: "galaxy",
      effect: "vortex",
      codePoem: false,
      weather: "motes",
      background: "nebula",
      intensity: 70,
      wind: 0,
      speed: 100,
      haze: 60,
      autoRotate: true,
      quality: "auto"
    },
    tree: {
      seed: 1225,
      scale: 104,
      lightCount: 56,
      brightness: 104,
      glow: 72,
      ribbon: true,
      topper: "star",
      accent: "#f7d695"
    },
    photos: [],
    audio: {
      enabled: true,
      track: "first-snow",
      volume: 55
    }
  };

  var PRESETS = {
    frost: {
      id: "frost",
      label: "霜蓝极夜",
      hint: "银蓝树尘 · 香槟星灯",
      patch: {
        scene: { preset: "frost", effect: "classic", weather: "snow", background: "night", intensity: 100, wind: 0, speed: 100, haze: 55 },
        tree: { accent: "#f3cf8b", ribbon: true, topper: "star" }
      }
    },
    emerald: {
      id: "emerald",
      label: "松绿香槟",
      hint: "深松绿树体 · 暖金灯带",
      patch: {
        scene: { preset: "emerald", effect: "classic", weather: "snow", background: "night", intensity: 96, wind: 8, speed: 96, haze: 48 },
        tree: { accent: "#ffd27d", ribbon: true, topper: "star" }
      }
    },
    berry: {
      id: "berry",
      label: "莓紫极光",
      hint: "莓粉星尘 · 紫蓝夜幕",
      patch: {
        scene: { preset: "berry", effect: "classic", weather: "motes", background: "aurora", intensity: 112, wind: -10, speed: 104, haze: 66 },
        tree: { accent: "#ffd0ba", ribbon: true, topper: "heart" }
      }
    },
    galaxy: {
      id: "galaxy",
      label: "星河旋涡",
      hint: "蓝金星河 · 旋流光带",
      patch: {
        scene: { preset: "galaxy", effect: "vortex", weather: "motes", background: "nebula", intensity: 70, wind: 0, speed: 100, haze: 60 },
        tree: { accent: "#f7d695", ribbon: true, topper: "star" }
      }
    },
    rose: {
      id: "rose",
      label: "绯雪晶心",
      hint: "玫粉晶雪 · 碎裂重组",
      patch: {
        scene: { preset: "rose", effect: "crystal", codePoem: true, weather: "snow", background: "roseNight", intensity: 120, wind: 14, speed: 110, haze: 52 },
        tree: { accent: "#ffd0e4", ribbon: true, topper: "heart", glow: 78 }
      }
    }
  };

  function isPlainObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }

  function clone(value) {
    if (Array.isArray(value)) return value.map(clone);
    if (isPlainObject(value)) {
      var out = {};
      Object.keys(value).forEach(function (key) {
        out[key] = clone(value[key]);
      });
      return out;
    }
    return value;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function numberIn(value, fallback, min, max, integer) {
    var n = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(n)) return fallback;
    n = clamp(n, min, max);
    return integer ? Math.round(n) : n;
  }

  function boolIn(value, fallback) {
    return typeof value === "boolean" ? value : fallback;
  }

  function cleanText(value, fallback, max, multiline) {
    if (typeof value !== "string") return fallback;
    var text = value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
    if (!multiline) text = text.replace(/[\r\n\t]+/g, " ");
    return Array.from(text).slice(0, max).join("");
  }

  function enumIn(value, values, fallback) {
    return values.indexOf(value) >= 0 ? value : fallback;
  }

  function normalizeHex(value, fallback) {
    if (typeof value !== "string") return fallback;
    var hex = value.trim();
    if (/^#[0-9a-f]{6}$/i.test(hex)) return hex.toLowerCase();
    if (/^#[0-9a-f]{3}$/i.test(hex)) {
      return ("#" + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3]).toLowerCase();
    }
    return fallback;
  }

  function hashString(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function normalizePhoto(photo, index) {
    if (!isPlainObject(photo)) return null;
    var dataUrl = typeof photo.dataUrl === "string" ? photo.dataUrl : "";
    if (!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(dataUrl)) return null;
    if (dataUrl.length > LIMITS.dataUrlLength) return null;
    var id = typeof photo.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(photo.id) ? photo.id : "photo-" + index + "-" + hashString(dataUrl.slice(-96));
    return {
      id: id,
      dataUrl: dataUrl,
      caption: cleanText(photo.caption, "", LIMITS.caption, false)
    };
  }

  function normalizePhotos(list) {
    if (!Array.isArray(list)) return [];
    var out = [];
    var seen = Object.create(null);
    for (var i = 0; i < list.length && out.length < MAX_PHOTOS; i++) {
      var photo = normalizePhoto(list[i], i);
      if (!photo) continue;
      var baseId = photo.id;
      var n = 1;
      while (seen[photo.id]) {
        photo.id = baseId + "-" + n++;
      }
      seen[photo.id] = true;
      out.push(photo);
    }
    return out;
  }

  function normalizeConfig(input) {
    var src = isPlainObject(input) ? input : {};
    var d = DEFAULT_CONFIG;
    var l = isPlainObject(src.letter) ? src.letter : {};
    var s = isPlainObject(src.scene) ? src.scene : {};
    var t = isPlainObject(src.tree) ? src.tree : {};
    var a = isPlainObject(src.audio) ? src.audio : {};
    var preset = enumIn(s.preset, PRESET_IDS, d.scene.preset);
    var effectDefault = preset === "galaxy" ? "vortex" : (preset === "rose" ? "crystal" : "classic");
    var out = {
      version: 1,
      letter: {
        recipient: cleanText(l.recipient, d.letter.recipient, LIMITS.recipient, false),
        title: cleanText(l.title, d.letter.title, LIMITS.title, false),
        message: cleanText(l.message, d.letter.message, LIMITS.message, true),
        signature: cleanText(l.signature, d.letter.signature, LIMITS.signature, false),
        date: cleanText(l.date, d.letter.date, LIMITS.date, false),
        cover: enumIn(l.cover, COVER_IDS, d.letter.cover)
      },
      scene: {
        preset: preset,
        effect: enumIn(s.effect, EFFECT_IDS, effectDefault),
        codePoem: s.codePoem === true,
        weather: enumIn(s.weather, WEATHER_IDS, d.scene.weather),
        background: enumIn(s.background, BACKGROUND_IDS, d.scene.background),
        intensity: numberIn(s.intensity, d.scene.intensity, 0, 160, true),
        wind: numberIn(s.wind, d.scene.wind, -100, 100, true),
        speed: numberIn(s.speed, d.scene.speed, 50, 180, true),
        haze: numberIn(s.haze, d.scene.haze, 0, 100, true),
        autoRotate: boolIn(s.autoRotate, d.scene.autoRotate),
        quality: enumIn(s.quality, QUALITY_IDS, d.scene.quality)
      },
      tree: {
        seed: numberIn(t.seed, d.tree.seed, 1, 999999, true),
        scale: numberIn(t.scale, d.tree.scale, 85, 122, true),
        lightCount: numberIn(t.lightCount, d.tree.lightCount, 24, 72, true),
        brightness: numberIn(t.brightness, d.tree.brightness, 60, 150, true),
        glow: numberIn(t.glow, d.tree.glow, 0, 100, true),
        ribbon: boolIn(t.ribbon, d.tree.ribbon),
        topper: enumIn(t.topper, TOPPER_IDS, d.tree.topper),
        accent: normalizeHex(t.accent, d.tree.accent)
      },
      photos: normalizePhotos(src.photos),
      audio: {
        enabled: boolIn(a.enabled, d.audio.enabled),
        track: enumIn(a.track, AUDIO_TRACK_IDS, d.audio.track),
        volume: numberIn(a.volume, d.audio.volume, 0, 100, true)
      }
    };
    // Keep the light count aligned to the slider's step without rounding oddly imported values.
    out.tree.lightCount = Math.round(out.tree.lightCount / 4) * 4;
    return out;
  }

  function getDefaults() {
    return clone(DEFAULT_CONFIG);
  }

  function mergePatch(base, patch) {
    var out = clone(base);
    if (!isPlainObject(patch)) return out;
    Object.keys(patch).forEach(function (key) {
      var value = patch[key];
      if (isPlainObject(value) && isPlainObject(out[key])) {
        out[key] = mergePatch(out[key], value);
      } else if (Array.isArray(value)) {
        out[key] = clone(value);
      } else if (value !== undefined) {
        out[key] = clone(value);
      }
    });
    return out;
  }

  function validateImport(input) {
    if (!isPlainObject(input)) throw new Error("配置文件应该是一个 JSON 对象。");
    if (input.version !== 1) throw new Error("不支持的配置文件版本。");
    var hasKnownSection = ["letter", "scene", "tree", "photos", "audio"].some(function (key) {
      return Object.prototype.hasOwnProperty.call(input, key);
    });
    if (!hasKnownSection) throw new Error("配置文件里没有可识别的设置。");
    return normalizeConfig(input);
  }

  function parseConfigJSON(text) {
    var data;
    try {
      data = JSON.parse(String(text).replace(/^\uFEFF/, ""));
    } catch (error) {
      throw new Error("无法解析 JSON，请检查文件是否完整。");
    }
    return validateImport(data);
  }

  function hexToRgb(hex) {
    var value = normalizeHex(hex, "#ffffff");
    return [
      parseInt(value.slice(1, 3), 16) / 255,
      parseInt(value.slice(3, 5), 16) / 255,
      parseInt(value.slice(5, 7), 16) / 255
    ];
  }

  function rgbToHex(rgb) {
    return "#" + rgb.map(function (v) {
      return Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, "0");
    }).join("");
  }

  function debounce(fn, wait) {
    var timer = 0;
    function debounced() {
      var args = arguments;
      var self = this;
      clearTimeout(timer);
      timer = setTimeout(function () {
        timer = 0;
        fn.apply(self, args);
      }, wait);
    }
    debounced.cancel = function () {
      clearTimeout(timer);
      timer = 0;
    };
    return debounced;
  }

  function getPath(object, path) {
    return String(path).split(".").reduce(function (current, key) {
      return current == null ? undefined : current[key];
    }, object);
  }

  function setPath(object, path, value) {
    var keys = String(path).split(".");
    var last = keys.pop();
    var target = keys.reduce(function (current, key) {
      if (!isPlainObject(current[key])) current[key] = {};
      return current[key];
    }, object);
    target[last] = value;
    return object;
  }

  var storage = {
    loadDraft: function () {
      try {
        var raw = window.localStorage.getItem(DRAFT_KEY);
        if (!raw) return null;
        return normalizeConfig(JSON.parse(raw));
      } catch (error) {
        return null;
      }
    },
    saveDraft: function (config) {
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(normalizeConfig(config)));
        return true;
      } catch (error) {
        return false;
      }
    },
    clearDraft: function () {
      try {
        window.localStorage.removeItem(DRAFT_KEY);
        return true;
      } catch (error) {
        return false;
      }
    }
  };

  return {
    COVER_IDS: COVER_IDS,
    PRESET_IDS: PRESET_IDS,
    EFFECT_IDS: EFFECT_IDS,
    WEATHER_IDS: WEATHER_IDS,
    BACKGROUND_IDS: BACKGROUND_IDS,
    QUALITY_IDS: QUALITY_IDS,
    AUDIO_TRACK_IDS: AUDIO_TRACK_IDS,
    TOPPER_IDS: TOPPER_IDS,
    MAX_PHOTOS: MAX_PHOTOS,
    LIMITS: LIMITS,
    DRAFT_KEY: DRAFT_KEY,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRESETS: PRESETS,
    clone: clone,
    clamp: clamp,
    isPlainObject: isPlainObject,
    normalizeConfig: normalizeConfig,
    normalizeHex: normalizeHex,
    normalizePhotos: normalizePhotos,
    getDefaults: getDefaults,
    mergePatch: mergePatch,
    validateImport: validateImport,
    parseConfigJSON: parseConfigJSON,
    hexToRgb: hexToRgb,
    rgbToHex: rgbToHex,
    debounce: debounce,
    getPath: getPath,
    setPath: setPath,
    cleanText: cleanText,
    storage: storage
  };
});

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

/* ── geometry-provider.js ── */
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

/* ── tree-gl.js ── */
(function (root) {
  "use strict";
  var SL = root.SL = root.SL || {};
  var TM = SL.TreeMath;
  var gl = null;

  var POINT_VS = [
    "#version 300 es",
    "precision highp float;",
    "layout(location=0) in vec3 aPos;",
    "layout(location=1) in vec4 aColor;",
    "layout(location=2) in vec3 aMisc;",
    "uniform mat4 uView;",
    "uniform mat4 uProj;",
    "uniform float uTime;",
    "uniform float uZoom;",
    "uniform float uPointScale;",
    "uniform float uGrow;",
    "uniform float uMode;",
    "uniform float uWeatherMode;",
    "uniform float uWeatherSpeed;",
    "uniform float uWind;",
    "uniform float uBrightness;",
    "uniform float uTintAmount;",
    "uniform float uTintGain;",
    "uniform float uEffectTime;",
    "uniform float uEffectSpeed;",
    "uniform float uBurst;",
    "uniform float uCharge;",
    "uniform float uRejoin;",
    "uniform float uShock;",
    "uniform vec2 uShift;",
    "uniform vec3 uAccent;",
    "uniform vec3 uTopperPos;",
    "uniform vec3 uCamRight;",
    "uniform vec3 uCamUp;",
    "out vec3 vColor;",
    "out float vAlpha;",
    "out float vPhase;",
    "vec2 rot2(vec2 p, float a) {",
    "  float c = cos(a); float s = sin(a);",
    "  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);",
    "}",
    "void main() {",
    "  vec3 worldPos = aPos;",
    "  float size = aMisc.x;",
    "  float phase = aMisc.y;",
    "  float motion = aMisc.z;",
    "  float alpha = aColor.a;",
    "  if (uMode > 10.5) {",
    "    if (uMode < 11.5) {",
    "      if (motion < 0.0) {",
    "        worldPos.xz = rot2(worldPos.xz, uTime * 0.32 * (0.4 + abs(motion)) * uEffectSpeed);",
    "        worldPos.y += sin(uTime * 0.8 + phase * 6.283) * 0.07;",
    "      } else {",
    "        worldPos.xz *= 1.0 - 0.2 * uCharge;",
    "        vec2 dir = normalize(worldPos.xz + vec2(0.0001));",
    "        float spread = 0.9 + motion * 1.4 + phase * 0.55;",
    "        worldPos.x += dir.x * uBurst * spread * 1.6 + sin(phase * 6.283 + uTime * 0.45) * uBurst * 0.55;",
    "        worldPos.z += dir.y * uBurst * spread * 1.6 + cos(phase * 6.283) * uBurst * 0.35;",
    "        worldPos.y += uBurst * (0.65 + sin(worldPos.y * 1.5 + phase * 6.283) * 1.15);",
    "        worldPos.xz = rot2(worldPos.xz, uBurst * (0.8 + phase * 1.3));",
    "        float crw = clamp((uRejoin - phase * 0.18) / 0.82, 0.0, 1.0);",
    "        float csw = sin(crw * 3.14159);",
    "        worldPos.xz = rot2(worldPos.xz, csw * (2.1 + phase * 2.6));",
    "        worldPos.y += csw * 0.65;",
    "      }",
    "    } else if (uMode < 12.5) {",
    "      worldPos.xz = rot2(worldPos.xz, uTime * (0.16 + motion * 0.16) * uEffectSpeed);",
    "      worldPos.y += sin(uTime * 0.8 + phase * 6.283) * 0.05;",
    "    } else if (uMode < 13.5) {",
    "      if (aPos.y > 1.05) worldPos.y += smoothstep(3.4, 4.5, uEffectTime) * 0.95;",
    "      worldPos.y += sin(uTime * 1.1 + phase * 6.283) * 0.015;",
    "      worldPos.xz = rot2(worldPos.xz, sin(uTime * 0.45) * 0.06 * uEffectSpeed);",
    "    } else if (uMode < 14.5) {",
    "      float pulse = 1.0 + 0.07 * sin(uTime * 2.3 * uEffectSpeed);",
    "      vec2 hp = aPos.xy * pulse;",
    "      if (motion >= 1.0) {",
    "        hp = rot2(hp, uTime * (0.6 - 0.25 * motion) * uEffectSpeed);",
    "        hp.x *= 1.0 + 0.16 * fract(motion); hp.y *= 0.42 - 0.08 * fract(motion);",
    "      }",
    "      worldPos = uTopperPos + vec3(0.0, 0.02, 0.0) + uCamRight * hp.x + uCamUp * hp.y + vec3(0.0, 0.0, aPos.z);",
    "    } else {",
    "      float ss = 1.0 + uShock * 4.2;",
    "      worldPos.x *= ss; worldPos.z *= ss;",
    "      worldPos.y = 2.8 + (worldPos.y - 2.8) * ss;",
    "    }",
    "  } else if (uMode > 7.5) {",
    "    if (uMode < 8.5) {",
    "      vec2 rp = rot2(worldPos.xz, uTime * (0.07 + motion * 0.18) * uEffectSpeed);",
    "      worldPos.x = rp.x; worldPos.z = rp.y;",
    "      worldPos.y += sin(uTime * (0.4 + motion * 0.5) + phase * 6.283) * 0.025;",
    "    } else if (uMode < 9.5) {",
    "      float spin = uTime * 0.42 * motion * uEffectSpeed;",
    "      vec2 rp = rot2(worldPos.xz, spin);",
    "      worldPos.x = rp.x; worldPos.z = rp.y;",
    "      worldPos.y += sin(uTime * 0.9 + phase * 6.283) * 0.045;",
    "    } else {",
    "      worldPos.y += sin(uTime * 0.8 + phase * 6.283) * 0.025;",
    "    }",
    "  } else if (uMode > 6.5) {",
    "    float ring = clamp(floor(aMisc.z + 0.5), 1.0, 3.0);",
    "    float rx = ring < 1.5 ? 0.78 : (ring < 2.5 ? 0.96 : 1.14);",
    "    float ry = ring < 1.5 ? 0.25 : (ring < 2.5 ? 0.35 : 0.17);",
    "    float tilt = ring < 1.5 ? -0.22 : (ring < 2.5 ? 0.34 : 0.08);",
    "    float spd = ring < 1.5 ? 0.65 : (ring < 2.5 ? -0.48 : 0.4);",
    "    vec2 op = rot2(aPos.xy, uTime * spd * uEffectSpeed);",
    "    op = vec2(op.x * rx, op.y * ry);",
    "    op = rot2(op, tilt);",
    "    worldPos = uTopperPos + vec3(0.0, 0.04, 0.0) + uCamRight * op.x + uCamUp * op.y;",
    "  } else if (uMode > 3.5) {",
    "    if (uWeatherMode < 0.5) {",
    "      float fall = 0.25 + motion * 0.42;",
    "      worldPos.y = mod(aPos.y - 1.5 - uTime * fall * uWeatherSpeed, 12.0) - 2.2;",
    "      worldPos.x = aPos.x + sin(uTime * 0.55 + phase * 6.283) * 0.33 + uWind * (uTime * 0.65 + aPos.y * 0.12);",
    "      worldPos.z = aPos.z + cos(uTime * 0.37 + phase * 5.3) * 0.25;",
    "      worldPos.x = mod(worldPos.x + 6.2, 12.4) - 6.2;",
    "      worldPos.z = mod(worldPos.z + 6.2, 12.4) - 6.2;",
    "    } else {",
    "      float rise = 0.15 + motion * 0.22;",
    "      worldPos.y = mod(aPos.y + 2.2 + uTime * rise * uWeatherSpeed, 7.4) - 0.2;",
    "      worldPos.x = aPos.x + sin(uTime * 0.35 + phase * 6.283) * 0.55 + uWind * (uTime * 0.22 + aPos.y * 0.07);",
    "      worldPos.z = aPos.z + cos(uTime * 0.29 + phase * 4.1) * 0.42;",
    "      worldPos.x = mod(worldPos.x + 6.2, 12.4) - 6.2;",
    "      worldPos.z = mod(worldPos.z + 6.2, 12.4) - 6.2;",
    "    }",
    "  } else if (uMode > 2.5) {",
    "    float floatY = sin(uTime * 0.85) * 0.035 + sin(uTime * 0.33 + 1.4) * 0.02;",
    "    worldPos = uTopperPos + vec3(0.0, floatY, 0.0) + uCamRight * aPos.x + uCamUp * aPos.y + vec3(0.0, 0.0, aPos.z * 0.35);",
    "  }",
    "  if (uCharge > 0.001 && uMode < 3.5) {",
    "    worldPos.xz *= 1.0 - 0.2 * uCharge;",
    "    worldPos.y = 1.0 + (worldPos.y - 1.0) * (1.0 - 0.07 * uCharge);",
    "  }",
    "  if (uBurst > 0.001 && uMode < 3.5) {",
    "    float br = length(worldPos.xz);",
    "    vec2 dir = worldPos.xz / max(0.001, br);",
    "    float spread = 1.0 + br * 0.7 + phase * 0.8;",
    "    worldPos.x += dir.x * uBurst * spread * 1.55 + sin(phase * 6.283) * uBurst * 0.6;",
    "    worldPos.z += dir.y * uBurst * spread * 1.55;",
    "    worldPos.y += uBurst * (0.55 + sin(worldPos.y * 1.6 + phase * 6.283) * 1.1);",
    "    worldPos.xz = rot2(worldPos.xz, uBurst * (0.7 + phase * 1.1));",
    "  }",
    "  if (uRejoin > 0.001 && uMode < 3.5) {",
    "    float rw = clamp((uRejoin - phase * 0.18) / 0.82, 0.0, 1.0);",
    "    float sw = sin(rw * 3.14159);",
    "    worldPos.xz = rot2(worldPos.xz, sw * (1.8 + phase * 2.2));",
    "    worldPos.y += sw * (0.72 + phase * 0.5);",
    "    worldPos.x += sin(rw * 6.283 + phase * 6.283) * 0.24 * sw;",
    "  }",
    "  vec4 viewPos = uView * vec4(worldPos, 1.0);",
    "  float depth = max(-viewPos.z, 0.12);",
    "  vec4 clip = uProj * viewPos;",
    "  clip.xy = clip.xy * uZoom + uShift * clip.w;",
    "  float appear = 1.0;",
    "  if (uMode < 2.5) {",
    "    float hNorm = clamp(worldPos.y / 5.6, 0.0, 1.0);",
    "    appear = smoothstep(0.0, 0.12, uGrow * 1.18 - hNorm * 0.98);",
    "  } else if (uMode < 3.5) {",
    "    float hNorm = clamp((uTopperPos.y + aPos.y) / 6.15, 0.0, 1.0);",
    "    appear = smoothstep(0.0, 0.09, uGrow * 1.18 - hNorm * 0.98);",
    "  } else if (uMode > 10.5) {",
    "    if (uMode < 11.5) {",
    "      if (motion < 0.0) appear = 1.0 - smoothstep(1.9, 2.5, uEffectTime);",
    "      else appear = smoothstep(4.0 + phase * 0.8, 5.0 + phase * 0.8, uEffectTime);",
    "    } else if (uMode < 12.5) appear = smoothstep(0.0, 0.6, uEffectTime) * (1.0 - smoothstep(1.9, 2.5, uEffectTime));",
    "    else if (uMode < 13.5) appear = smoothstep(1.8, 2.6, uEffectTime) * (1.0 - smoothstep(3.8, 4.8, uEffectTime));",
    "    else if (uMode < 14.5) appear = smoothstep(14.4, 15.6, uEffectTime);",
    "    else appear = uShock > 0.001 ? (1.0 - smoothstep(0.62, 1.0, uShock)) : 0.0;",
    "  } else if (uMode > 6.5) {",
    "    if (uMode < 7.5) appear = smoothstep(2.6, 4.0, uEffectTime);",
    "    else if (uMode < 8.5) appear = smoothstep(0.0, 0.8, uEffectTime);",
    "    else if (uMode < 9.5) appear = smoothstep(0.8, 2.2, uEffectTime);",
    "    else appear = smoothstep(3.3 + phase * 0.9, 4.3 + phase * 0.9, uEffectTime);",
    "  }",
    "  float tw = 1.0;",
    "  if (uMode < 0.5) {",
    "    tw = 1.0 + 0.24 * sin(uTime * (0.7 + motion * 1.25) + phase * 6.283);",
    "  } else if (uMode < 1.5) {",
    "    float flow = 0.5 + 0.5 * sin(phase * 18.8496 - uTime * 2.25);",
    "    tw = 0.68 + 0.38 * pow(flow, 2.4);",
    "  } else if (uMode < 2.5) {",
    "    tw = 0.64 + 0.44 * pow(0.5 + 0.5 * sin(uTime * (0.9 + motion * 0.7) + phase * 6.283), 1.8);",
    "  } else if (uMode < 3.5) {",
    "    tw = 0.88 + 0.16 * sin(uTime * (1.5 + motion * 1.4) + phase * 6.283);",
    "  } else if (uMode < 4.5) {",
    "    tw = 1.0;",
    "  } else if (uMode < 6.5) {",
    "    tw = 0.74 + 0.34 * sin(uTime * (0.5 + motion * 1.1) + phase * 6.283);",
    "  } else if (uMode < 7.5) {",
    "    tw = 0.72 + 0.3 * sin(uTime * uEffectSpeed * (0.8 + motion * 1.1) + phase * 6.283);",
    "  } else if (uMode < 8.5) {",
    "    tw = 0.88 + 0.22 * sin(uTime * uEffectSpeed * (0.7 + motion * 1.2) + phase * 6.283);",
    "  } else if (uMode < 9.5) {",
    "    float pulse = 0.5 + 0.5 * sin(worldPos.y * 1.45 + phase * 6.283 - uTime * uEffectSpeed * 2.0);",
    "    tw = 0.62 + 0.46 * pow(pulse, 2.2);",
    "  } else if (uMode < 10.5) {",
    "    float glint = 0.5 + 0.5 * sin(uTime * uEffectSpeed * (0.8 + motion * 1.5) + phase * 6.283);",
    "    tw = 0.18 + 0.98 * pow(glint, 2.6);",
    "  } else {",
    "    tw = 0.8 + 0.2 * sin(uTime * uEffectSpeed * (0.5 + abs(motion) * 1.2) + phase * 6.283);",
    "  }",
    "  vec3 color = aColor.rgb;",
    "  vec3 tint = uAccent / max(max(uAccent.r, uAccent.g), max(uAccent.b, 0.001));",
    "  tint = mix(vec3(1.0), tint, 0.78);",
    "  color = mix(color, tint * uTintGain, uTintAmount);",
    "  if (uMode > 3.5 && uMode < 4.5) {",
    "    if (uWeatherMode > 0.5) color = mix(color, vec3(1.0, 0.83, 0.62), 0.52);",
    "    else color *= vec3(0.92, 0.97, 1.05);",
    "  }",
    "  float nearFade = 1.0 - smoothstep(4.5, 13.0, depth);",
    "  float fadeDepth = mix(0.66, 1.0, nearFade);",
    "  vColor = color * uBrightness * tw;",
    "  vPhase = phase;",
    "  vAlpha = (uMode > 3.5 && uMode < 4.5) ? alpha * appear * fadeDepth : ((uMode > 4.5) ? alpha * tw * 0.95 : alpha * appear * fadeDepth);",
    "  if (uMode > 6.5) vAlpha = alpha * tw * appear * fadeDepth;",
    "  if (uMode > 7.5 && uMode < 8.5) vAlpha *= 1.32;",
    "  else if (uMode > 8.5 && uMode < 9.5) vAlpha *= 1.12;",
    "  if (uMode > 11.5 && uMode < 12.5) vAlpha *= 1.45;",
    "  if (uMode > 14.5) vAlpha *= 1.25;",
    "  gl_Position = clip;",
    "  float pxSize = size * uPointScale / depth;",
    "  if (uMode > 2.5 && uMode < 3.5) pxSize *= mix(0.55, 1.0, appear);",
    "  gl_PointSize = clamp(pxSize, 1.0, 136.0);",
    "  if (uMode > 7.5 && uMode < 8.5) gl_PointSize = min(136.0, gl_PointSize * 1.5);",
    "  else if (uMode > 8.5 && uMode < 10.5) gl_PointSize = min(136.0, gl_PointSize * 1.16);",
    "  if (uMode > 10.5 && uMode < 11.5) gl_PointSize = min(136.0, gl_PointSize * 1.3);",
    "  if (appear < 0.002 || vAlpha < 0.002) {",
    "    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);",
    "    gl_PointSize = 0.0;",
    "  }",
    "}"
  ].join("\n");

  var POINT_FS = [
    "#version 300 es",
    "precision highp float;",
    "in vec3 vColor;",
    "in float vAlpha;",
    "in float vPhase;",
    "uniform float uSoftness;",
    "uniform float uFlare;",
    "uniform float uMode;",
    "uniform float uTime;",
    "out vec4 outColor;",
    "void main() {",
    "  vec2 p = gl_PointCoord * 2.0 - 1.0;",
    "  if (uMode > 10.5 && uMode < 11.5) {",
    "    float ca = vPhase * 6.283 + uTime * (0.35 + vPhase * 1.1);",
    "    float cc = cos(ca); float ss = sin(ca);",
    "    vec2 q = vec2(cc * p.x - ss * p.y, ss * p.x + cc * p.y);",
    "    float halfW = 0.21 + 0.1 * vPhase;",
    "    float k = abs(q.x) / halfW + abs(q.y) / 0.88;",
    "    if (k > 1.0) discard;",
    "    float facet = smoothstep(0.25, 0.85, q.x * 2.2 + q.y * 0.7 + 0.5);",
    "    float ridge = exp(-abs(q.x - q.y * 0.28) * 22.0);",
    "    float rim = smoothstep(0.68, 1.0, k);",
    "    vec3 cc3 = vColor * (0.6 + 0.62 * facet) + vec3(1.0, 0.9, 0.96) * ridge * 0.5 + vec3(1.0, 0.8, 0.9) * rim * 0.3;",
    "    float calpha = (1.0 - smoothstep(0.8, 1.0, k)) * (0.5 + 0.5 * vPhase) * vAlpha;",
    "    outColor = vec4(cc3 * calpha, calpha);",
    "    return;",
    "  }",
    "  float d = length(p);",
    "  if (d > 1.0) discard;",
    "  float edge = 1.0 - d;",
    "  float halo = pow(edge, uSoftness);",
    "  float core = smoothstep(0.42, 0.0, d);",
    "  float alpha = halo * vAlpha;",
    "  vec3 col = vColor * (0.72 + core * 1.1);",
    "  if (uFlare > 0.5) {",
    "    float rayH = exp(-abs(p.y) * 18.0) * exp(-abs(p.x) * 2.2);",
    "    float rayV = exp(-abs(p.x) * 18.0) * exp(-abs(p.y) * 2.2);",
    "    float rayD = (exp(-abs(p.x - p.y) * 17.0) + exp(-abs(p.x + p.y) * 17.0)) * exp(-d * 2.4) * 0.35;",
    "    float flare = (rayH + rayV + rayD) * (0.5 + 0.5 * halo);",
    "    col += vColor * (flare * 1.6 + core * 0.8);",
    "    alpha = min(1.0, max(alpha, flare * vAlpha * 0.9) + core * vAlpha * 0.45);",
    "  }",
    "  outColor = vec4(col * alpha, alpha);",
    "}"
  ].join("\n");

  var FS_VS = [
    "#version 300 es",
    "precision highp float;",
    "out vec2 vUv;",
    "void main() {",
    "  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));",
    "  vUv = p;",
    "  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);",
    "}"
  ].join("\n");

  var EXTRACT_FS = [
    "#version 300 es",
    "precision highp float;",
    "uniform sampler2D uSrc;",
    "uniform vec2 uHalfTexel;",
    "in vec2 vUv;",
    "out vec4 outColor;",
    "void main() {",
    "  vec3 c = texture(uSrc, vUv + uHalfTexel * vec2(-0.5, -0.5)).rgb;",
    "  c += texture(uSrc, vUv + uHalfTexel * vec2(0.5, -0.5)).rgb;",
    "  c += texture(uSrc, vUv + uHalfTexel * vec2(-0.5, 0.5)).rgb;",
    "  c += texture(uSrc, vUv + uHalfTexel * vec2(0.5, 0.5)).rgb;",
    "  c *= 0.25;",
    "  float b = max(c.r, max(c.g, c.b));",
    "  float w = max(0.0, b - 0.22) / max(b, 0.0001);",
    "  c *= w;",
    "  outColor = vec4(c, 1.0);",
    "}"
  ].join("\n");

  var BLUR_FS = [
    "#version 300 es",
    "precision highp float;",
    "uniform sampler2D uSrc;",
    "uniform vec2 uDir;",
    "in vec2 vUv;",
    "out vec4 outColor;",
    "void main() {",
    "  vec3 c = texture(uSrc, vUv).rgb * 0.227027;",
    "  c += (texture(uSrc, vUv + uDir * 2.49).rgb + texture(uSrc, vUv - uDir * 2.49).rgb) * 0.316216;",
    "  c += (texture(uSrc, vUv + uDir * 5.82).rgb + texture(uSrc, vUv - uDir * 5.82).rgb) * 0.070270;",
    "  outColor = vec4(c, 1.0);",
    "}"
  ].join("\n");

  // Procedural sky only. It is rendered to a half-resolution texture at a lower cadence.
  var SCENE_FS = [
    "#version 300 es",
    "precision highp float;",
    "uniform float uTime;",
    "uniform float uBackgroundMode;",
    "uniform float uHaze;",
    "uniform float uAspect;",
    "in vec2 vUv;",
    "out vec4 outColor;",
    "float hash21(vec2 p) {",
    "  p = fract(p * vec2(123.34, 456.21));",
    "  p += dot(p, p + 45.32);",
    "  return fract(p.x * p.y);",
    "}",
    "float noise(vec2 p) {",
    "  vec2 i = floor(p);",
    "  vec2 f = fract(p);",
    "  f = f * f * (3.0 - 2.0 * f);",
    "  float a = hash21(i);",
    "  float b = hash21(i + vec2(1.0, 0.0));",
    "  float c = hash21(i + vec2(0.0, 1.0));",
    "  float d = hash21(i + vec2(1.0, 1.0));",
    "  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);",
    "}",
    "float fbm(vec2 p) {",
    "  float v = 0.0;",
    "  float a = 0.5;",
    "  for (int i = 0; i < 4; i++) {",
    "    v += a * noise(p);",
    "    p = p * 2.03 + vec2(9.1, 5.2);",
    "    a *= 0.5;",
    "  }",
    "  return v;",
    "}",
    "void main() {",
    "  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);",
    "  vec3 topColor;",
    "  vec3 midColor;",
    "  vec3 botColor;",
    "  vec3 glowColor;",
    "  if (uBackgroundMode < 0.5) {",
    "    topColor = vec3(0.006, 0.012, 0.032);",
    "    midColor = vec3(0.018, 0.050, 0.094);",
    "    botColor = vec3(0.008, 0.017, 0.032);",
    "    glowColor = vec3(0.075, 0.16, 0.235);",
    "  } else if (uBackgroundMode < 1.5) {",
    "    topColor = vec3(0.012, 0.012, 0.052);",
    "    midColor = vec3(0.035, 0.05, 0.125);",
    "    botColor = vec3(0.012, 0.018, 0.045);",
    "    glowColor = vec3(0.065, 0.115, 0.24);",
    "  } else if (uBackgroundMode < 2.5) {",
    "    topColor = vec3(0.028, 0.016, 0.05);",
    "    midColor = vec3(0.11, 0.055, 0.11);",
    "    botColor = vec3(0.018, 0.014, 0.029);",
    "    glowColor = vec3(0.24, 0.105, 0.145);",
    "  } else if (uBackgroundMode < 3.5) {",
    "    topColor = vec3(0.012, 0.014, 0.038);",
    "    midColor = vec3(0.035, 0.052, 0.128);",
    "    botColor = vec3(0.012, 0.016, 0.04);",
    "    glowColor = vec3(0.12, 0.16, 0.36);",
    "  } else {",
    "    topColor = vec3(0.026, 0.006, 0.022);",
    "    midColor = vec3(0.12, 0.025, 0.075);",
    "    botColor = vec3(0.022, 0.006, 0.024);",
    "    glowColor = vec3(0.34, 0.085, 0.18);",
    "  }",
    "  vec3 bg = mix(topColor, midColor, smoothstep(0.0, 0.62, uv.y));",
    "  bg = mix(bg, botColor, smoothstep(0.55, 1.0, uv.y));",
    "  float horizon = exp(-pow((uv.y - 0.665) * 3.1, 2.0));",
    "  float sideGlow = 0.35 + 0.65 * exp(-pow((uv.x - 0.57) * 1.8, 2.0));",
    "  bg += glowColor * horizon * sideGlow * (0.24 + 0.46 * uHaze);",
    "  float fog = fbm(vec2(uv.x * uAspect * 2.1, uv.y * 4.2 - uTime * 0.012));",
    "  float fogBand = exp(-pow((uv.y - 0.735) / 0.115, 2.0));",
    "  bg += mix(vec3(0.23, 0.34, 0.45), glowColor * 1.2, 0.35) * fog * fogBand * (0.045 + 0.2 * uHaze);",
    "  if (uBackgroundMode > 0.5 && uBackgroundMode < 1.5) {",
    "    float x = uv.x * uAspect;",
    "    float w1 = uv.y - (0.18 + 0.09 * sin(x * 1.8 + uTime * 0.035) + 0.04 * sin(x * 3.7 - uTime * 0.025));",
    "    float band1 = exp(-w1 * w1 * 70.0) * (0.45 + 0.55 * fbm(vec2(x * 1.9 + uTime * 0.018, uv.y * 4.0)));",
    "    float w2 = uv.y - (0.27 + 0.075 * sin(x * 1.25 + 1.6 - uTime * 0.028));",
    "    float band2 = exp(-w2 * w2 * 90.0) * (0.35 + 0.65 * fbm(vec2(x * 2.3 - uTime * 0.02, uv.y * 4.5 + 3.1)));",
    "    bg += vec3(0.13, 0.52, 0.43) * band1 * 0.34 + vec3(0.36, 0.19, 0.62) * band2 * 0.31;",
    "  }",
    "  if (uBackgroundMode > 2.5 && uBackgroundMode < 3.5) {",
    "    float nx = uv.x * uAspect;",
    "    float n1 = fbm(vec2(nx * 1.15 + 1.7, uv.y * 2.7 - 0.6));",
    "    float n2 = fbm(vec2(nx * 2.1 - 2.3, uv.y * 4.4 + 4.1));",
    "    float cloud = smoothstep(0.46, 0.82, n1) * smoothstep(0.15, 0.75, uv.y);",
    "    bg += vec3(0.05, 0.12, 0.4) * cloud * 0.34;",
    "    bg += vec3(0.25, 0.13, 0.42) * smoothstep(0.56, 0.88, n2) * 0.15;",
    "    bg += vec3(0.72, 0.45, 0.2) * smoothstep(0.6, 0.88, n1 * n2 * 2.2) * 0.13;",
    "  }",
    "  if (uBackgroundMode > 3.5) {",
    "    float rx = uv.x * uAspect;",
    "    float rn1 = fbm(vec2(rx * 1.2 + 3.1, uv.y * 2.9 - 0.4));",
    "    float rn2 = fbm(vec2(rx * 2.2 - 1.7, uv.y * 4.6 + 2.8));",
    "    bg += vec3(0.32, 0.035, 0.14) * smoothstep(0.43, 0.82, rn1) * smoothstep(0.1, 0.8, uv.y) * 0.8;",
    "    bg += vec3(0.55, 0.14, 0.32) * smoothstep(0.56, 0.9, rn2) * 0.26;",
    "    bg += vec3(0.9, 0.55, 0.5) * smoothstep(0.62, 0.9, rn1 * rn2 * 2.2) * 0.16;",
    "  }",
    "  vec2 sp = vec2(uv.x * uAspect, uv.y) * vec2(105.0, 86.0);",
    "  vec2 cell = floor(sp);",
    "  vec2 f = fract(sp);",
    "  float rnd = hash21(cell);",
    "  vec2 center = vec2(hash21(cell + 17.3), hash21(cell + 39.7));",
    "  float d = length(f - center);",
    "  float star = smoothstep(0.085, 0.0, d) * step(0.972, rnd);",
    "  star *= 0.55 + 0.45 * sin(uTime * (0.3 + rnd * 2.2) + rnd * 40.0);",
    "  bg += vec3(0.72, 0.85, 1.0) * star * (0.5 + (1.0 - uHaze) * 0.25) * (1.0 - smoothstep(0.28, 0.82, uv.y));",
    "  vec2 moonPos = (uv - vec2(0.76, 0.22)) * vec2(uAspect, 1.0);",
    "  bg += vec3(0.13, 0.24, 0.33) * 0.12 * exp(-dot(moonPos, moonPos) * 4.0);",
    "  outColor = vec4(bg, 1.0);",
    "}"
  ].join("\n");

  var COMPOSITE_FS = [
    "#version 300 es",
    "precision highp float;",
    "uniform sampler2D uParticles;",
    "uniform sampler2D uBloom;",
    "uniform sampler2D uBackground;",
    "uniform float uTime;",
    "uniform float uBloomStrength;",
    "uniform float uExposure;",
    "in vec2 vUv;",
    "out vec4 outColor;",
    "float hash21(vec2 p) {",
    "  p = fract(p * vec2(123.34, 456.21));",
    "  p += dot(p, p + 45.32);",
    "  return fract(p.x * p.y);",
    "}",
    "void main() {",
    "  vec3 particle = texture(uParticles, vUv).rgb;",
    "  vec3 bloom = texture(uBloom, vUv).rgb;",
    "  vec3 bg = texture(uBackground, vUv).rgb;",
    "  vec3 hdr = bg + (particle + bloom * uBloomStrength) * uExposure;",
    "  vec3 mapped = vec3(1.0) - exp(-hdr * 1.35);",
    "  mapped = mapped / (1.0 + mapped * 0.08);",
    "  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);",
    "  vec2 vpos = (uv - 0.5) * vec2(1.06, 1.0);",
    "  float vig = 1.0 - smoothstep(0.28, 0.84, length(vpos));",
    "  mapped *= mix(0.7, 1.0, vig);",
    "  float grain = (hash21(gl_FragCoord.xy + floor(uTime * 16.0) * 0.37) - 0.5) * 0.014;",
    "  mapped += grain;",
    "  outColor = vec4(clamp(mapped, 0.0, 1.0), 1.0);",
    "}"
  ].join("\n");

  function noop() {}

  function compileShader(context, type, source) {
    var shader = context.createShader(type);
    context.shaderSource(shader, source);
    context.compileShader(shader);
    if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
      var log = context.getShaderInfoLog(shader) || "unknown shader error";
      context.deleteShader(shader);
      throw new Error("Shader compile failed: " + log);
    }
    return shader;
  }

  function makeProgram(context, vsSource, fsSource) {
    var vs = compileShader(context, context.VERTEX_SHADER, vsSource);
    var fs = compileShader(context, context.FRAGMENT_SHADER, fsSource);
    var program = context.createProgram();
    context.attachShader(program, vs);
    context.attachShader(program, fs);
    context.linkProgram(program);
    context.deleteShader(vs);
    context.deleteShader(fs);
    if (!context.getProgramParameter(program, context.LINK_STATUS)) {
      var log = context.getProgramInfoLog(program) || "unknown link error";
      context.deleteProgram(program);
      throw new Error("Program link failed: " + log);
    }
    var uniforms = {};
    var count = context.getProgramParameter(program, context.ACTIVE_UNIFORMS) || 0;
    for (var i = 0; i < count; i++) {
      var info = context.getActiveUniform(program, i);
      if (info) uniforms[info.name] = context.getUniformLocation(program, info.name);
    }
    return { program: program, uniforms: uniforms };
  }

  function WebGLTreeRenderer(options) {
    var self = this;
    this.options = options || {};
    this.canvas = this.options.canvas;
    this.onPhotos = typeof this.options.onPhotos === "function" ? this.options.onPhotos : noop;
    this.onFatal = typeof this.options.onFatal === "function" ? this.options.onFatal : noop;
    this.onContextLost = typeof this.options.onContextLost === "function" ? this.options.onContextLost : noop;
    this.kind = "webgl2";
    this.config = SL.normalizeConfig(null);
    this.active = false;
    this.paused = false;
    this.destroyed = false;
    this.lost = false;
    this.lostTimer = 0;
    this.raf = 0;
    this.simTime = 0;
    this.growStart = 0;
    this.effectStart = 0;
    this.lastTime = 0;
    this.reduced = false;
    this.qualityMode = "auto";
    this.qualityScale = 1;
    this.autoQuality = true;
    this.isMobile = false;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.focusRect = { x: 0, y: 0, width: 1, height: 1 };
    this.floatFbo = false;
    this.targets = null;
    this.geometryByPreset = {};
    this.buffersByPreset = {};
    this.vortexGeometry = null;
    this.vortexBuffers = null;
    this.crystalGeometry = null;
    this.crystalBuffers = null;
    this.geometry = null;
    this.buffers = null;
    this.geometrySeed = 0;
    this.fpsFrames = 0;
    this.fpsAccum = 0;
    this._fastFrames = 0;
    this._lastQualityChange = 0;
    this._photoCount = 0;
    this._needsRender = true;
    this._inViewport = true;
    this._bgDirty = true;
    this._bgRenderedAt = -1;
    this._planKey = "";

    var context = this.canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance"
    });
    if (!context) throw new Error("当前浏览器没有可用的 WebGL2");
    gl = context;
    this.gl = context;
    this.floatFbo = !!(context.getExtension("EXT_color_buffer_float") || context.getExtension("EXT_color_buffer_half_float"));
    this._isMobileQuery = window.matchMedia("(max-width: 900px)");
    this.isMobile = this._isMobileQuery.matches;

    this.orbit = new TM.OrbitController(this.canvas, function () { self._kickLoop(); });
    this._initPrograms();
    this._measure(true);

    this._onLost = function (event) {
      event.preventDefault();
      self.lost = true;
      self._stopLoop();
      self.onContextLost();
      clearTimeout(self.lostTimer);
      self.lostTimer = setTimeout(function () {
        if (self.lost && !self.destroyed) self.onFatal(new Error("WebGL 上下文未能恢复"));
      }, 2600);
    };
    this._onRestored = function () {
      clearTimeout(self.lostTimer);
      try {
        gl = self.gl;
        self._initPrograms();
        self._uploadGeometryFromPresets(self.geometryByPreset, self.vortexGeometry, self.crystalGeometry);
        self._initTargetsPlan(self._computePlan(self.canvas.width, self.canvas.height));
        self.lost = false;
        self.lastTime = performance.now();
        self._needsRender = true;
        if (self.active) self._kickLoop();
      } catch (error) {
        self.onFatal(error);
      }
    };
    this._onResize = function () {
      if (self.destroyed) return;
      self._measure();
      if (self.active) self._kickLoop();
    };
    this._onVisibility = function () {
      self.lastTime = performance.now();
      if (self.active && !document.hidden) self._kickLoop();
    };
    this._onMobileChange = function (event) {
      self.isMobile = event.matches;
      self._needsRender = true;
      self._kickLoop();
    };
    this.canvas.addEventListener("webglcontextlost", this._onLost);
    this.canvas.addEventListener("webglcontextrestored", this._onRestored);
    window.addEventListener("resize", this._onResize);
    document.addEventListener("visibilitychange", this._onVisibility);
    if (this._isMobileQuery.addEventListener) this._isMobileQuery.addEventListener("change", this._onMobileChange);
    this._resizeObserver = new ResizeObserver(function () { self._onResize(); });
    this._resizeObserver.observe(this.canvas);
    if (typeof IntersectionObserver === "function") {
      this._viewObserver = new IntersectionObserver(function (entries) {
        var entry = entries[entries.length - 1];
        self._inViewport = !!entry.isIntersecting;
        if (self._inViewport) {
          self._needsRender = true;
          self._kickLoop();
        } else {
          self._stopLoop();
        }
      }, { threshold: 0.01 });
      this._viewObserver.observe(this.canvas);
    }
  }

  WebGLTreeRenderer.prototype._initPrograms = function () {
    var context = this.gl;
    this.point = makeProgram(context, POINT_VS, POINT_FS);
    this.extract = makeProgram(context, FS_VS, EXTRACT_FS);
    this.blur = makeProgram(context, FS_VS, BLUR_FS);
    this.scene = makeProgram(context, FS_VS, SCENE_FS);
    this.composite = makeProgram(context, FS_VS, COMPOSITE_FS);
    this.fsVao = context.createVertexArray();
  };

  WebGLTreeRenderer.prototype._computePlan = function (backingW, backingH, full) {
    backingW = Math.max(1, backingW | 0);
    backingH = Math.max(1, backingH | 0);
    var pixels = backingW * backingH;
    var budget = 2.0e6;
    var countScale = 1;
    var bgHz = 30;
    if (!full) {
      if (this.qualityMode === "smooth") {
        budget = 0.85e6;
        countScale = 0.72;
        bgHz = 15;
      } else if (this.qualityMode === "cinematic") {
        budget = 3.2e6;
        countScale = 1;
        bgHz = 30;
      } else {
        budget = 2.0e6 * this.qualityScale * this.qualityScale;
        countScale = Math.max(0.62, 1 - (1 - this.qualityScale) * 0.58);
        bgHz = this.qualityScale < 0.8 ? 20 : 30;
      }
    }
    var scale = full ? 1 : Math.min(1, Math.sqrt(budget / Math.max(1, pixels)));
    var particleW = Math.max(1, Math.round(backingW * scale));
    var particleH = Math.max(1, Math.round(backingH * scale));
    var bloomW = Math.max(1, particleW >> 1);
    var bloomH = Math.max(1, particleH >> 1);
    var bgW = Math.max(1, Math.round(backingW * 0.5));
    var bgH = Math.max(1, Math.round(backingH * 0.5));
    return {
      backingW: backingW, backingH: backingH,
      particleW: particleW, particleH: particleH,
      bloomW: bloomW, bloomH: bloomH,
      bgW: bgW, bgH: bgH,
      scale: scale, countScale: countScale, bgHz: bgHz
    };
  };

  WebGLTreeRenderer.prototype._samePlan = function (a, b) {
    return !!a && !!b &&
      a.backingW === b.backingW && a.backingH === b.backingH &&
      a.particleW === b.particleW && a.particleH === b.particleH &&
      a.bloomW === b.bloomW && a.bloomH === b.bloomH &&
      a.bgW === b.bgW && a.bgH === b.bgH;
  };

  WebGLTreeRenderer.prototype._measure = function (force) {
    var rect = this.canvas.getBoundingClientRect();
    var w = rect.width || window.innerWidth || 1;
    var h = rect.height || window.innerHeight || 1;
    var dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    var bw = Math.max(1, Math.round(w * dpr));
    var bh = Math.max(1, Math.round(h * dpr));
    var changed = force || bw !== this.canvas.width || bh !== this.canvas.height;
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    if (changed) {
      this.canvas.width = bw;
      this.canvas.height = bh;
    }
    var plan = this._computePlan(this.canvas.width, this.canvas.height);
    if (changed || !this.targets || !this._samePlan(plan, this.targets.plan)) {
      this._initTargetsPlan(plan);
      this._needsRender = true;
    }
  };

  WebGLTreeRenderer.prototype._createTarget = function (w, h, useFloat) {
    var context = this.gl;
    var tex = context.createTexture();
    context.bindTexture(context.TEXTURE_2D, tex);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, context.LINEAR);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, context.CLAMP_TO_EDGE);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.CLAMP_TO_EDGE);
    if (useFloat) {
      context.texImage2D(context.TEXTURE_2D, 0, context.RGBA16F, w, h, 0, context.RGBA, context.HALF_FLOAT, null);
    } else {
      context.texImage2D(context.TEXTURE_2D, 0, context.RGBA8, w, h, 0, context.RGBA, context.UNSIGNED_BYTE, null);
    }
    var fbo = context.createFramebuffer();
    context.bindFramebuffer(context.FRAMEBUFFER, fbo);
    context.framebufferTexture2D(context.FRAMEBUFFER, context.COLOR_ATTACHMENT0, context.TEXTURE_2D, tex, 0);
    var status = context.checkFramebufferStatus(context.FRAMEBUFFER);
    if (status !== context.FRAMEBUFFER_COMPLETE) {
      context.bindFramebuffer(context.FRAMEBUFFER, null);
      context.deleteFramebuffer(fbo);
      context.deleteTexture(tex);
      throw new Error("Framebuffer incomplete: 0x" + status.toString(16));
    }
    context.bindFramebuffer(context.FRAMEBUFFER, null);
    return { fbo: fbo, tex: tex, w: w, h: h };
  };

  WebGLTreeRenderer.prototype._deleteTargetObject = function (target) {
    if (!target || !this.gl) return;
    try {
      this.gl.deleteFramebuffer(target.fbo);
      this.gl.deleteTexture(target.tex);
    } catch (error) { /* context may be lost */ }
  };

  WebGLTreeRenderer.prototype._destroyTargets = function () {
    if (!this.targets) return;
    this._deleteTargetObject(this.targets.particle);
    this._deleteTargetObject(this.targets.bloomA);
    this._deleteTargetObject(this.targets.bloomB);
    this._deleteTargetObject(this.targets.bg);
    this.targets = null;
  };

  WebGLTreeRenderer.prototype._initTargetsPlan = function (plan) {
    if (this.lost || !this.gl) return;
    var context = this.gl;
    this._destroyTargets();
    var useFloat = this.floatFbo;
    var particle, a, b;
    if (useFloat) {
      try {
        particle = this._createTarget(plan.particleW, plan.particleH, true);
        a = this._createTarget(plan.bloomW, plan.bloomH, true);
        b = this._createTarget(plan.bloomW, plan.bloomH, true);
      } catch (error) {
        useFloat = false;
        this.floatFbo = false;
        this._deleteTargetObject(particle);
        this._deleteTargetObject(a);
        this._deleteTargetObject(b);
        particle = a = b = null;
      }
    }
    if (!useFloat) {
      if (!particle) particle = this._createTarget(plan.particleW, plan.particleH, false);
      if (!a) a = this._createTarget(plan.bloomW, plan.bloomH, false);
      if (!b) b = this._createTarget(plan.bloomW, plan.bloomH, false);
    }
    var bg = this._createTarget(plan.bgW, plan.bgH, false);
    this.targets = { particle: particle, bloomA: a, bloomB: b, bg: bg, w: plan.backingW, h: plan.backingH, plan: plan };
    this._planKey = [plan.particleW, plan.particleH, plan.bgW, plan.bgH].join("x");
    this._bgDirty = true;
    this._bgRenderedAt = -1;
    context.bindFramebuffer(context.FRAMEBUFFER, null);
  };

  WebGLTreeRenderer.prototype._refreshTargets = function () {
    if (this.lost || !this.gl) return;
    var plan = this._computePlan(this.canvas.width, this.canvas.height);
    if (!this.targets || !this._samePlan(plan, this.targets.plan)) {
      this._initTargetsPlan(plan);
    }
    this._needsRender = true;
  };

  WebGLTreeRenderer.prototype._clearBufferObjects = function () {
    if (!this.gl) return;
    var context = this.gl;
    Object.keys(this.buffersByPreset).forEach(function (preset) {
      var map = this.buffersByPreset[preset];
      Object.keys(map).forEach(function (key) {
        var buffer = map[key];
        try {
          context.deleteVertexArray(buffer.vao);
          context.deleteBuffer(buffer.vbo);
        } catch (error) { /* noop */ }
      });
    }, this);
    this.buffersByPreset = {};
    this.buffers = null;
    if (this.vortexBuffers) {
      Object.keys(this.vortexBuffers).forEach(function (key) {
        var buffer = this.vortexBuffers[key];
        try {
          context.deleteVertexArray(buffer.vao);
          context.deleteBuffer(buffer.vbo);
        } catch (error) { /* noop */ }
      }, this);
    }
    this.vortexBuffers = null;
    if (this.crystalBuffers) {
      Object.keys(this.crystalBuffers).forEach(function (key) {
        var buffer = this.crystalBuffers[key];
        try { context.deleteVertexArray(buffer.vao); context.deleteBuffer(buffer.vbo); } catch (error) {}
      }, this);
    }
    this.crystalBuffers = null;
  };

  WebGLTreeRenderer.prototype._createPointBuffer = function (particleBuffer) {
    var context = this.gl;
    var vao = context.createVertexArray();
    var vbo = context.createBuffer();
    context.bindVertexArray(vao);
    context.bindBuffer(context.ARRAY_BUFFER, vbo);
    context.bufferData(context.ARRAY_BUFFER, particleBuffer.data, context.STATIC_DRAW);
    var stride = 40;
    context.enableVertexAttribArray(0);
    context.vertexAttribPointer(0, 3, context.FLOAT, false, stride, 0);
    context.enableVertexAttribArray(1);
    context.vertexAttribPointer(1, 4, context.FLOAT, false, stride, 12);
    context.enableVertexAttribArray(2);
    context.vertexAttribPointer(2, 3, context.FLOAT, false, stride, 28);
    context.bindVertexArray(null);
    return { vao: vao, vbo: vbo, count: particleBuffer.count };
  };

  WebGLTreeRenderer.prototype._activatePreset = function (preset) {
    var id = preset;
    if (!this.geometryByPreset[id]) {
      var keys = Object.keys(this.geometryByPreset);
      id = keys.length ? keys[0] : null;
    }
    this.geometry = id ? this.geometryByPreset[id] : null;
    this.buffers = id ? this.buffersByPreset[id] : null;
    this.activePresetId = id;
  };

  WebGLTreeRenderer.prototype._uploadGeometryFromPresets = function (presets, vortexGeo, crystalGeo) {
    if (this.lost || !this.gl) return;
    if (presets) this.geometryByPreset = presets;
    if (vortexGeo !== undefined) this.vortexGeometry = vortexGeo;
    if (crystalGeo !== undefined) this.crystalGeometry = crystalGeo;
    this._clearBufferObjects();
    var TM_PRESETS = TM.GEOMETRY_PRESETS;
    for (var p = 0; p < TM_PRESETS.length; p++) {
      var preset = TM_PRESETS[p];
      var geo = this.geometryByPreset[preset];
      if (!geo) continue;
      var map = {};
      for (var name in geo) {
        if (!Object.prototype.hasOwnProperty.call(geo, name)) continue;
        if (!geo[name] || !geo[name].data) continue;
        map[name] = this._createPointBuffer(geo[name]);
      }
      this.buffersByPreset[preset] = map;
    }
    if (this.vortexGeometry) {
      this.vortexBuffers = {};
      for (var vname in this.vortexGeometry) {
        if (!Object.prototype.hasOwnProperty.call(this.vortexGeometry, vname)) continue;
        var vb = this.vortexGeometry[vname];
        if (!vb || !vb.data) continue;
        this.vortexBuffers[vname] = this._createPointBuffer(vb);
      }
    }
    if (this.crystalGeometry) {
      this.crystalBuffers = {};
      for (var cname in this.crystalGeometry) {
        if (!Object.prototype.hasOwnProperty.call(this.crystalGeometry, cname)) continue;
        var cb = this.crystalGeometry[cname];
        if (cb && cb.data) this.crystalBuffers[cname] = this._createPointBuffer(cb);
      }
    }
    this.geometrySeed = this.geometryByPreset.frost ? this.geometryByPreset.frost.seed : this.config.tree.seed;
    this._activatePreset(this.config.scene.preset);
  };

  WebGLTreeRenderer.prototype.setGeometry = function (payload) {
    if (!payload) return;
    var presets = payload.presets || payload;
    var vortex = payload.vortex !== undefined ? payload.vortex : this.vortexGeometry;
    var crystal = payload.crystal !== undefined ? payload.crystal : this.crystalGeometry;
    this.geometryByPreset = presets;
    this.vortexGeometry = vortex;
    this.crystalGeometry = crystal;
    if (this.lost || !this.gl) return;
    this._uploadGeometryFromPresets(presets, vortex, crystal);
    this._activatePreset(this.config.scene.preset);
    this._needsRender = true;
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype._deleteGeometry = function () {
    this._clearBufferObjects();
    this.geometryByPreset = {};
    this.vortexGeometry = null;
    this.crystalGeometry = null;
    this.geometry = null;
  };

  WebGLTreeRenderer.prototype.setFocusRect = function (rect) {
    if (!rect) return;
    this.focusRect = {
      x: rect.x,
      y: rect.y,
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height)
    };
    this._needsRender = true;
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype.setConfig = function (rawConfig, alreadyNormalized) {
    var next = alreadyNormalized ? rawConfig : SL.normalizeConfig(rawConfig);
    var prev = this.config;
    var qualityChanged = next.scene.quality !== this.qualityMode;
    var presetChanged = next.scene.preset !== prev.scene.preset;
    var effectChanged = next.scene.effect !== prev.scene.effect;
    var backgroundChanged = next.scene.background !== prev.scene.background || next.scene.haze !== prev.scene.haze;
    this.config = next;
    this.orbit.setAuto(next.scene.autoRotate);
    this.orbit.setReducedMotion(this.reduced);
    if (qualityChanged) {
      this.qualityMode = next.scene.quality;
      if (this.qualityMode === "auto") this.qualityScale = 1;
      this._fastFrames = 0;
      this.fpsFrames = 0;
      this.fpsAccum = 0;
      this._refreshTargets();
    } else if (presetChanged || backgroundChanged) {
      this._bgDirty = true;
    }
    if (backgroundChanged) this._bgDirty = true;
    if (presetChanged) this._activatePreset(next.scene.preset);
    if (effectChanged) {
      this.effectStart = this.simTime;
      if (next.scene.effect !== "classic") this.growStart = this.simTime;
    }
    this._needsRender = true;
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype.setReducedMotion = function (reduced) {
    this.reduced = !!reduced;
    this.orbit.setReducedMotion(this.reduced);
    this._needsRender = true;
  };

  WebGLTreeRenderer.prototype.setPaused = function (paused) {
    paused = !!paused;
    this.paused = paused;
    this.orbit.setPaused(paused);
    if (paused) {
      this.orbit.settle();
    } else {
      this._needsRender = true;
    }
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype.replay = function () {
    this.growStart = this.simTime;
    this.effectStart = this.simTime;
    this._needsRender = true;
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype.requestRender = function () {
    this._needsRender = true;
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype.resetCamera = function () {
    this.orbit.reset();
  };

  WebGLTreeRenderer.prototype.setActive = function (active) {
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

  WebGLTreeRenderer.prototype._shouldContinue = function () {
    if (this._needsRender) return true;
    if (!this.paused) return true;
    if (this.orbit.pointers.size > 0) return true;
    if (this.orbit.isMoving()) return true;
    return false;
  };

  WebGLTreeRenderer.prototype._queueFrame = function () {
    if (this.raf || !this.active || this.destroyed || this.lost || !this._inViewport) return;
    var self = this;
    this.raf = requestAnimationFrame(function (now) {
      self.raf = 0;
      if (!self.active || self.destroyed || self.lost || !self._inViewport) return;
      self._frame(now);
      self._needsRender = false;
      if (self._shouldContinue()) self._queueFrame();
    });
  };

  WebGLTreeRenderer.prototype._kickLoop = function () {
    if (!this.active || this.destroyed || this.lost || !this._inViewport) return;
    if (this.raf) return;
    this.lastTime = performance.now();
    this._queueFrame();
  };

  WebGLTreeRenderer.prototype._startLoop = function () {
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype._stopLoop = function () {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  };

  WebGLTreeRenderer.prototype._frame = function (now) {
    var rawDt = this.lastTime ? (now - this.lastTime) / 1000 : 0.016;
    this.lastTime = now;
    var dt = Math.min(0.05, Math.max(0, rawDt));
    if (!this.paused) this.simTime += dt;
    this.orbit.update(dt);
    if (!this.targets) this._measure(true);
    if (this.geometry && this.buffers) {
      var info = this._renderScene({
        cssW: this.width,
        cssH: this.height,
        targetW: this.canvas.width,
        targetH: this.canvas.height,
        focusRect: this.focusRect
      });
      var photos = TM.computePhotoScreens(info.camera, info.framing, this.config.photos);
      this._photoCount = photos.length;
      this.onPhotos(photos);
    }
    if (this.qualityMode === "auto" && !this.paused && rawDt > 0 && rawDt < 0.2 && this.simTime > 2.0) {
      this.fpsAccum += rawDt;
      this.fpsFrames++;
      if (this.fpsFrames >= 45) {
        var avg = this.fpsAccum / this.fpsFrames;
        this.fpsAccum = 0;
        this.fpsFrames = 0;
        var wall = performance.now();
        if (avg > 0.03 && this.qualityScale > 0.52 && wall - this._lastQualityChange > 700) {
          this.qualityScale = Math.max(0.52, this.qualityScale - 0.16);
          this._lastQualityChange = wall;
          this._fastFrames = 0;
          this._refreshTargets();
          this._kickLoop();
        } else if (avg < 0.0175 && this.qualityScale < 1 && wall - this._lastQualityChange > 2400) {
          this._fastFrames++;
          if (this._fastFrames >= 2) {
            this.qualityScale = Math.min(1, this.qualityScale + 0.1);
            this._fastFrames = 0;
            this._lastQualityChange = wall;
            this._refreshTargets();
            this._kickLoop();
          }
        } else {
          this._fastFrames = 0;
        }
      }
    }
  };

  WebGLTreeRenderer.prototype._bindPointUniforms = function (info) {
    var context = this.gl;
    var u = this.point.uniforms;
    var config = this.config;
    var vortex = config.scene.effect === "vortex";
    var crystal = config.scene.effect === "crystal";
    var growSpan = vortex ? 4.2 : (crystal ? 3.0 : 3.8);
    var growDelay = crystal ? 4.0 : 0;
    var grow = info.forceGrow ? 1 : (this.reduced ? TM.clamp((this.simTime - this.growStart) / 0.78, 0, 1) : TM.clamp((this.simTime - this.growStart - growDelay) / growSpan, 0, 1));
    var effectTime = (info.forceGrow || this.reduced) ? 99 : Math.max(0, this.simTime - this.effectStart);
    var charge = 0, burst = 0, rejoin = 0, shock = 0;
    if (crystal && !info.forceGrow && !this.reduced) {
      var cs = TM.clamp((effectTime - 7.8) / 1.1, 0, 1);
      var co = TM.clamp((effectTime - 9.15) / 0.2, 0, 1);
      charge = cs * cs * (3 - 2 * cs) * (1 - co * co * (3 - 2 * co));
      var ex = TM.clamp((effectTime - 9.15) / 0.35, 0, 1);
      var expand = 1 - Math.pow(1 - ex, 3);
      var rj = TM.clamp((effectTime - 10.9) / 2.9, 0, 1);
      rejoin = rj * rj * (3 - 2 * rj);
      burst = expand * (1 - rejoin);
      shock = TM.clamp((effectTime - 9.12) / 1.15, 0, 1);
    }
    var accent = SL.hexToRgb(config.tree.accent);
    var weatherMode = config.scene.weather === "snow" ? 0 : (config.scene.weather === "motes" ? 1 : 2);
    context.useProgram(this.point.program);
    context.uniformMatrix4fv(u.uView, false, info.camera.view);
    context.uniformMatrix4fv(u.uProj, false, info.proj);
    context.uniform1f(u.uTime, this.simTime);
    context.uniform1f(u.uZoom, info.framing.zoom);
    context.uniform1f(u.uPointScale, info.particleH * 0.5 * TM.FOCAL * info.framing.zoom);
    context.uniform1f(u.uGrow, grow);
    context.uniform1f(u.uEffectTime, effectTime);
    context.uniform1f(u.uEffectSpeed, this.reduced ? 0.0 : 1.0);
    context.uniform1f(u.uBurst, burst);
    context.uniform1f(u.uCharge, charge);
    context.uniform1f(u.uRejoin, rejoin);
    context.uniform1f(u.uShock, shock);
    context.uniform1f(u.uWeatherMode, weatherMode);
    context.uniform1f(u.uWeatherSpeed, config.scene.speed / 100);
    context.uniform1f(u.uWind, config.scene.wind / 100);
    context.uniform1f(u.uBrightness, config.tree.brightness / 100);
    context.uniform2f(u.uShift, info.framing.shiftX, info.framing.shiftY);
    context.uniform3f(u.uAccent, accent[0], accent[1], accent[2]);
    context.uniform3f(u.uTopperPos, TM.TOPPER_POS[0], TM.TOPPER_POS[1], TM.TOPPER_POS[2]);
    context.uniform3f(u.uCamRight, info.camera.right[0], info.camera.right[1], info.camera.right[2]);
    context.uniform3f(u.uCamUp, info.camera.up[0], info.camera.up[1], info.camera.up[2]);
  };

  WebGLTreeRenderer.prototype._callPoints = function (buffer, count, mode, softness, tintAmount, tintGain, flare) {
    if (!buffer || count <= 0) return;
    var context = this.gl;
    var u = this.point.uniforms;
    context.uniform1f(u.uMode, mode);
    context.uniform1f(u.uSoftness, softness);
    context.uniform1f(u.uTintAmount, tintAmount);
    context.uniform1f(u.uTintGain, tintGain == null ? 1 : tintGain);
    context.uniform1f(u.uFlare, flare ? 1 : 0);
    context.bindVertexArray(buffer.vao);
    context.drawArrays(context.POINTS, 0, Math.min(buffer.count, Math.floor(count)));
  };

  WebGLTreeRenderer.prototype._renderScene = function (opts) {
    var context = this.gl;
    var config = this.config;
    var targets = this.targets;
    if (!targets) return null;
    var plan = targets.plan;
    var targetW = opts.targetW;
    var targetH = opts.targetH;
    var framing = TM.computeFraming(opts.focusRect || this.focusRect, opts.cssW, opts.cssH, this.orbit.zoom, config.tree.scale);
    var camera = TM.buildCamera(this.orbit);
    var proj = TM.perspective(TM.FOV_Y, opts.cssW / opts.cssH, TM.NEAR, TM.FAR);
    var info = {
      camera: camera, framing: framing, proj: proj,
      targetW: targetW, targetH: targetH, particleH: targets.particle.h,
      plan: plan, forceGrow: !!opts.forceGrow
    };
    var interval = 1 / Math.max(1, plan.bgHz);
    var updateBackground = !!opts.forceBackground || this._bgDirty || this._bgRenderedAt < 0 || (this.simTime - this._bgRenderedAt) >= interval;

    context.disable(context.DEPTH_TEST);
    context.disable(context.CULL_FACE);
    context.disable(context.BLEND);
    if (updateBackground) {
      context.bindFramebuffer(context.FRAMEBUFFER, targets.bg.fbo);
      context.viewport(0, 0, targets.bg.w, targets.bg.h);
      context.useProgram(this.scene.program);
      var su = this.scene.uniforms;
      context.uniform1f(su.uTime, this.simTime);
      context.uniform1f(su.uBackgroundMode, config.scene.background === "night" ? 0 : (config.scene.background === "aurora" ? 1 : (config.scene.background === "dusk" ? 2 : (config.scene.background === "nebula" ? 3 : 4))));
      context.uniform1f(su.uHaze, config.scene.haze / 100);
      context.uniform1f(su.uAspect, targetW / targetH);
      context.bindVertexArray(this.fsVao);
      context.drawArrays(context.TRIANGLES, 0, 3);
      this._bgRenderedAt = this.simTime;
      this._bgDirty = false;
    }

    var buffers = this.buffers;
    var geo = this.geometry;
    var q = this.qualityScale * plan.countScale;
    var mobile = this.isMobile;
    var vortex = config.scene.effect === "vortex";
    var crystal = config.scene.effect === "crystal";
    var vortexBuffers = this.vortexBuffers;
    var crystalBuffers = this.crystalBuffers;
    if (buffers && geo) {
      var scalar = (mobile ? 0.58 : 0.92) * q;
      context.bindFramebuffer(context.FRAMEBUFFER, targets.particle.fbo);
      context.viewport(0, 0, targets.particle.w, targets.particle.h);
      context.enable(context.BLEND);
      context.blendEquation(context.FUNC_ADD);
      context.blendFunc(context.ONE, context.ONE);
      context.clearColor(0, 0, 0, 0);
      context.clear(context.COLOR_BUFFER_BIT);
      this._bindPointUniforms(info);

      this._callPoints(buffers.ambient, Math.floor(geo.ambient.count * scalar), 5, 2.22, 0.0, 1.0);
      if (vortex && vortexBuffers && vortexBuffers.galaxy) {
        var galaxyCount = Math.floor(vortexBuffers.galaxy.count * Math.min(1, q) * (mobile ? 0.55 : 1));
        this._callPoints(vortexBuffers.galaxy, galaxyCount, 8, 2.15, 0.0, 1.0);
      } else if (!crystal) {
        this._callPoints(buffers.ground, Math.floor(geo.ground.count * scalar), 5, 2.05, 0.0, 1.0);
      }
      this._callPoints(buffers.tree, Math.floor(geo.tree.count * scalar), 0, 2.22, 0.0, 1.0);
      if (config.tree.ribbon) {
        this._callPoints(buffers.ribbon, geo.ribbon.count, 1, 2.52, 0.88, 1.02);
      }
      this._callPoints(buffers.lights, TM.clamp(config.tree.lightCount, 24, 72), 2, 2.5, 0.78, 1.05);
      if (config.tree.topper === "star") {
        this._callPoints(buffers.star, Math.floor(geo.star.count * (mobile ? 0.68 : 1) * q), 3, 2.25, 0.64, 1.06);
      } else if (config.tree.topper === "heart") {
        this._callPoints(buffers.heart, Math.floor(geo.heart.count * (mobile ? 0.68 : 1) * q), 3, 2.25, 0.64, 1.06);
      }
      if (vortex && vortexBuffers) {
        if (vortexBuffers.streams) {
          this._callPoints(vortexBuffers.streams, Math.floor(vortexBuffers.streams.count * Math.min(1, q) * (mobile ? 0.5 : 1)), 9, 2.38, 0.0, 1.0);
        }
        if (vortexBuffers.orbits && config.tree.topper !== "none") {
          this._callPoints(vortexBuffers.orbits, Math.floor(vortexBuffers.orbits.count * Math.min(1, q) * (mobile ? 0.72 : 1)), 7, 2.45, 0.0, 1.0);
        }
        if (vortexBuffers.sparkles) {
          this._callPoints(vortexBuffers.sparkles, Math.floor(vortexBuffers.sparkles.count * Math.min(1, q) * (mobile ? 0.82 : 1)), 10, 1.0, 0.0, 1.0, 1);
        }
      }
      if (crystal && crystalBuffers) {
        if (crystalBuffers.portal) {
          this._callPoints(crystalBuffers.portal, Math.floor(crystalBuffers.portal.count * Math.min(1, q) * (mobile ? 0.65 : 1)), 12, 2.15, 0.0, 1.0);
        }
        if (crystalBuffers.gift) {
          this._callPoints(crystalBuffers.gift, Math.floor(crystalBuffers.gift.count * Math.min(1, q) * (mobile ? 0.72 : 1)), 13, 2.25, 0.0, 1.0);
        }
        if (crystalBuffers.crystals) {
          this._callPoints(crystalBuffers.crystals, Math.floor(crystalBuffers.crystals.count * Math.min(1, q) * (mobile ? 0.82 : 1)), 11, 1.0, 0.0, 1.0);
        }
        if (crystalBuffers.heartHalo) {
          this._callPoints(crystalBuffers.heartHalo, Math.floor(crystalBuffers.heartHalo.count * Math.min(1, q) * (mobile ? 0.82 : 1)), 14, 2.0, 0.0, 1.0);
        }
        if (crystalBuffers.shock) {
          this._callPoints(crystalBuffers.shock, Math.floor(crystalBuffers.shock.count * Math.min(1, q) * (mobile ? 0.75 : 1)), 15, 2.0, 0.0, 1.0);
        }
      }
      if (config.scene.weather !== "none" && config.scene.intensity > 0) {
        var weatherCount = Math.floor(2000 * (config.scene.intensity / 100) * (mobile ? 0.64 : 1) * q);
        this._callPoints(buffers.snow, Math.min(geo.snow.count, weatherCount), 4, 2.72, 0.34, 1.0);
      }
      context.bindVertexArray(null);
      context.disable(context.BLEND);

      context.bindFramebuffer(context.FRAMEBUFFER, targets.bloomA.fbo);
      context.viewport(0, 0, targets.bloomA.w, targets.bloomA.h);
      context.useProgram(this.extract.program);
      context.activeTexture(context.TEXTURE0);
      context.bindTexture(context.TEXTURE_2D, targets.particle.tex);
      context.uniform1i(this.extract.uniforms.uSrc, 0);
      context.uniform2f(this.extract.uniforms.uHalfTexel, 1 / targets.particle.w, 1 / targets.particle.h);
      context.bindVertexArray(this.fsVao);
      context.drawArrays(context.TRIANGLES, 0, 3);

      context.useProgram(this.blur.program);
      context.bindFramebuffer(context.FRAMEBUFFER, targets.bloomB.fbo);
      context.bindTexture(context.TEXTURE_2D, targets.bloomA.tex);
      context.uniform1i(this.blur.uniforms.uSrc, 0);
      context.uniform2f(this.blur.uniforms.uDir, 1 / targets.bloomA.w, 0);
      context.drawArrays(context.TRIANGLES, 0, 3);

      context.bindFramebuffer(context.FRAMEBUFFER, targets.bloomA.fbo);
      context.bindTexture(context.TEXTURE_2D, targets.bloomB.tex);
      context.uniform2f(this.blur.uniforms.uDir, 0, 1 / targets.bloomA.h);
      context.drawArrays(context.TRIANGLES, 0, 3);
    }

    context.bindFramebuffer(context.FRAMEBUFFER, null);
    context.viewport(0, 0, targetW, targetH);
    context.useProgram(this.composite.program);
    var cu = this.composite.uniforms;
    context.activeTexture(context.TEXTURE0);
    context.bindTexture(context.TEXTURE_2D, targets.particle.tex);
    context.uniform1i(cu.uParticles, 0);
    context.activeTexture(context.TEXTURE1);
    context.bindTexture(context.TEXTURE_2D, targets.bloomA.tex);
    context.uniform1i(cu.uBloom, 1);
    context.activeTexture(context.TEXTURE2);
    context.bindTexture(context.TEXTURE_2D, targets.bg.tex);
    context.uniform1i(cu.uBackground, 2);
    context.uniform1f(cu.uTime, this.simTime);
    context.uniform1f(cu.uBloomStrength, (config.tree.glow / 100) * 1.22);
    context.uniform1f(cu.uExposure, 1.04);
    context.bindVertexArray(this.fsVao);
    context.drawArrays(context.TRIANGLES, 0, 3);
    context.bindVertexArray(null);
    context.activeTexture(context.TEXTURE2);
    context.bindTexture(context.TEXTURE_2D, null);
    context.activeTexture(context.TEXTURE1);
    context.bindTexture(context.TEXTURE_2D, null);
    context.activeTexture(context.TEXTURE0);
    context.bindTexture(context.TEXTURE_2D, null);
    return info;
  };

  WebGLTreeRenderer.prototype.snapshot = function (width, height, focusRect) {
    if (this.lost || !this.gl) return null;
    var context = this.gl;
    var canvas = this.canvas;
    var oldW = canvas.width;
    var oldH = canvas.height;
    var w = Math.max(2, Math.round(width));
    var h = Math.max(2, Math.round(height));
    var rect = focusRect || { x: w * 0.07, y: h * 0.035, width: w * 0.86, height: h * 0.61 };
    try {
      canvas.width = w;
      canvas.height = h;
      var fullPlan = this._computePlan(w, h, true);
      this._initTargetsPlan(fullPlan);
      var info = this._renderScene({
        cssW: w, cssH: h, targetW: w, targetH: h,
        focusRect: rect, forceGrow: true, forceBackground: true
      });
      context.finish();
      var out = document.createElement("canvas");
      out.width = w;
      out.height = h;
      out.getContext("2d").drawImage(canvas, 0, 0);
      var photos = TM.computePhotoScreens(info.camera, info.framing, this.config.photos);
      return { canvas: out, photos: photos, framing: info.framing };
    } finally {
      canvas.width = oldW;
      canvas.height = oldH;
      try {
        this._initTargetsPlan(this._computePlan(oldW, oldH));
      } catch (error) { /* noop */ }
      this.lastTime = performance.now();
      this._needsRender = true;
    }
  };

  WebGLTreeRenderer.prototype.getPhotoPositions = function () {
    var framing = TM.computeFraming(this.focusRect, this.width, this.height, this.orbit.zoom, this.config.tree.scale);
    var camera = TM.buildCamera(this.orbit);
    return TM.computePhotoScreens(camera, framing, this.config.photos);
  };

  WebGLTreeRenderer.prototype.destroy = function () {
    if (this.destroyed) return;
    this.active = false;
    this._stopLoop();
    clearTimeout(this.lostTimer);
    this.canvas.removeEventListener("webglcontextlost", this._onLost);
    this.canvas.removeEventListener("webglcontextrestored", this._onRestored);
    window.removeEventListener("resize", this._onResize);
    document.removeEventListener("visibilitychange", this._onVisibility);
    if (this._isMobileQuery.removeEventListener) this._isMobileQuery.removeEventListener("change", this._onMobileChange);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    if (this._viewObserver) this._viewObserver.disconnect();
    this.orbit.destroy();
    this._deleteGeometry();
    this._destroyTargets();
    this.destroyed = true;
  };

  SL.WebGLTreeRenderer = WebGLTreeRenderer;
})(window);

/* ── tree-2d.js ── */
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

/* ── audio.js ── */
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

/* ── story.js ── */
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

/* ── editor.js ── */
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

/* ── exporter.js ── */
(function (root) {
  "use strict";
  var SL = root.SL = root.SL || {};
  var POSTER_W = 1800;
  var POSTER_H = 2400;
  var FONT_CN = '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", serif';
  var FONT_UI = '"Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
  var FONT_HAND = '"Snell Roundhand", "STKaiti", "KaiTi", "Palatino Linotype", serif';

  function escapeInlineJSON(value) {
    return JSON.stringify(value)
      .replace(/</g, "\\u003c")
      .replace(/>/g, "\\u003e")
      .replace(/&/g, "\\u0026")
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029");
  }

  function collectInlineSources() {
    var runtimeEl = document.getElementById("app-runtime");
    if (!runtimeEl) return null;
    var workerEl = document.getElementById("geometry-worker-inline");
    return {
      runtime: runtimeEl.textContent,
      worker: workerEl ? workerEl.textContent : ""
    };
  }

  async function getRuntimeSources() {
    var inline = collectInlineSources();
    if (inline) return inline;
    var boot = root.__STARLETTER_BOOT__ || {};
    if (!boot.runtimeUrl || !boot.workerUrl || typeof root.fetch !== "function") {
      throw new Error("当前打开方式不支持生成离线网页，请使用网站版或根目录单文件版");
    }
    var responses = await Promise.all([
      root.fetch(boot.runtimeUrl, { cache: "force-cache" }),
      root.fetch(boot.workerUrl, { cache: "force-cache" })
    ]);
    if (!responses[0].ok || !responses[1].ok) throw new Error("无法读取导出所需的脚本资源，请检查网络后重试");
    return {
      runtime: await responses[0].text(),
      worker: await responses[1].text()
    };
  }

  function buildStandaloneHTML(mode, rawConfig, sources) {
    var config = SL.normalizeConfig(rawConfig);
    var template = document.getElementById("app-shell-template");
    var css = document.getElementById("app-styles").textContent;
    sources = sources || collectInlineSources();
    if (!sources) throw new Error("当前页面没有可直接内联的运行时资源");
    var runtime = sources.runtime;
    var worker = sources.worker || "";
    if (/<\/style/i.test(css)) throw new Error("样式表包含不安全的结束标签");
    if (/<\/script/i.test(runtime)) throw new Error("运行时包含不安全的结束标签");
    if (/<\/script/i.test(worker)) throw new Error("Worker 包含不安全的结束标签");
    var start = mode === "gift" ? "seal" : "tree";
    var title = mode === "gift" ? "冬夜星信 · 一封写给你的冬日来信" : "冬夜星信 · 可编辑的冬日来信";
    var boot = { mode: mode, config: config, start: start };
    return [
      "<!doctype html>",
      '<html lang="zh-CN">',
      "<head>",
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
      '<meta name="theme-color" content="#050912">',
      '<meta name="color-scheme" content="dark">',
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; worker-src blob:; font-src data:; connect-src \'none\'; media-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'">',
      "<title>" + title + "</title>",
      '<style id="app-styles">' + css + "</style>",
      "</head>",
      "<body>",
      '<a class="skip-link" href="#app-root">跳到主要内容</a>',
      '<div id="app-root"></div>',
      '<template id="app-shell-template">' + template.innerHTML + "</template>",
      "<script>window.__STARLETTER_BOOT__=" + escapeInlineJSON(boot) + ";<\/script>",
      '<script id="geometry-worker-inline" type="text/plain">' + worker + "<\/script>",
      '<script id="app-runtime">' + runtime + "<\/script>",
      "</body>",
      "</html>"
    ].join("\n");
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1800);
  }

  function drawFourPointStar(ctx, cx, cy, outer, inner, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 4;
      var r = i % 2 === 0 ? outer : inner;
      var x = cx + Math.cos(a) * r;
      var y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function wrapText(ctx, text, maxWidth) {
    var lines = [];
    var paragraphs = String(text == null ? "" : text).split("\n");
    var closing = "，。！？；：、）》】」』”’…,.!?;:)";
    for (var p = 0; p < paragraphs.length; p++) {
      var chars = Array.from(paragraphs[p]);
      if (!chars.length) {
        lines.push("");
        continue;
      }
      var current = "";
      for (var i = 0; i < chars.length; i++) {
        var ch = chars[i];
        var candidate = current + ch;
        if (current && ctx.measureText(candidate).width > maxWidth) {
          if (closing.indexOf(ch) >= 0) {
            lines.push(candidate);
            current = "";
          } else {
            lines.push(current);
            current = ch;
          }
        } else {
          current = candidate;
        }
      }
      if (current) lines.push(current);
    }
    return lines;
  }

  function drawPosterText(ctx, config) {
    var W = POSTER_W;
    var H = POSTER_H;
    var left = 150;
    var right = W - 150;
    var maxWidth = right - left;
    var accent = config.tree.accent || "#f3cf8b";

    // Top wordmark.
    drawFourPointStar(ctx, left + 17, 102, 21, 5.2, accent);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f6f0e5";
    ctx.font = "600 36px " + FONT_CN;
    ctx.fillText("冬夜星信", left + 53, 114);
    ctx.fillStyle = "rgba(234, 203, 151, 0.78)";
    ctx.font = "600 17px " + FONT_UI;
    ctx.fillText("N O Ë L   L E T T E R", left + 55, 146);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(215, 226, 237, 0.5)";
    ctx.font = "500 18px " + FONT_UI;
    ctx.fillText("A WINTER NIGHT · 12 / 25", right, 111);

    // Warm, legible bottom veil.
    var veil = ctx.createLinearGradient(0, H * 0.43, 0, H);
    veil.addColorStop(0, "rgba(4, 9, 17, 0)");
    veil.addColorStop(0.2, "rgba(4, 9, 17, 0.52)");
    veil.addColorStop(0.34, "rgba(4, 9, 17, 0.92)");
    veil.addColorStop(0.55, "rgba(3, 8, 15, 0.975)");
    veil.addColorStop(1, "rgba(3, 7, 13, 1)");
    ctx.fillStyle = veil;
    ctx.fillRect(0, H * 0.43, W, H * 0.57);

    // Fine rules.
    ctx.strokeStyle = "rgba(237, 201, 138, 0.34)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, 1510);
    ctx.lineTo(left + 66, 1510);
    ctx.stroke();

    var recipient = (config.letter.recipient || "").trim();
    var eyebrow = "A LETTER FOR  ·  " + (recipient || "你");
    ctx.textAlign = "left";
    ctx.fillStyle = accent;
    var eyebrowSize = 27;
    ctx.font = "600 " + eyebrowSize + "px " + FONT_UI;
    while (ctx.measureText(eyebrow).width > maxWidth && eyebrowSize > 18) {
      eyebrowSize--;
      ctx.font = "600 " + eyebrowSize + "px " + FONT_UI;
    }
    ctx.fillText(eyebrow, left, 1572);

    // Title: fit within two lines.
    var title = (config.letter.title || "").trim();
    var titleSize = 84;
    var titleLineHeight = 0;
    var titleLines = [];
    if (title) {
      for (var ts = 84; ts >= 50; ts -= 2) {
        ctx.font = "600 " + ts + "px " + FONT_CN;
        var trial = wrapText(ctx, title, maxWidth);
        if (trial.length <= 2) {
          titleSize = ts;
          titleLines = trial;
          break;
        }
      }
      if (!titleLines.length) {
        ctx.font = "600 " + titleSize + "px " + FONT_CN;
        titleLines = wrapText(ctx, title, maxWidth).slice(0, 2);
        var lastLine = titleLines[1] || titleLines[0];
        if (lastLine && lastLine.length > 1) {
          var cut = Array.from(lastLine);
          cut[cut.length - 1] = "…";
          if (titleLines.length === 2) titleLines[1] = cut.join("");
          else titleLines[0] = cut.join("");
        }
      }
      ctx.fillStyle = "#f7f1e7";
      ctx.font = "600 " + titleSize + "px " + FONT_CN;
      titleLineHeight = Math.round(titleSize * 1.36);
      for (var t = 0; t < titleLines.length; t++) {
        ctx.fillText(titleLines[t], left, 1700 + t * titleLineHeight);
      }
    }

    var bodyTop = title ? 1700 + (Math.max(1, titleLines.length) - 1) * titleLineHeight + 98 : 1688;
    var bodyLimit = 2205;
    var body = (config.letter.message || "").replace(/\s+$/, "");
    if (body) {
      var bodySize = 40;
      var bodyLineHeight = 72;
      var bodyLines = [];
      var maxLines = 1;
      for (var bs = 40; bs >= 28; bs -= 2) {
        ctx.font = "400 " + bs + "px " + FONT_CN;
        var trialLines = wrapText(ctx, body, maxWidth - 10);
        var lh = Math.round(bs * 1.82);
        if (bodyTop + trialLines.length * lh <= bodyLimit) {
          bodySize = bs;
          bodyLineHeight = lh;
          bodyLines = trialLines;
          break;
        }
      }
      if (!bodyLines.length) {
        bodySize = 28;
        bodyLineHeight = 51;
        ctx.font = "400 " + bodySize + "px " + FONT_CN;
        bodyLines = wrapText(ctx, body, maxWidth - 10);
        maxLines = Math.max(1, Math.floor((bodyLimit - bodyTop) / bodyLineHeight));
        if (bodyLines.length > maxLines) {
          bodyLines = bodyLines.slice(0, maxLines);
          var last = Array.from(bodyLines[bodyLines.length - 1] || "");
          if (last.length > 1) {
            last[last.length - 1] = "…";
            bodyLines[bodyLines.length - 1] = last.join("");
          }
        }
      }
      ctx.fillStyle = "rgba(219, 229, 239, 0.86)";
      ctx.font = "400 " + bodySize + "px " + FONT_CN;
      for (var b = 0; b < bodyLines.length; b++) {
        ctx.fillText(bodyLines[b], left, bodyTop + b * bodyLineHeight);
      }
    }

    // Footer + signature.
    ctx.strokeStyle = "rgba(237, 201, 138, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, 2238);
    ctx.lineTo(right, 2238);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(214, 226, 238, 0.56)";
    ctx.font = "500 22px " + FONT_UI;
    ctx.fillText("冬夜星信  ·  NOËL LETTER", left, 2304);
    ctx.fillStyle = "rgba(214, 226, 238, 0.38)";
    ctx.font = "400 19px " + FONT_UI;
    ctx.fillText("A little star tree, made of light and code.", left, 2344);

    var signature = (config.letter.signature || "").trim();
    var date = (config.letter.date || "").trim();
    ctx.textAlign = "right";
    if (signature) {
      ctx.fillStyle = accent;
      ctx.font = "italic 48px " + FONT_HAND;
      var sig = signature;
      while (ctx.measureText(sig).width > maxWidth * 0.55 && sig.length > 1) {
        sig = sig.slice(0, -1);
      }
      ctx.fillText(sig, right, 2308);
    }
    if (date) {
      ctx.fillStyle = "rgba(214, 226, 238, 0.56)";
      ctx.font = "400 23px " + FONT_UI;
      ctx.fillText(date, right, 2350);
    }
  }

  async function exportPoster(app) {
    var config = SL.normalizeConfig(app.config);
    var snapshot = app.renderer.snapshot(POSTER_W, POSTER_H, {
      x: POSTER_W * 0.055,
      y: POSTER_H * 0.035,
      width: POSTER_W * 0.89,
      height: POSTER_H * 0.585
    });
    if (!snapshot || !snapshot.canvas) throw new Error("当前渲染器无法生成海报");
    var poster = document.createElement("canvas");
    poster.width = POSTER_W;
    poster.height = POSTER_H;
    var ctx = poster.getContext("2d");
    ctx.drawImage(snapshot.canvas, 0, 0, POSTER_W, POSTER_H);

    // The hanging photographs are DOM ornaments on the live page; paint them into the keepsake poster too.
    if (config.photos.length && snapshot.photos) {
      for (var i = 0; i < snapshot.photos.length; i++) {
        var pin = snapshot.photos[i];
        var photo = config.photos[pin.index];
        if (!photo || !pin.facing) continue;
        var img = new Image();
        img.src = photo.dataUrl;
        try { await img.decode(); } catch (error) { continue; }
        var radius = 98 * pin.scale;
        ctx.save();
        ctx.globalAlpha = pin.opacity;
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, radius, 0, Math.PI * 2);
        ctx.closePath();
        ctx.save();
        ctx.clip();
        var side = Math.min(img.naturalWidth, img.naturalHeight);
        ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side,
          pin.x - radius, pin.y - radius, radius * 2, radius * 2);
        ctx.restore();
        ctx.lineWidth = Math.max(4, radius * 0.075);
        ctx.strokeStyle = "#f1d29a";
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "rgba(255, 248, 231, 0.65)";
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, radius - 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawPosterText(ctx, config);
    var blob = await new Promise(function (resolve, reject) {
      poster.toBlob(function (b) {
        if (b) resolve(b);
        else reject(new Error("浏览器未能生成 PNG 图片"));
      }, "image/png");
    });
    downloadBlob(blob, "冬夜星信-星树贺卡.png");
    return { filename: "冬夜星信-星树贺卡.png", bytes: blob.size };
  }

  async function exportType(app, type) {
    if (type === "gift-html" || type === "editable-html") {
      var gift = type === "gift-html";
      var sources = await getRuntimeSources();
      var html = buildStandaloneHTML(gift ? "gift" : "editable", app.config, sources);
      var filename = gift ? "冬夜星信-赠送版.html" : "冬夜星信-可编辑版.html";
      var blob = new Blob([html], { type: "text/html;charset=utf-8" });
      downloadBlob(blob, filename);
      return { filename: filename, bytes: blob.size };
    }
    if (type === "json") {
      var config = SL.normalizeConfig(app.config);
      var json = JSON.stringify(config, null, 2) + "\n";
      var jsonBlob = new Blob([json], { type: "application/json;charset=utf-8" });
      downloadBlob(jsonBlob, "冬夜星信-配置.json");
      return { filename: "冬夜星信-配置.json", bytes: jsonBlob.size };
    }
    if (type === "png") return exportPoster(app);
    throw new Error("未知的导出类型");
  }

  SL.Exporter = {
    POSTER_W: POSTER_W,
    POSTER_H: POSTER_H,
    escapeInlineJSON: escapeInlineJSON,
    getRuntimeSources: getRuntimeSources,
    buildStandaloneHTML: buildStandaloneHTML,
    downloadBlob: downloadBlob,
    exportType: exportType,
    exportPoster: exportPoster
  };
})(window);

/* ── main.js ── */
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
