import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { defaults } from "../core.js";

let browser;
before(async () => {
  browser = await chromium.launch({
    channel: "chromium",
    executablePath: process.env.CHROMIUM_BINARY || undefined,
  });
});
after(async () => browser?.close());

const root = new URL("../dist/chromium/", import.meta.url);
const messages = JSON.parse(
  await readFile(new URL("_locales/es/messages.json", root)),
);
async function setup(t, strategy, options = {}) {
  const page = await browser.newPage();
  t.after(() => page.close());
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (
      url.origin !== "https://extension.test" ||
      !/^\/[\w.-]+$/.test(url.pathname)
    )
      return route.abort();
    return route.fulfill({
      path: new URL(url.pathname.slice(1), root).pathname,
    });
  });
  const key = crypto.randomUUID();
  await page.addInitScript(
    ({ key, messages, job, options }) => {
      const session = { [key]: { ...job, created: Date.now() } };
      const saved = (window.saved = options.saved || {});
      window.writes = [];
      window.reads = [];
      window.browser = {
        i18n: { getMessage: (key) => messages[key]?.message },
        storage: {
          session: {
            get: async () => session,
            remove: async (k) => delete session[k],
          },
          local: {
            get: async () => structuredClone(saved),
            set: async (data) => Object.assign(saved, structuredClone(data)),
          },
        },
        tabs: {
          create: async () => ({ id: 9 }),
          get: async () => ({
            url: "https://www.tiktok.com/profile",
            status: "complete",
          }),
        },
        scripting: {
          executeScript: async ({ world, args }) => {
            const reply = (result) => [
              { frameId: 0, documentId: "doc", result },
            ];
            if (world === "MAIN")
              return reply({
                uniqueId: "test",
                secUid: window.switched ? "different" : "one",
              });
            const [{ cursor, id }] = args;
            if (id) {
              window.writes.push(id);
              return reply({ ok: true });
            }
            window.reads.push(cursor);
            if (cursor !== "0" && options.slow)
              await new Promise((resolve) => (window.releasePage = resolve));
            const itemList = (
              cursor === "0" ? ["11", "22", "33", "11"] : ["44"]
            ).map((id) => ({ id, desc: "test " + id }));
            return reply({
              ok: true,
              itemList,
              hasMore: cursor === "0" && !options.single,
              cursor: "2",
            });
          },
        },
      };
    },
    {
      key,
      messages,
      job: {
        strategy,
        resumeId: options.saved?.batch.id,
        mode: "all",
        words: "",
        advanced: { exclude: "33" },
        config: { ...defaults, pagePauseSeconds: options.slow ? 0 : 60 },
      },
      options,
    },
  );
  await page.goto("https://extension.test/review.html#" + key, {
    waitUntil: "commit",
  });
  if (strategy === "auto") await page.click("#startAuto");
  return page;
}
const status = (page, key) =>
  page.waitForFunction(
    (text) => document.querySelector("#status").textContent === text,
    messages[key].message,
  );
