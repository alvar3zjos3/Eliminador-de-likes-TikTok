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
test("Sin TikTok abierto se explica cómo iniciar y no se abren pestañas", async () => {
  assert.equal(await popup.locator('a[href="manager.html"]').count(), 0);
  await popup.click("#review");
  await popup.waitForSelector("#error");
  assert.equal(
    await popup.textContent("#error"),
    await popup.evaluate(() => chrome.i18n.getMessage("openTab")),
  );
  assert.equal(context.pages().length, 2);
});
// Se sustituye TODO el tráfico del sitio. El código de la extensión sí se ejecuta
// en los mundos MAIN y aislado del navegador, incluida la lectura posterior.
for (const [kind, label, rollback] of [
  ["likes", "Me gusta"],
  ["likes", "Me gusta revertido al recargar", true],
  ["reposts", "Compartidos"],
  ["bookmarks", "Favoritos"],
])
  test(
    "Extensión instalada · automático de " + label,
    { timeout: 90000 },
    async (t) => {
      const writes = [];
      const views = [];
      const session =
        '<script>window.__$UNIVERSAL_DATA$__={__DEFAULT_SCOPE__:{"webapp.app-context":{user:{uniqueId:"test",secUid:"one"}}}}</script>';
      const pattern = "https://www.tiktok.com/**";
      await context.route(pattern, async (route) => {
        const url = new URL(route.request().url());
        const html = (body) =>
          route.fulfill({
            contentType: "text/html; charset=utf-8",
            body: session + body,
          });
        if (url.pathname === "/foryou") return html("<main>Inicio</main>");
        if (url.pathname === "/@test")
          return html(`
    <button role="tab" aria-selected="true">Vídeos</button>
    <p role="tab" aria-selected="false" tabindex="0" data-e2e="${kind === "bookmarks" ? "favorites-tab" : "repost-tab"}" onclick="this.previousElementSibling.setAttribute('aria-selected','false');this.setAttribute('aria-selected','true');items.hidden=false">${label}</p>
    <div hidden id="items" data-e2e="${kind === "bookmarks" ? "favorites-item-list" : "user-repost-item-list"}">
    <a href="/@a/video/111">A</a><a href="/@a/video/111?x=1">A</a>
    <a hidden href="/@a/video/222">B</a><a href="https://invalid.test/@a/video/333">C</a>
    </div>`);
        if (kind === "likes" && url.pathname === "/api/favorite/item_list/")
          return route.fulfill({
            json: {
              status_code: 0,
              itemList: [
                {
                  id: "555",
                  author: { uniqueId: "a" },
                  imagePost: { images: [{}] },
                },
                { id: "111", author: { uniqueId: "a" } },
              ],
              hasMore: false,
            },
          });
        if (url.pathname === "/record") {
          writes.push(url.searchParams.get("id"));
          return route.fulfill({ body: "ok" });
        }
        if (url.pathname === "/@a/video/111") {
          views.push("111");
          if (kind === "likes")
            return html(
              `<button>Me gusta</button>
              <article data-e2e="recommend-list-item-container"><div role="button" aria-label="Dar me gusta a un vídeo\n12 me gusta" aria-pressed="${rollback || !writes.length}" data-e2e="like-icon" data-key-interaction="action_like" onclick="fetch('/record?id=111');this.setAttribute('aria-pressed','false')"><strong data-e2e="like-count">12</strong></div></article>
              <article data-e2e="recommend-list-item-container" style="position:absolute;top:150vh"><div role="button" data-e2e="like-icon" data-key-interaction="action_like" aria-pressed="true" onclick="fetch('/record?id=wrong')">More</div></article>`,
            );
          if (kind === "bookmarks")
            return html(`<article data-e2e="recommend-list-item-container">
          <div role="button" aria-label="Add to Favorites. 15 added to Favorites" data-e2e="favorite-icon" data-key-interaction="action_favorite"
            onclick="fetch('/record?id=111');this.querySelector('svg').style.color='rgba(255,255,255,0.9)'">
              <svg width="20" height="20" style="color:${writes.length ? "rgba(255,255,255,0.9)" : "rgb(250,206,21)"}"></svg>
              <strong data-e2e="favorite-count">15</strong>
          </div></article>`);
          return html(`
          <article><div data-key-interaction="action_share" role="button" data-e2e="share-icon" aria-expanded="false" onclick="this.setAttribute('aria-expanded','true');menu.hidden=false">Share video</div></article>
          <article style="position:absolute;top:200vh"><div data-key-interaction="action_share" role="button" data-e2e="share-icon" aria-expanded="false" onclick="fetch('/record?id=wrong')">Share video</div></article>
          <div id="menu" role="dialog" hidden>
          <button onclick="fetch('/record?id=wrong')">Share</button>
          <div data-e2e="share-repost" onclick="fetch('/record?id=111');menu.hidden=true"><p>${writes.length ? "Repost" : "Remove repost"}</p></div>
          </div>`);
        }
        return route.abort();
      });
      t.after(() => context.unroute(pattern));
      const original = await context.newPage();
      await original.goto("https://www.tiktok.com/foryou");
      await popup.bringToFront();
      const created = [];
      const listener = (p) => created.push(p);
      context.on("page", listener);
      t.after(() => context.off("page", listener));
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
      if (kind === "likes") await page.uncheck("#fastAuto");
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
          rollback
            ? "verifyResult"
            : kind === "likes"
              ? "finished"
              : "gridFinished",
        ),
      );
      assert.deepEqual(writes, ["111"]);
      assert.deepEqual(views, ["111", "111"]);
      assert.equal(created.length, 1);
      assert.equal(created[0], page);
      assert.equal(original.url(), "https://www.tiktok.com/@a/video/111");
      assert.equal(await page.textContent("#done"), rollback ? "0" : "1");
      const { timeline, batch } = await page.evaluate(() =>
        chrome.storage.local.get(null),
      );
      assert.equal(timeline[0].kind, kind);
      assert.equal(timeline[0].done, rollback ? 0 : 1);
      if (rollback) {
        assert.equal(await page.textContent("#failed"), "1");
        assert.equal(timeline[0].uncertain, 1);
        return;
      }
      assert.equal(batch, null);
    },
  );

