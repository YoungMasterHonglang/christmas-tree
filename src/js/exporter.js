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
