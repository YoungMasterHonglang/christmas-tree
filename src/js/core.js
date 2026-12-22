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
