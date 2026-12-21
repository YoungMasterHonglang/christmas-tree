import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { gzipSync, brotliCompressSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cssFiles = ["base.css", "story.css", "workspace.css"];
const runtimeFiles = [
  "core.js",
  "tree-common.js",
  "geometry-provider.js",
  "tree-gl.js",
  "tree-2d.js",
  "audio.js",
  "story.js",
  "editor.js",
  "exporter.js",
  "main.js"
];
const workerFiles = ["tree-common.js", "geometry-worker.js"];
const DEPLOY_DIR = "博客圣诞树";
const WEB_CSP = "default-src 'none'; img-src 'self' data: blob:; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; worker-src 'self' blob:; font-src data:; connect-src 'self'; media-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
const FAVICON = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\"><rect width=\"64\" height=\"64\" rx=\"16\" fill=\"#081220\"/><path d=\"M32 9l5.6 17.4L55 32l-17.4 5.6L32 55l-5.6-17.4L9 32l17.4-5.6z\" fill=\"#f1cd8e\"/></svg>\n";

function stripBom(text) {
  return text.replace(/^\uFEFF/, "");
}

function hash(text) {
  return createHash("sha256").update(text).digest("hex").slice(0, 10);
}

async function readPart(dir, file) {
  return stripBom(await readFile(path.join(root, "src", dir, file), "utf8")).trim();
}

async function main() {
  const cssParts = [];
  for (const file of cssFiles) cssParts.push(`/* ── ${file} ── */\n${await readPart("styles", file)}`);
  const runtimeParts = [];
  for (const file of runtimeFiles) runtimeParts.push(`/* ── ${file} ── */\n${await readPart("js", file)}`);
  const workerParts = [];
  for (const file of workerFiles) workerParts.push(`/* ── ${file} ── */\n${await readPart("js", file)}`);
  const css = cssParts.join("\n\n") + "\n";
  const runtime = runtimeParts.join("\n\n") + "\n";
  const worker = workerParts.join("\n\n") + "\n";
  for (const [label, text] of [["CSS", css], ["runtime", runtime], ["worker", worker]]) {
    if (new RegExp("<\\/script", "i").test(text) && label !== "CSS") throw new Error(`${label} contains a literal closing script tag.`);
  }
  if (/<\/style/i.test(css)) throw new Error("CSS contains a closing style tag.");

  const template = stripBom(await readFile(path.join(root, "src", "index.html"), "utf8"));
  for (const marker of ["/*__STYLES__*/", "/*__RUNTIME__*/", "/*__WORKER__*/"]) {
    if (!template.includes(marker)) throw new Error(`Source template is missing ${marker}.`);
  }

  // 1) Standalone offline file at the repository root.
  const standalone = template
    .replace("/*__STYLES__*/", () => css)
    .replace("/*__WORKER__*/", () => worker)
    .replace("/*__RUNTIME__*/", () => runtime);
  await writeFile(path.join(root, "index.html"), standalone, "utf8");

  // 2) Web deployment folder: inline CSS/shell/boot, one cached hashed runtime + worker.
  const appName = `app.${hash(runtime)}.js`;
  const workerName = `tree-worker.${hash(worker)}.js`;
  const deployDir = path.join(root, DEPLOY_DIR);
  const assetsDir = path.join(deployDir, "assets");
  await mkdir(deployDir, { recursive: true });
  await rm(assetsDir, { recursive: true, force: true });
  await mkdir(assetsDir, { recursive: true });
  await writeFile(path.join(assetsDir, appName), runtime, "utf8");
  await writeFile(path.join(assetsDir, workerName), worker, "utf8");
  await writeFile(path.join(assetsDir, "favicon.svg"), FAVICON, "utf8");

  const boot = { mode: "main", runtimeUrl: `assets/${appName}`, workerUrl: `assets/${workerName}` };
  const bootScript = `<script>window.__STARLETTER_BOOT__=${JSON.stringify(boot)};</script>`;
  const shellBoot = `<script>(function(){var r=document.getElementById("app-root"),t=document.getElementById("app-shell-template");if(r&&t&&!r.firstElementChild)r.appendChild(t.content.cloneNode(true));})();</script>`;
  const externalScript = `<script defer src="assets/${appName}"></script>`;
  const workerBlock = /<script id="geometry-worker-inline" type="text\/plain">\/\*__WORKER__\*\/<\/script>\s*/;
  const runtimeBlock = /<script id="app-runtime">\/\*__RUNTIME__\*\/<\/script>/;
  if (!workerBlock.test(template) || !runtimeBlock.test(template)) throw new Error("Source template blocks do not match the build manifest.");
  let web = template
    .replace("/*__STYLES__*/", () => css)
    .replace(/<meta http-equiv="Content-Security-Policy" content="[^"]*">/, `<meta http-equiv="Content-Security-Policy" content="${WEB_CSP}">`)
    .replace(/<link rel="icon"[^>]*>/, '<link rel="icon" type="image/svg+xml" href="assets/favicon.svg">')
    .replace(workerBlock, "")
    .replace(runtimeBlock, () => `${bootScript}\n  ${shellBoot}\n  ${externalScript}`);
  const webIndex = path.join(deployDir, "index.html");
  await writeFile(webIndex, web, "utf8");

  const raw = Buffer.byteLength(web, "utf8") + Buffer.byteLength(runtime, "utf8") + Buffer.byteLength(worker, "utf8");
  const gz = gzipSync(Buffer.from(web)).length + gzipSync(Buffer.from(runtime), { level: 9 }).length + gzipSync(Buffer.from(worker), { level: 9 }).length;
  const br = brotliCompressSync(Buffer.from(web)).length + brotliCompressSync(Buffer.from(runtime)).length + brotliCompressSync(Buffer.from(worker)).length;
  console.log(`Standalone: index.html — ${(Buffer.byteLength(standalone) / 1024).toFixed(1)} KB`);
  console.log(`Web: ${DEPLOY_DIR}/index.html + assets/${appName} + assets/${workerName}`);
  console.log(`Web transfer estimate: raw ${(raw / 1024).toFixed(1)} KB, gzip ${(gz / 1024).toFixed(1)} KB, brotli ${(br / 1024).toFixed(1)} KB`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