for (const strategy of ["auto", "manual"]) {
  test(
    strategy + " · al parar en pausa solo procesa la selección reconfirmada",
    async (t) => {
      const page = await setup(t, strategy);
      await page.waitForSelector("#list input");
      assert.equal(await page.textContent("#count"), "2");
      if (strategy === "manual")
        await page.locator("#list input").first().uncheck();
      await page.click("#pause");
      await page.click("#stop");
      await page.waitForSelector("#dialog[open]");
      assert.equal(
        await page.textContent("#quantity"),
        "@test · " + (strategy === "auto" ? 2 : 1) + " Me gusta",
      );
      assert.deepEqual(await page.evaluate(() => writes), []);
      await page.click('[value="cancel"]');
      if (strategy === "auto")
        await page.locator("#list input").first().uncheck();
      await page.click("#confirm");
      await page.click('[value="remove"]');
      await status(page, "finished");
      assert.deepEqual(await page.evaluate(() => [reads, writes]), [
        ["0"],
        ["22"],
      ]);
    },
  );
}
test("Una respuesta tardía queda fuera y cancelar no guarda ni retira nada", async (t) => {
  const page = await setup(t, "auto", { slow: true });
  await page.waitForFunction(() => window.releasePage);
  await page.click("#stop");
  await page.waitForSelector("#dialog[open]");
  await page.evaluate(() => releasePage());
  await page.click('[value="discard"]');
  await status(page, "stopped");
  assert.equal(await page.textContent("#count"), "2");
  assert.deepEqual(await page.evaluate(() => [writes, saved]), [[], {}]);
});
test("Parar sin selección termina sin pedir ni enviar cambios", async (t) => {
  const page = await setup(t, "manual");
  await page.locator("#toggle").uncheck();
  await page.click("#stop");
  await status(page, "stopped");
  assert.ok(await page.locator("#dialog").isHidden());
  assert.deepEqual(await page.evaluate(() => writes), []);
});
test("Se vuelve a comprobar la cuenta al confirmar", async (t) => {
  const page = await setup(t, "manual");
  await page.waitForSelector("#list input");
  await page.click("#stop");
  await page.waitForSelector("#dialog[open]");
  await page.evaluate(() => (window.switched = true));
  await page.click('[value="remove"]');
  await status(page, "sessionChanged");
  assert.deepEqual(await page.evaluate(() => writes), []);
});
test("Detener una retirada en curso no vuelve a pedir confirmación", async (t) => {
  const page = await setup(t, "auto", { single: true });
  await page.waitForFunction(() => window.writes.length);
  await page.click("#stop");
  await status(page, "stopped");
  assert.ok(await page.locator("#dialog").isHidden());
  assert.deepEqual(await page.evaluate(() => writes), ["11"]);
});
import { gridLinks, actionPatterns, videoPath } from "../controls.js";
for (const [kind, label] of [
  ["reposts", "Compartidos"],
  ["bookmarks", "Favoritos"],
  ["collections", "Colecciones"],
]) {
  test(
    "Cuadrícula de " + label + " · solo enlaces visibles del perfil abierto",
    async (t) => {
      const page = await browser.newPage();
      t.after(() => page.close());
      await page.route("**/*", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: `
   <button role="tab" aria-selected="true" aria-controls="grid">${label}</button>
   <main><div id="grid">
    <a href="/@uno/video/123?source=profile">Uno</a>
    <a href="/@uno/video/123#duplicate">Copia</a>
    <a hidden href="/@dos/video/222">Oculto</a>
    <a href="https://invalid.test/@otro/video/456">Externo</a>
    <a href="/messages">Mensajes</a>
   </div><aside><a href="/@otro/video/999">Otro</a></aside></main>`,
        }),
      );
      await page.goto("https://www.tiktok.com/@test");
      await page.addScriptTag({
        content: "window.readGrid = " + gridLinks.toString(),
      });
      const links = await page.evaluate((k) => readGrid(k, "test"), kind);
      assert.deepEqual(
        [
          ...new Set(
            links
              .filter((x) => x.verified)
              .map((x) => videoPath(x.url))
              .filter(Boolean),
          ),
        ],
        ["/@uno/video/123"],
      );
      assert.deepEqual(
        await page.evaluate((k) => readGrid(k, "other"), kind),
        [],
      );
      assert.deepEqual(
        await page.evaluate(
          (k) => readGrid(k === "reposts" ? "bookmarks" : "reposts", "test"),
          kind,
        ),
        [],
      );
    },
  );
}
test("Compartidos muestra enlaces por revisar y separa los controles comprobados", async (t) => {
  const page = await setup(t, "manual");
  await page.addInitScript(() => {
    const profile = "https://www.tiktok.com/@test";
    window.browser.tabs.query = async () => [
      { id: 1, url: profile },
      { id: 2, url: "https://www.tiktok.com/@one/video/11" },
      { id: 3, url: "https://www.tiktok.com/messages" },
    ];
    window.browser.scripting.executeScript = async ({
      target,
      world,
      args,
    }) => {
      if (target.tabId === 3) throw Error("unexpected tab");
      const reply = (result) => [{ frameId: 0, documentId: "doc", result }];
      if (world === "MAIN") return reply({ uniqueId: "test", secUid: "one" });
      if (target.tabId === 1)
        return reply(
          ["11", "22", "22"].map((id) => ({
            url: "https://www.tiktok.com/@one/video/" + id,
            verified: true,
          })),
        );
      return reply(args.at(-1) === false);
    };
  });
  await page.goto("https://extension.test/manager.html");
  await page.click('[data-kind="reposts"]');
  await page.click("#scan");
  await page.waitForSelector("#candidates a");
  assert.equal(await page.locator("#candidates a").count(), 1);
  assert.equal(
    await page.locator("#candidates a").getAttribute("href"),
    "https://www.tiktok.com/@one/video/22",
  );
  assert.equal(await page.locator("#videos input").count(), 1);
  assert.ok(await page.locator("#proceed").isDisabled());
  await page.check("#videos input");
  await page.click("#proceed");
  assert.equal(await page.textContent("#operation"), messages.reposts.message);
  await page.click('[value="cancel"]');
  assert.deepEqual(await page.evaluate(() => writes), []);
  assert.ok(
    actionPatterns("reposts").some(([label]) =>
      new RegExp(label).test("quitar republicación"),
    ),
  );
});

