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
      "--host-resolver-rules=MAP www.tiktok.com ~NOTFOUND",
      "--lang=es",
    ],
  });
  // Playwright se adjunta después de la navegación inicial de tabs.create.
  // Dar tiempo a interceptarla sin permitir resoluciones de red del sitio.
  await context.addInitScript(() => {
    if (location.protocol !== "chrome-extension:" || !chrome.tabs) return;
    const create = chrome.tabs.create.bind(chrome.tabs);
    chrome.tabs.create = async (options) => {
      if (!options.url.startsWith("https://www.tiktok.com/"))
        return create(options);
      const tab = await create({ url: "about:blank", active: false });
      await new Promise((resolve) => setTimeout(resolve, 300));
      return chrome.tabs.update(tab.id, { url: options.url });
    };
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

// Se sustituye TODO el tráfico del sitio. El código de la extensión sí se ejecuta
// en los mundos MAIN y aislado del navegador, incluida la lectura posterior.
for (const [kind, label, remove, reverse] of [
  ["likes", "Me gusta"],
  ["reposts", "Compartidos", "Deshacer republicación", "Republicar"],
  [
    "bookmarks",
    "Favoritos",
    "Quitar de favoritos. 12 añadidos a favoritos",
    "Añadir a favoritos",
  ],
])
  test(
    "Extensión instalada · automático de " + label,
    { timeout: 90000 },
    async (t) => {
      const writes = [];
      const views = [];
      const session =
        '<script>window.__$UNIVERSAL_DATA$__={__DEFAULT_SCOPE__:{"webapp.app-context":{csrfToken:"test",user:{uniqueId:"test",secUid:"one"}}}}</script>';
      const pattern = "https://www.tiktok.com/**";
      await context.route(pattern, async (route) => {
        const url = new URL(route.request().url());
        const html = (body) =>
          route.fulfill({
            contentType: "text/html; charset=utf-8",
            body: session + body,
          });
        if (url.pathname === "/profile")
          return html(`
    <button role="tab" aria-selected="true">Vídeos</button>
    <button role="tab" aria-controls="items" onclick="this.previousElementSibling.setAttribute('aria-selected','false');this.setAttribute('aria-selected','true');items.hidden=false">${label}</button>
    <div hidden id="items">
    <a href="/@a/video/111">A</a><a href="/@a/video/111?x=1">A</a>
    <a hidden href="/@a/video/222">B</a><a href="https://invalid.test/@a/video/333">C</a>
    </div>`);
        if (kind === "likes" && url.pathname === "/api/favorite/item_list/")
          return route.fulfill({
            json: {
              status_code: 0,
              itemList: [{ id: "111", author: { uniqueId: "a" } }],
              hasMore: false,
            },
          });
        if (kind === "likes" && url.pathname === "/api/commit/item/digg/") {
          writes.push(
            url.searchParams.get("type") === "0" &&
              route.request().method() === "POST"
              ? url.searchParams.get("aweme_id")
              : "wrong",
          );
          return route.fulfill({ json: { status_code: 0 } });
        }
        if (url.pathname === "/record") {
          writes.push(url.searchParams.get("id"));
          return route.fulfill({ body: "ok" });
        }
        if (url.pathname === "/@a/video/111") {
          views.push("111");
          if (kind === "likes")
            return html(
              '<script>window.__$UNIVERSAL_DATA$__.__DEFAULT_SCOPE__["webapp.video-detail"]={itemInfo:{itemStruct:{id:"111",digged:false}}}</script>',
            );
          return html(`<button onclick="fetch('/record?id=wrong')">Compartir</button>
        <button onclick="fetch('/record?id=111'); this.textContent='${reverse}'">${writes.length ? reverse : remove}</button>`);
        }
        return route.abort();
      });
      t.after(() => context.unroute(pattern));
      await popup.locator('input[value="' + kind + '"]').check();
      await popup.locator("summary").click();
      await popup.fill("#pause", "0");
      const next = context.waitForEvent("page", {
        predicate: (page) => page.url().startsWith(extension + "review"),
      });
      await popup.click("#review");
      const page = await next;
      await page.waitForSelector("#startAuto", { timeout: 15000 });
      assert.equal(await page.textContent("#handle"), "@test");
      assert.deepEqual(writes, []);
      await page.check("#keepAuto");
      await page.click("#startAuto");
      await page.waitForSelector("#stop[hidden]", {
        state: "attached",
        timeout: 55000,
      });
      const message = await page.textContent("#status");
      assert.equal(
        message,
        await page.evaluate(
          (k) => chrome.i18n.getMessage(k),
          kind === "likes" ? "finished" : "gridFinished",
        ),
      );
      assert.deepEqual(writes, ["111"]);
      assert.deepEqual(views, kind === "likes" ? ["111"] : ["111", "111"]);
      assert.equal(await page.textContent("#done"), "1");
      const { timeline, batch } = await page.evaluate(() =>
        chrome.storage.local.get(null),
      );
      assert.equal(timeline[0].kind, kind);
      assert.equal(timeline[0].done, 1);
      assert.equal(batch, null);
    },
  );
