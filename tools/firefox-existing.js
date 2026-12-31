// Antes de enviar una versión, comprobar si Mozilla ya la firmó en un intento anterior.
// Reutilizar la autenticación de web-ext instalado por la tarea de firma.
import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const { JwtApiAuth } = await import(
  pathToFileURL(resolve(process.argv[2], "lib/util/submit-addon.js"))
);
const {
  version,
  browser_specific_settings: { gecko },
} = JSON.parse(await readFile("dist/firefox/manifest.json", "utf8"));
assert.equal(gecko.id, "likes-tiktok@alvarezjose.me");
assert.match(version, /^\d+\.\d+\.\d+$/);
const auth = new JwtApiAuth({
  apiKey: process.env.WEB_EXT_API_KEY,
  apiSecret: process.env.WEB_EXT_API_SECRET,
});
const origin = "https://addons.mozilla.org";
async function get(url) {
  assert.equal(new URL(url).origin, origin);
  return fetch(url, {
    headers: {
      Authorization: await auth.getAuthHeader(),
      "User-Agent": "GestorActividad-Firefox/1.0",
    },
    signal: AbortSignal.timeout(60000),
  });
}
const response = await get(
  origin + "/api/v5/addons/addon/" + gecko.id + "/versions/" + version + "/",
);
if (response.status === 404 && version !== "3.2.0") {
  console.log("Versión nueva para firma sin listar.");
} else {
  assert.equal(
    response.status,
    200,
    "Mozilla no devolvió los datos de la versión",
  );
  const detail = await response.json();
  assert.equal(detail.channel, "unlisted");
  assert.equal(detail.version, version);
  assert.equal(
    detail.file?.status,
    "public",
    "Firma todavía pendiente. Reintentar cuando Mozilla la apruebe.",
  );
  const download = await get(detail.file.url);
  assert.equal(download.status, 200, "No se pudo descargar la firma existente");
  const data = Buffer.from(await download.arrayBuffer());
  await mkdir("dist/signed", { recursive: true });
  await writeFile("dist/signed/mozilla.xpi", data, { flag: "wx" });
  console.log(
    "Se recuperó la versión sin listar " + version + " para verificarla.",
  );
}