test("Favoritos · Revisar colecciones es de solo lectura y distingue ambos contadores", async (t) => {
  const pattern = "https://www.tiktok.com/**";
  const seen = [];
  await context.route(pattern, (route) => {
    const url = new URL(route.request().url());
    seen.push(url.pathname);
    return route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `
    <script>window.__$UNIVERSAL_DATA$__={__DEFAULT_SCOPE__:{"webapp.app-context":{user:{uniqueId:"test",secUid:"one"}}}}</script>
    <main>
     <button role="tab" aria-selected="true">Vídeos</button>
     <button role="tab" aria-controls="saved" onclick="this.previousElementSibling.setAttribute('aria-selected','false');this.setAttribute('aria-selected','true');saved.hidden=false"><span data-e2e="user-tab-favorite">Favoritos</span></button>
     <div id="saved" hidden>
      <button onclick="fetch('/wrong')">Crear una nueva colección</button>
      <button aria-selected="true" onclick="fetch('/wrong')">Publicaciones 500</button>
      <button aria-selected="false" aria-controls="folders" onclick="this.previousElementSibling.setAttribute('aria-selected','false');this.setAttribute('aria-selected','true');folders.hidden=false">Colecciones <span>2</span></button>
      <a href="/@a/video/111">Test</a>
      <div data-e2e="collection-item-list" id="folders" hidden>
      <a href="/@test/collection/musica-11">Música</a>
      <a href="/@test/collection/juegos-22">Juegos</a>
      <a href="/@another/collection/other-33">Otra cuenta</a>
      <a href="https://example.com/collection/other-44">Otro sitio</a>
      </div>
     </div>
    </main>`,
    });
  });
  t.after(() => context.unroute(pattern));
  const original = await context.newPage();
  await original.goto("https://www.tiktok.com/@test");
  await popup.bringToFront();
  assert.ok(await popup.locator("#reviewCollections").isHidden());
  await popup.check("input[value=bookmarks]");
  await audit(popup);
  const result = context.waitForEvent("page", {
    predicate: (p) => p.url().startsWith(extension + "review"),
  });
  await popup.click("#reviewCollections");
  const page = await result;
  await page.waitForSelector("#folders li");
  assert.deepEqual(await page.locator("#folders a").allTextContents(), [
    "Música",
    "Juegos",
  ]);
  assert.match(await page.textContent("#status"), /2 \/ 2/);
  assert.ok(await page.locator("#confirm").isHidden());
  assert.ok(await page.locator("#startAuto").isHidden());
  assert.deepEqual(seen, ["/@test"]);
});
test("Sin conexión a la lista, Manual lee únicamente los vídeos de la pestaña Me gusta", async (t) => {
  const pattern = "https://www.tiktok.com/**";
  const paths = [];
  await context.route(pattern, (route) => {
    const url = new URL(route.request().url());
    paths.push(url.pathname);
    if (url.pathname === "/api/favorite/item_list/")
      return route.fulfill({ status: 503, body: "Unavailable" });
    return route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `
      <script>window.__$UNIVERSAL_DATA$__={__DEFAULT_SCOPE__:{"webapp.app-context":{user:{uniqueId:"test",secUid:"one"}}}}</script>
      <p role="tab" data-e2e="liked-tab" aria-selected="false" onclick="this.setAttribute('aria-selected','true');liked.hidden=false">Liked</p>
      <div data-e2e="user-post-item-list"><a href="/@a/video/444">Own</a></div>
      <div data-e2e="user-liked-item-list" hidden id="liked"><a href="/@a/photo/555">Photo</a><a href="/@a/video/777">Video</a></div>
    `,
    });
  });
  t.after(() => context.unroute(pattern));
  const original = await context.newPage();
  await original.goto("https://www.tiktok.com/foryou");
  await popup.bringToFront();
  await popup.check("input[value=manual]");
  const result = context.waitForEvent("page", {
    predicate: (p) => p.url().startsWith(extension + "review"),
  });
  await popup.click("#review");
  const page = await result;
  await page.waitForSelector("#list a", { timeout: 20000 });
  assert.deepEqual(
    await page
      .locator("#list a")
      .evaluateAll((links) => links.map((a) => a.pathname)),
    ["/@a/video/777"],
  );
  assert.deepEqual(paths, ["/foryou", "/api/favorite/item_list/", "/@test"]);
});

