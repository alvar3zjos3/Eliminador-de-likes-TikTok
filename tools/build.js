import { mkdir, readFile, writeFile, cp, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const load = async (name) => JSON.parse(await readFile(name, "utf8"));
const base = await load("manifest.json");
const { version } = base;
if (version !== (await load("package.json")).version)
  throw new Error("Las versiones no coinciden");
const files = [
  "platform.js",
  "LICENSE",
  "LICENSE-MIT",
  "PRIVACY.md",
  "popup.html",
  "review.html",
  "popup.js",
  "review.js",
  "journal.js",
  "rules.js",
  "history.html",
  "history.js",
  "manager.html",
  "manager.js",
  "controls.js",
  "automation.js",
  "activity.js",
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
for (const family of ["chromium", "firefox", "safari"]) {
  const manifest = structuredClone(base);
  if (family !== "chromium") delete manifest.minimum_chrome_version;
  if (family === "firefox")
    manifest.browser_specific_settings = {
      gecko: {
        id: "likes-tiktok@alvarezjose.me",
        strict_min_version: "140.0",
        update_url:
          "https://raw.githubusercontent.com/alvar3zjos3/Eliminador-de-likes-TikTok/main/firefox/updates.json",
        data_collection_permissions: {
          required: [
            "authenticationInfo",
            "personallyIdentifyingInfo",
            "websiteActivity",
          ],
        },
      },
      gecko_android: { strict_min_version: "142.0" },
    };
  const path = resolve("dist", family);
  const zip = resolve("dist", "tiktok-" + version + "-" + family + ".zip");
  await rm(path, { recursive: true, force: true });
  await rm(zip, { force: true });
  await mkdir(path);
  for (const file of files) await cp(file, path + "/" + file);
  await writeFile(
    path + "/manifest.json",
    JSON.stringify(manifest, null, 2) + "\n",
  );
  execFileSync("zip", ["-Xq", zip, "manifest.json", ...files], { cwd: path });
  execFileSync("unzip", ["-tq", zip]);
}
