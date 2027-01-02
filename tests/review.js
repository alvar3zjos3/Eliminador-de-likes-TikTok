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
  page.setDefaultTimeout(11000);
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
      let url = "https://www.tiktok.com/@test";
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
          query: async () => [{ id: 9, url, active: true }],
          update: async (id, options) => {
            url = options.url;
          },
          reload: async () => {},
          get: async () => ({ id: 9, url, status: "complete" }),
        },
        scripting: {
          executeScript: async ({ world, args, func }) => {
            const reply = (result) => [
              { frameId: 0, documentId: "doc", result },
            ];
            if (world === "MAIN")
              return reply({
                uniqueId: "test",
                secUid: window.switched ? "different" : "one",
              });
            if (func.name === "inspectControl") {
              if (args.at(-1) === "automatic")
                window.writes.push(args[0].split("/").pop());
              return reply(true);
            }
            if (func.name !== "request") return reply(false);
            const [{ cursor }] = args;
            window.reads.push(cursor);
            if (cursor !== "0" && options.slow)
              await new Promise((resolve) => (window.releasePage = resolve));
            const itemList = (
              cursor === "0" ? ["11", "22", "33", "11"] : ["44"]
            ).map((id) => ({
              id,
              desc: "test " + id,
              author: { uniqueId: "user" },
            }));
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
        resumeId: options.fresh ? undefined : options.saved?.batch?.id,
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
  if (strategy === "auto") {
    await page.uncheck("#fastAuto");
    await page.click("#startAuto");
  }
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
      await page.uncheck("#fastManual");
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
  await page.waitForSelector("#list input");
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
  await page.uncheck("#fastManual");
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
import { actionPatterns } from "../controls.js";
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
  await page.uncheck("#fastManual");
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
    "challenge",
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

test("Guardar una selección nueva conserva la cola pendiente anterior", async (t) => {
  const previous = {
    batch: { id: "old", account: "old", kind: "likes", next: 1 },
    ids: ["11", "44"],
  };
  const page = await setup(t, "manual", {
    fresh: true,
    saved: { ...previous, timeline: [] },
  });
  await page.waitForSelector("#list input");
  await page.locator("#list input").first().uncheck();
  await page.click("#stop");
  await page.waitForSelector("#dialog[open]");
  await page.check("#keepManual");
  await page.uncheck("#fastManual");
  await page.click('[value="remove"]');
  await status(page, "finished");
  assert.deepEqual(
    await page.evaluate(() => [writes, saved.pendingLists, saved.batch]),
    [["22"], [previous], null],
  );
});
test("El corazón de un comentario y un Me gusta inactivo nunca se pulsan", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.route("**/*", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `
 <div data-e2e="comment-item"><button aria-pressed="true" aria-label="Unlike">A</button></div>
 <button id="heart" aria-pressed="false"><span data-e2e="browse-like-icon">12</span></button>`,
    }),
  );
  await page.goto("https://www.tiktok.com/@a/video/111");
  await page.addScriptTag({
    content: "window.inspectControl=" + inspectControl.toString(),
  });
  const check = () =>
    page.evaluate(
      (p) => inspectControl(location.pathname, p, "nonce", "likes", false),
      actionPatterns("likes"),
    );
  assert.equal(await check(), null);
  await page
    .locator("#heart")
    .evaluate((el) => el.setAttribute("aria-pressed", "true"));
  assert.equal(await check(), true);
});
test("Sin aria-pressed, el estado del corazón debe corresponder al ID del vídeo", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.route("**/*", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<span data-e2e="browse-like-icon">12</span><script type="application/json" id="__UNIVERSAL_DATA_FOR_REHYDRATION__"></script>',
    }),
  );
  await page.goto("https://www.tiktok.com/@a/video/111");
  await page.addScriptTag({
    content: "window.inspectControl=" + inspectControl.toString(),
  });
  const check = (id, digged, mode = false) =>
    page.evaluate(
      ([id, digged, mode, patterns]) => {
        document.getElementById(
          "__UNIVERSAL_DATA_FOR_REHYDRATION__",
        ).textContent = JSON.stringify({
          __DEFAULT_SCOPE__: {
            "webapp.video-detail": { itemInfo: { itemStruct: { id, digged } } },
          },
        });
        return inspectControl(
          location.pathname,
          patterns,
          "nonce",
          "likes",
          mode,
        );
      },
      [id, digged, mode, actionPatterns("likes")],
    );
  assert.equal(await check("222", true), null);
  assert.equal(await check("111", false), null);
  assert.equal(await check("111", true), true);
  assert.equal(await check("111", false, "verify"), true);
  assert.equal(await check("111", true, "verify"), false);
});

