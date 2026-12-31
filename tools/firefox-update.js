// Preparar el catálogo solo con el XPI devuelto por Mozilla, sin volver a empaquetarlo.
import assert from "node:assert/strict";
import { readFile, writeFile, copyFile, readdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

const base =
  "https://raw.githubusercontent.com/alvar3zjos3/Eliminador-de-likes-TikTok/main/firefox/";
const folder = "dist/signed";
const files = (await readdir(folder)).filter((f) => f.endsWith(".xpi"));
assert.equal(
  files.length,
  1,
  "Se requiere exactamente un XPI firmado por Mozilla",
);
const source = folder + "/" + files[0];
const manifest = JSON.parse(
  await readFile("dist/firefox/manifest.json", "utf8"),
);
const {
  version,
  browser_specific_settings: { gecko },
} = manifest;
assert.match(version, /^\d+\.\d+\.\d+$/);
assert.equal(gecko.id, "likes-tiktok@alvarezjose.me");
assert.equal(gecko.update_url, base + "updates.json");
const list = (f) =>
  execFileSync("unzip", ["-Z1", f], { encoding: "utf8" })
    .trim()
    .split("\n")
    .sort();
const expected = list("dist/tiktok-" + version + "-firefox.zip");
const signed = list(source);
assert.ok(signed.includes("META-INF/mozilla.rsa"));
assert.deepEqual(
  // web-ext puede guardar entradas de directorio vacías para las traducciones.
  signed.filter(
    (f) =>
      !f.startsWith("META-INF/") &&
      !(f.endsWith("/") && expected.some((name) => name.startsWith(f))),
  ),
  expected,
);
for (const name of expected) {
  const actual = execFileSync("unzip", ["-p", source, name]);
  const local = await readFile("dist/firefox/" + name);
  // Mozilla puede eliminar el salto final al firmar el manifiesto.
  // El XPI permanece intacto y todos los demás bytes deben coincidir.
  if (
    name === "manifest.json" &&
    local.at(-1) === 10 &&
    actual.length === local.length - 1
  )
    assert.deepEqual(actual, local.subarray(0, -1), name);
  else assert.deepEqual(actual, local, name);
}
const catalogue = JSON.parse(await readFile("firefox/updates.json", "utf8"));
const { updates } = catalogue.addons[gecko.id];
for (const old of updates) {
  const next = version.split(".").map(Number);
  const prev = old.version.split(".").map(Number);
  const different = next.findIndex((v, i) => v !== prev[i]);
  assert.ok(
    different >= 0 && next[different] > prev[different],
    "Versión duplicada o anterior",
  );
}
const name = "tiktok-" + version + "-firefox.xpi";
const hash = createHash("sha256")
  .update(await readFile(source))
  .digest("hex");
updates.unshift({
  version,
  update_link: base + name,
  update_hash: "sha256:" + hash,
  applications: { gecko: { strict_min_version: gecko.strict_min_version } },
});
await copyFile(source, "firefox/" + name);
await writeFile(
  "firefox/SHA256SUMS.txt",
  updates
    .map(
      (u) =>
        u.update_hash.slice(7) + "  " + u.update_link.split("/").pop() + "\n",
    )
    .join(""),
);
await writeFile(
  "firefox/updates.json",
  JSON.stringify(catalogue, null, 2) + "\n",
);
