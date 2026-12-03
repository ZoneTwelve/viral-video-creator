import { copyFileSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectDir = fileURLToPath(new URL("..", import.meta.url));
const config = JSON.parse(readFileSync(path.join(projectDir, "template.json"), "utf8"));
const source = readFileSync(path.join(projectDir, "composition.html.in"), "utf8");
const require = createRequire(import.meta.url);

function configText(key) {
  const value = key.split(".").reduce((current, part) => current?.[part], config);
  if (typeof value !== "string") throw new Error(`template.json: ${key} must be a string.`);
  return value;
}

function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function assetUrl(key) {
  const value = configText(key);
  const absolute = path.resolve(projectDir, value);
  const relative = path.relative(projectDir, absolute);
  if (path.isAbsolute(value) || relative === ".." || relative.startsWith(`..${path.sep}`) ||
      !statSync(absolute, { throwIfNoEntry: false })?.isFile()) {
    throw new Error(`template.json: ${key} must name a file inside the template, got "${value}".`);
  }
  return relative.split(path.sep).map(encodeURIComponent).join("/");
}

const assets = {
  "assets.handoff": assetUrl("assets.handoff"),
  "assets.returnKey": assetUrl("assets.returnKey"),
};
const soundtrack = configText("assets.audio")
  ? `<audio id="soundtrack" class="clip" src="${assetUrl("assets.audio")}" data-start="0"
           data-duration="19.2" data-track-index="1" data-volume="1" preload="auto"></audio>`
  : "";
const html = source.replace(/\{\{([a-z][\w.]*)\}\}/gi, (_, key) => {
  if (key === "soundtrack") return soundtrack;
  return assets[key] ?? escapeHtml(configText(key));
});

const vendor = path.join(projectDir, "assets/vendor");
mkdirSync(vendor, { recursive: true });
copyFileSync(require.resolve("gsap/dist/gsap.min.js"), path.join(vendor, "gsap.min.js"));
const output = path.join(projectDir, "index.html");
const temporaryOutput = `${output}.${process.pid}.tmp`;
writeFileSync(temporaryOutput, html);
renameSync(temporaryOutput, output);
