import assert from "node:assert/strict";
import { readFile, mkdir, copyFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

const base = JSON.parse(await readFile("manifest.json", "utf8"));
const directory = "dist/stores";
await mkdir(directory, { recursive: true });
for (const [store, family] of [
  ["chrome", "chromium"],
  ["edge", "chromium"],
  ["amo", "firefox"],
]) {
  const zip = "dist/tiktok-" + base.version + "-" + family + ".zip";
  const entries = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" })
    .trim()
    .split("\n");
  const get = (file) => execFileSync("unzip", ["-p", zip, file]);
  const manifest = JSON.parse(get("manifest.json"));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, base.version);
  assert.deepEqual(manifest.host_permissions, ["https://www.tiktok.com/*"]);
  assert.deepEqual(manifest.permissions, ["scripting", "storage"]);
  assert.equal(
    manifest.content_security_policy.extension_pages,
    "default-src 'self'; object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'",
  );
  assert.ok(
    !manifest.update_url && !manifest.content_scripts && !manifest.background,
  );
  assert.equal(!!manifest.browser_specific_settings, store === "amo");
  for (const file of [
    "LICENSE",
    "LICENSE-MIT",
    "PRIVACY.md",
    manifest.action.default_popup,
    ...Object.values(manifest.icons),
  ])
    assert.ok(entries.includes(file), file);
  for (const file of entries) {
    assert.doesNotMatch(
      file,
      /(^\.|\/\.|^\/|\\|^tests\/|^tools\/|node_modules)/,
    );
    if (file.endsWith(".html"))
      assert.doesNotMatch(
        get(file).toString(),
        /<script\b[^>]*src=["'](?:https?:|\/\/|data:)/i,
      );
  }
  for (const [size, file] of Object.entries(manifest.icons)) {
    const icon = get(file);
    assert.equal(icon.readUInt32BE(16), Number(size));
    assert.equal(icon.readUInt32BE(20), Number(size));
  }
  const listings = {};
  for (const file of entries.filter((n) => n.endsWith("/messages.json"))) {
    const { appTitle, description } = JSON.parse(get(file));
    assert.ok(
      appTitle.message.length <= 45 && description.message.length <= 132,
    );
    listings[file.split("/")[1]] = {
      name: appTitle.message,
      description: description.message,
    };
  }
  assert.equal(Object.keys(listings).length, 7);
  const metadata = {
    store,
    version: base.version,
    sha256: createHash("sha256")
      .update(await readFile(zip))
      .digest("hex"),
    privacy: base.homepage_url + "/blob/main/PRIVACY.md",
    listings,
  };
  await copyFile(zip, directory + "/" + store + ".zip");
  await writeFile(
    directory + "/" + store + ".json",
    JSON.stringify(metadata, null, 2) + "\n",
  );
}