test("Comprobar conexión distingue las tres listas y permite volver sin abrir otra pestaña", async (t) => {
  const pattern = "https://www.tiktok.com/**";
  const paths = [];
  await context.route(pattern, (route) => {
    const url = new URL(route.request().url());
    paths.push(url.pathname);
    if (url.pathname === "/foryou")
      return route.fulfill({
        contentType: "text/html",
        body: '<script>window.__$UNIVERSAL_DATA$__={__DEFAULT_SCOPE__:{"webapp.app-context":{user:{uniqueId:"test",secUid:"one"}}}}</script>',
      });
    return route.fulfill({
      json: {
        status_code: 0,
        itemList: [
          {
            id: url.pathname.includes("repost") ? "88" : "99",
            author: { uniqueId: "a" },
            desc: "prueba",
          },
        ],
        hasMore: false,
      },
    });
  });
  t.after(() => context.unroute(pattern));
  const original = await context.newPage();
  await original.goto("https://www.tiktok.com/foryou");
  await popup.bringToFront();
  const next = context.waitForEvent("page", {
    predicate: (p) => p.url().startsWith(extension + "review"),
  });
  await popup.click("#inspect");
  const panel = await next;
  await panel.waitForSelector("#checkHeart");
  for (const [kind, id] of [
    ["reposts", "88"],
    ["bookmarks", "99"],
  ]) {
    await panel.click("#menu");
    await panel.waitForSelector("#inspect:enabled");
    await panel.check('input[value="' + kind + '"]');
    await panel.click("#inspect");
    await panel.waitForSelector("#list a");
    assert.ok(
      (await panel.locator("#list a").first().getAttribute("href")).endsWith(
        "/" + id,
      ),
    );
    assert.equal(await panel.locator("#stop").isVisible(), false);
    assert.equal(await panel.locator("#checkHeart").isVisible(), false);
    assert.equal(
      context.pages().filter((p) => p.url().startsWith(extension + "review"))
        .length,
      1,
    );
  }
  await panel.click("#menu");
  await panel.waitForSelector("#review:enabled");
  assert.ok(await panel.isChecked('input[value="bookmarks"]'));
  assert.deepEqual(paths, [
    "/foryou",
    "/api/favorite/item_list/",
    "/api/repost/item_list/",
    "/api/user/collect/item_list/",
  ]);
});

