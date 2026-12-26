import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { test, before, after, beforeEach, afterEach } from "node:test";
import { chromium } from "playwright";
import { createRequire } from "node:module";

let context, extension, popup, home, errors;
const directory = resolve("dist/chromium");
const axe = await readFile(
  createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  "utf8",
);
before(async () => {
  context = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    serviceWorkers: "block",
    viewport: { width: 1180, height: 840 },
    args: [
      "--disable-extensions-except=" + directory,
      "--load-extension=" + directory,
      "--disable-background-networking",
      "--lang=es",
    ],
  });
  context.setDefaultTimeout(10000);

  home = context.pages()[0];
  await home.goto("chrome://extensions");
  const id = await home.locator("extensions-item").first().getAttribute("id");
  extension = "chrome-extension://" + id + "/";
  context.on("page", (p) =>
    p.on("pageerror", (error) => errors.push(error.message)),
  );
});
after(async () => {
  await context?.close();
});

async function openPopup() {
  const p = await context.newPage();
  await p.goto(extension + "popup.html");
  await p.locator("#review:enabled").waitFor();
  return p;
}

beforeEach(async () => {
  errors = [];

  popup = await openPopup();
  await popup.evaluate(() => chrome.storage.local.clear());
  await popup.reload();
  await popup.locator("#review:enabled").waitFor();
});
afterEach(async () => {
  for (const p of context.pages()) if (p !== home) await p.close();
  assert.deepEqual(errors, []);
});
async function audit(p) {
  await p.evaluate(axe);
  const problems = await p.evaluate(async () =>
    (await axe.run()).violations.map((v) => [
      v.id,
      v.nodes.map((n) => n.target),
    ]),
  );
  assert.deepEqual(problems, []);
}

test("Inicio, ajustes y selección accesibles sin retirar nada", async () => {
  await audit(popup);
  if (process.env.SCREENSHOTS) {
    await mkdir("docs", { recursive: true });
    await popup.locator("body").screenshot({ path: "docs/ventana.png" });
  }
  await popup.locator("#filter").check();
  await popup.locator("summary").click();
  assert.ok(
    (await popup.locator("body").evaluate((b) => b.offsetHeight)) <= 600,
  );
  await popup.locator("#words").fill(" , , ");
  await popup.locator("#review").click();
  assert.ok(await popup.locator("#error").isVisible());
  await popup.locator("#words").fill("MÚSICA, lluvia");
  await popup.locator("#mode").selectOption("set");
  await popup.locator("#values").fill("0, 3");
  await popup.locator("#review").click();
  assert.ok(await popup.locator("#error").isVisible());
  await popup.locator("#values").fill("1, 3");
  await popup.locator("#pause").fill("0");
  await popup.locator("input[value=manual]").check();
  await popup.locator("summary").click();
  assert.ok(await popup.locator("#inspect").isVisible());
  assert.equal(context.pages().length, 2);
  assert.deepEqual(
    await popup.evaluate(() => chrome.storage.session.get(null)),
    {},
  );
});
test("Un enlace caducado nunca abre el perfil ni una confirmación", async () => {
  await popup.goto(extension + "review.html");
  await popup.waitForFunction(
    () =>
      document.querySelector("#status").textContent ===
      chrome.i18n.getMessage("expired"),
  );
  assert.ok(await popup.locator("#confirm").isHidden());
  assert.equal(context.pages().length, 2);
  await audit(popup);
});
test("El historial vacío no habilita acciones", async () => {
  await popup.goto(extension + "history.html");
  await popup.locator("#empty").waitFor();
  assert.ok(await popup.locator("#recover").isHidden());
  await audit(popup);
});
test("Las excepciones inválidas bloquean el diálogo y las válidas cambian el alcance", async () => {
  const initial = await popup.locator("#action").innerText();
  await popup.locator("#openRules").click();
  await popup.locator("#exclude").fill("#");
  await popup.locator("#rules .primary").click();
  assert.ok(await popup.locator("#badRules").isVisible());
  await popup.locator("#exclude").fill("#Música");
  await popup.locator("#rules .primary").click();
  assert.notEqual(await popup.locator("#action").innerText(), initial);
});
test("Prepara capturas de tienda sin datos de cuenta", async () => {
  await mkdir("dist/stores", { recursive: true });
  await popup.setViewportSize({ width: 1280, height: 800 });
  await popup.screenshot({ path: "dist/stores/inicio.png" });
  await popup.locator("#openRules").click();
  await popup.screenshot({ path: "dist/stores/filtros.png" });
});
test("Sin vídeos de TikTok no se habilita ninguna retirada", async () => {
  await popup.goto(extension + "manager.html");
  await audit(popup);
  for (const option of await popup.locator("#modes button").all()) {
    await option.click();
    await popup.locator("#scan").click();
    await popup.waitForFunction(
      () =>
        document.querySelector("#feedback").textContent ===
        chrome.i18n.getMessage("noControls"),
    );
    assert.ok(await popup.locator("#proceed").isDisabled());
    assert.equal(await popup.locator("#videos li").count(), 0);
  }
});