test("Bloque manual pendiente, protege la parte sin leer al retomar", async (t) => {
  const account = Buffer.from(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode("one")),
  ).toString("hex");
  let page = await setup(t, "manual", {
    saved: {
      batch: { id: "example", account, next: 1 },
      ids: ["11", "22", "44"],
    },
  });
  await page.waitForSelector("#list input");
  await page.click("#stop");
  await page.waitForSelector("dialog[open]");
  assert.equal(await page.textContent("#quantity"), "@test · 1 Me gusta");
  await page.click('[value="remove"]');
  await status(page, "finished");
  assert.deepEqual(
    await page.evaluate(() => [writes, saved.ids.slice(saved.batch.next)]),
    [["22"], ["44"]],
  );
});
test("Deseleccionar todos se respeta en las siguientes páginas", async (t) => {
  let page = await setup(t, "manual", { slow: true });
  await page.waitForFunction(() => window.releasePage);
  await page.uncheck("#toggle");
  await page.locator("#list input").last().check();
  await page.evaluate(() => releasePage());
  await status(page, "selection");
  assert.equal(await page.textContent("#count"), "1");
  assert.equal(await page.locator("#list input").count(), 3);
  assert.ok(!(await page.locator("#list input").last().isChecked()));
  await page.click("#confirm");
  await page.click('[value="discard"]');
  await status(page, "stopped");
  assert.deepEqual(await page.evaluate(() => writes), []);
});
test("Revisión a 320, 375 y 430 px", async (t) => {
  let page = await setup(t, "manual");
  await page.waitForSelector("#list input");
  await page.click("#stop");
  await page.waitForSelector("#dialog[open]");
  for (let width of [320, 375, 430]) {
    await page.setViewportSize({ width, height: 720 });
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector("dialog").scrollWidth <=
            document.querySelector("dialog").clientWidth,
      ),
    );
  }
});

import { readGrid } from "../automation.js";
import { inspectControl } from "../controls.js";
test("La lectura automática exige la cuenta y sección correctas y se detiene ante un desafío", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.route("**/*", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `
  <button role="tab" aria-selected="true" aria-controls="grid">Compartidos</button>
  <div id="grid"><a href="/@a/video/111">Test</a></div>`,
    }),
  );
  await page.goto("https://www.tiktok.com/@test");
  await page.addScriptTag({
    content: "window.readGrid=" + readGrid.toString(),
  });
  assert.equal(
    (await page.evaluate(() => readGrid("reposts", "wrong"))).error,
    "sessionChanged",
  );
  assert.ok((await page.evaluate(() => readGrid("bookmarks", "test"))).waiting);
  assert.deepEqual(
    (await page.evaluate(() => readGrid("reposts", "test"))).urls,
    ["https://www.tiktok.com/@a/video/111"],
  );
  await page.evaluate(() =>
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div id="captcha-test"></div>',
    ),
  );
  assert.equal(
    (await page.evaluate(() => readGrid("reposts", "test"))).error,
    "verifyResult",
  );
});
test("Nunca se pulsa Compartir ni una retirada ambigua, desactivada o sustituida", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.route("**/*", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: "<button>Compartir</button><button>Quitar republicación</button><button>Quitar republicación</button>",
    }),
  );
  await page.goto("https://www.tiktok.com/@test/video/111");
  await page.addScriptTag({
    content:
      "window.writes=0;document.onclick=()=>writes++;window.inspectControl=" +
      inspectControl.toString(),
  });
  const run = (apply) =>
    page.evaluate(
      ([patterns, apply]) =>
        inspectControl(location.pathname, patterns, "nonce", "reposts", apply),
      [actionPatterns("reposts"), apply],
    );
  assert.equal(await run(false), null);
  await page.evaluate(
    () => (document.querySelectorAll("button")[1].disabled = true),
  );
  assert.equal(await run(false), true);
  await page.evaluate(() => {
    const button = document.querySelectorAll("button")[2];
    button.replaceWith(button.cloneNode(true));
  });
  assert.equal(await run("automatic"), null);
  await page.evaluate(() => document.querySelectorAll("button")[2].remove());
  assert.equal(await run(false), null);
  assert.equal(await page.evaluate(() => writes), 0);
});

test("El desplazamiento conserva los vídeos de una cuadrícula virtual", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.route("**/*", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `
    <button role="tab" data-e2e="user-tab-favorite" aria-selected="true">Favoritos</button>
    <div data-e2e="user-favorite-item-list" style="overflow:auto;height:160px">
    <div style="height:600px"><a href="/@a/video/111">A</a></div>
    </div>
    <script>
      const grid=document.querySelector('[data-e2e=user-favorite-item-list]');
      grid.onscroll=()=>grid.querySelector("a").href="/@b/video/222";
    </script>`,
    }),
  );
  await page.goto("https://www.tiktok.com/@test");
  await page.addScriptTag({
    content: "window.readGrid=" + readGrid.toString(),
  });
  const first = await page.evaluate(() =>
    readGrid("bookmarks", "test", null, true),
  );
  assert.deepEqual(first.urls, ["https://www.tiktok.com/@a/video/111"]);
  await page.waitForSelector('a[href$="222"]', { state: "attached" });
  const second = await page.evaluate(() =>
    readGrid("bookmarks", "test", null, false),
  );
  assert.ok(second.before > first.before);
  assert.deepEqual(second.urls, ["https://www.tiktok.com/@b/video/222"]);
});
