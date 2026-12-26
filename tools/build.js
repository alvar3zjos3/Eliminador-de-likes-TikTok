import { mkdir, readFile, rename, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const load = async (name) => JSON.parse(await readFile(name, "utf8"));
const { version } = await load("manifest.json");
if (version !== (await load("package.json")).version)
  throw new Error("Las versiones no coinciden");
const files = [
  "manifest.json",
  "LICENSE",
  "PRIVACY.md",
  "popup.html",
  "review.html",
  "popup.js",
  "review.js",
  "common.js",
  "core.js",
  "tiktok.js",
  "styles.css",
  "heart.svg",
  "icon16.png",
  "icon48.png",
  "icon128.png",
  ...["es", "de", "fr", "id", "ms", "pt_BR", "tr"].map(
    (lang) => "_locales/" + lang + "/messages.json",
  ),
];
await mkdir("dist", { recursive: true });

for (const file of files) {
  if (file.endsWith(".js")) execFileSync(process.execPath, ["--check", file]);
}
const archive = resolve("dist/tiktok-" + version + ".zip");
await rm("dist/package.zip", { force: true });
execFileSync("zip", ["-Xq", "dist/package.zip", ...files]);
await rename("dist/package.zip", archive);
await rm("dist/extension", { recursive: true, force: true });
execFileSync("unzip", ["-oq", archive, "-d", "dist/extension"]);