test(
  "Modo rápido instalado verifica grupos y no abre reproductores",
  { timeout: 45000 },
  async (t) => {
    const pattern = "https://www.tiktok.com/**";
    const ids = ["11", "22", "33", "44"];
    const posts = [],
      lists = [],
      views = [];
    await context.route(pattern, (route) => {
      const request = route.request(),
        url = new URL(request.url());
      if (url.pathname === "/api/favorite/item_list/") {
        lists.push(ids.slice());
        return route.fulfill({
          json: {
            status_code: 0,
            itemList: ids.map((id) => ({ id, author: { uniqueId: "a" } })),
            hasMore: false,
          },
        });
      }
      if (url.pathname === "/api/commit/item/digg/") {
        const id = url.searchParams.get("aweme_id");
        posts.push([
          request.method(),
          id,
          url.searchParams.get("type"),
          request.headers()["tt-csrf-token"] === "test-only",
        ]);
        if (ids.includes(id)) ids.splice(ids.indexOf(id), 1);
        return route.fulfill({ json: { status_code: 0, is_digg: 0 } });
      }
      views.push(url.pathname);
      return route.fulfill({
        contentType: "text/html",
        body: '<script>window.__$UNIVERSAL_DATA$__={__DEFAULT_SCOPE__:{"webapp.app-context":{csrfToken:"test-only",user:{uniqueId:"test",secUid:"one"}}}}</script>',
      });
    });
    t.after(() => context.unroute(pattern));
    const source = await context.newPage();
    await source.goto("https://www.tiktok.com/foryou");
    await popup.bringToFront();
    await popup.click("summary");
    await popup.fill("#min", "1");
    await popup.fill("#max", "1");
    const next = context.waitForEvent("page", {
      predicate: (p) => p.url().startsWith(extension + "review"),
    });
    await popup.click("#review");
    const panel = await next;
    await panel.waitForSelector("#fastAuto");
    assert.deepEqual(posts, []);
    await panel.check("#keepAuto");
    await panel.click("#startAuto");
    await panel.waitForSelector("#stop[hidden]", {
      state: "attached",
      timeout: 30000,
    });
    assert.equal(await panel.textContent("#done"), "4");
    assert.equal(await panel.textContent("#failed"), "0");
    assert.deepEqual(views, ["/foryou"]);
    assert.deepEqual(
      posts,
      ["11", "22", "33", "44"].map((id) => ["POST", id, "0", true]),
    );
    assert.deepEqual(lists.slice(-2), [["22", "33", "44"], []]);
    const saved = await panel.evaluate(() => chrome.storage.local.get(null));
    assert.equal(saved.timeline[0].done, 4);
    assert.equal(saved.timeline[0].uncertain, 0);
    assert.equal(saved.batch, null);
    assert.ok(!JSON.stringify(saved).includes("test-only"));
  },
);

test(
  "Tres Me gusta aún presentes pausan la cola. Continuar excluye los intentos previos",
  { timeout: 80000 },
  async (t) => {
    const pattern = "https://www.tiktok.com/**";
    const posts = [],
      views = [];
    const ids = ["1", "2", "3", "4", "5"];
    await context.route(pattern, (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/favorite/item_list/")
        return route.fulfill({
          json: {
            status_code: 0,
            itemList: ids.map((id) => ({ id, author: { uniqueId: "test" } })),
            hasMore: false,
          },
        });
      if (url.pathname === "/api/commit/item/digg/") {
        const id = url.searchParams.get("aweme_id");
        posts.push(id);
        if (Number(id) > 3) ids.splice(ids.indexOf(id), 1);
        return route.fulfill({ body: "" });
      }
      views.push(url.pathname);
      const token = url.pathname === "/@test" ? 'csrfToken:"test-only",' : "";
      return route.fulfill({
        contentType: "text/html",
        body:
          '<script>window.__$UNIVERSAL_DATA$__={__DEFAULT_SCOPE__:{"webapp.app-context":{' +
          token +
          'user:{uniqueId:"test",secUid:"one"}}}}</script>',
      });
    });
    t.after(() => context.unroute(pattern));
    const source = await context.newPage();
    await source.goto("https://www.tiktok.com/foryou");
    await popup.bringToFront();
    await popup.click("summary");
    await popup.fill("#min", "1");
    await popup.fill("#max", "1");
    const next = context.waitForEvent("page", {
      predicate: (p) => p.url().startsWith(extension + "review"),
    });
    await popup.click("#review");
    const panel = await next;
    await panel.check("#keepAuto");
    await panel.click("#startAuto");
    await panel.waitForFunction(
      () =>
        document.querySelector("#status").textContent ===
        chrome.i18n.getMessage("batchStalled"),
      undefined,
      { timeout: 48000 },
    );
    assert.deepEqual(posts, ["1", "2", "3"]);
    assert.equal(await panel.textContent("#failed"), "3");
    assert.match(await panel.textContent("#pause"), /· 2$/);
    await panel.click("#pause");
    await panel.waitForSelector("#stop[hidden]", {
      state: "attached",
      timeout: 20000,
    });
    assert.deepEqual(views, ["/foryou", "/@test"]);
    assert.deepEqual(posts, ["1", "2", "3", "4", "5"]);
    assert.equal(await panel.textContent("#done"), "2");
    const saved = await panel.evaluate(() => chrome.storage.local.get(null));
    assert.equal(saved.timeline[0].done, 2);
    assert.equal(saved.timeline[0].uncertain, 3);
    assert.equal(saved.batch.next, 5);
  },
);