test("El reproductor principal de TikTok también se llama recommend-list-item-container", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.route("**/*", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<button onclick="window.wrong=true">Me gusta</button>
    <article data-e2e="recommend-list-item-container">
      <section><aside><div id="heart" data-e2e="like-icon" data-key-interaction="action_like" aria-label="Dar me gusta a un vídeo\n79.1K me gusta" aria-pressed="true" role="button" tabindex="0">
      <strong data-e2e="like-count">79.1K</strong></div></aside></section>
    </article>
    <article data-e2e="recommend-list-item-container" style="position:absolute;top:200vh">
      <div role="button" data-key-interaction="action_like" data-e2e="like-icon" aria-pressed="true" onclick="window.wrong=true">Otra publicación</div>
    </article>`,
    }),
  );
  await page.goto("https://www.tiktok.com/@a/video/111");
  await page.addScriptTag({
    content: "window.inspectControl=" + inspectControl.toString(),
  });
  const probe = (apply = false) =>
    page.evaluate(
      ([patterns, apply]) =>
        inspectControl(
          location.pathname,
          patterns,
          "nonce",
          "likes",
          apply,
          true,
        ),
      [actionPatterns("likes"), apply],
    );
  assert.deepEqual(await probe(), { player: true });
  await page.evaluate(() =>
    document.querySelector("#heart").setAttribute("aria-pressed", "false"),
  );
  assert.deepEqual(await probe(), { reason: "inactive" });
  assert.equal(await probe("verify"), true);
  await page.evaluate(
    () => (document.querySelector("#heart").style.pointerEvents = "none"),
  );
  assert.deepEqual(await probe(), { reason: "covered" });
  await page.evaluate(() =>
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div role="dialog" data-e2e="login-modal">Login</div>',
    ),
  );
  assert.deepEqual(await probe(), { error: "loginRequired" });
  await page.evaluate(() =>
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div id="captcha-test"></div>',
    ),
  );
  assert.deepEqual(await probe(), { error: "challenge" });
  await page.evaluate(() => {
    document.querySelector("#captcha-test").remove();
    document.querySelector("[role=dialog]").remove();
    document.querySelector("article").hidden = true;
    document.querySelectorAll("article")[1].style.top = "20px";
  });
  assert.deepEqual(await probe(), { reason: "missing" });
  assert.equal(await page.evaluate(() => !!window.wrong), false);
});

test("Comprobar el corazón solo lee el primer vídeo, sin aplicar la retirada", async (t) => {
  const page = await setup(t, "inspect");
  await status(page, "connected");
  await page.click("#checkHeart");
  await status(page, "heartActive");
  assert.deepEqual(await page.evaluate(() => [reads, writes]), [["0"], []]);
  assert.equal(await page.locator("#startAuto").isVisible(), false);
});

test("Sin contexto de modo rápido no abre vídeos ni usa el reproductor por su cuenta", async (t) => {
  const page = await setup(t, "manual", { single: true });
  await status(page, "selection");
  await page.click("#confirm");
  assert.ok(await page.isChecked("#fastManual"));
  await page.click('[value="remove"]');
  await status(page, "directMissing");
  assert.ok(await page.isVisible("#menu"));
  assert.deepEqual(await page.evaluate(() => writes), []);
});
