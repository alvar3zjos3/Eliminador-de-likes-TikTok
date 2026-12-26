import { createHash, X509Certificate } from "node:crypto";
import { createServer } from "node:https";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { test, before, after, beforeEach, afterEach } from "node:test";
import { chromium } from "playwright";
import { createRequire } from "node:module";

let server, context, extension, popup, home, scenario, writes, reads, errors;
const directory = resolve("dist/extension");
const axe = await readFile(
  createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  "utf8",
);
const fixture = [
  ["luzdeabril", "Lisboa a pie. Tres miradores para ver el atardecer."],
  ["estudio.sur", "Cómo grabamos el sonido de la lluvia"],
  ["cocina.lenta", "Pan de masa madre en casa, paso a paso"],
  ["rutasdelnorte", "Un fin de semana en la costa de Asturias"],
  ["sonidodebarrio", "Música en directo desde el centro"],
].map(([uniqueId, desc], index) => ({
  id: "739000000000000000" + index,
  desc,
  author: { uniqueId },
}));

function fakeTikTok(request, response) {
  const url = new URL(request.url, "https://www.tiktok.com");
  function reply({
    status = 200,
    json,
    body = "",
    contentType = "application/json",
  }) {
    response.writeHead(status, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    });
    response.end(json ? JSON.stringify(json) : body);
  }
  if (url.pathname === "/profile") {
    const ctx = {
      user: { uniqueId: "alvar3zjos3", secUid: "simulated" },
      csrfToken: "test-only",
    };
    const data = JSON.stringify({
      __DEFAULT_SCOPE__: { "webapp.app-context": ctx },
    });
    const body =
      scenario === "logout"
        ? "<p>Login</p>"
        : scenario === "hydrate"
          ? '<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">' +
            data +
            "</script>"
          : "<script>window.__$UNIVERSAL_DATA$__=" + data + "</script>";
    return reply({ contentType: "text/html", body });
  }
  if (url.pathname === "/api/favorite/item_list/") {
    reads.push(url.searchParams.get("cursor"));
    if (scenario === "pages") {
      const first = url.searchParams.get("cursor") === "0";
      return reply({
        json: {
          status_code: 0,
          itemList: first ? fixture.slice(0, 2) : fixture.slice(1, 3),
          hasMore: first,
          cursor: first ? "580" : "0",
        },
      });
    }
    if (scenario === "limit") return reply({ status: 429 });
    const itemList =
      scenario === "multi"
        ? Array.from({ length: 12 }, (_, i) => ({
            ...fixture[0],
            id: String(i + 1),
          }))
        : scenario === "html"
          ? [
              {
                ...fixture[0],
                desc: "<img src=x onerror=alert(1)>",
                author: { uniqueId: "../me" },
              },
            ]
          : fixture;
    return reply({ json: { status_code: 0, itemList, hasMore: false } });
  }
  if (url.pathname === "/api/commit/item/digg/") {
    writes.push({
      id: url.searchParams.get("aweme_id"),
      type: url.searchParams.get("type"),
      method: request.method,
      token: request.headers["tt-csrf-token"],
    });
    if (scenario === "empty") return reply({ status: 200, body: "" });
    if (scenario === "fail" && writes.length === 2)
      return reply({ status: 503 });
    return reply({ json: { status_code: 0, is_digg: 0 } });
  }
  return reply({ status: 404 });
}

before(async () => {
  const pem = execFileSync(
    "openssl",
    [
      "req",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-x509",
      "-noenc",
      "-keyout",
      "-",
      "-out",
      "-",
      "-subj",
      "/CN=localhost",
      "-days",
      "1",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  const pin = createHash("sha256")
    .update(
      new X509Certificate(pem).publicKey.export({
        format: "der",
        type: "spki",
      }),
    )
    .digest("base64");
  server = createServer({ key: pem, cert: pem }, fakeTikTok);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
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
      "--ignore-certificate-errors-spki-list=" + pin,
      "--no-proxy-server",
      "--host-resolver-rules=MAP www.tiktok.com 127.0.0.1:" +
        server.address().port +
        ",MAP * ~NOTFOUND",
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
  server?.close();
});

async function openPopup() {
  const p = await context.newPage();
  await p.goto(extension + "popup.html");
  await p.locator("#review:enabled").waitFor();
  return p;
}

beforeEach(async () => {
  scenario = "ok";
  errors = [];
  writes = [];
  reads = [];
  popup = await openPopup();
  await popup.evaluate(() => chrome.storage.local.clear());
  await popup.reload();
  await popup.locator("#review:enabled").waitFor();
});
afterEach(async () => {
  for (const p of context.pages()) if (p !== home) await p.close();
  assert.deepEqual(errors, []);
});
async function start(p = popup, strategy = "manual") {
  if (strategy === "manual") await p.locator("input[value=manual]").check();
  else assert.ok(await p.locator("input[value=auto]").isChecked());
  const ready = context.waitForEvent("page", (page) =>
    page.url().startsWith(extension + "review.html"),
  );
  await p.locator("#review").click();
  const review = await ready;
  await review.waitForLoadState("domcontentloaded");
  return review;
}

async function state(p, key) {
  await p
    .waitForFunction(
      (k) =>
        document.querySelector("#status")?.textContent ===
        chrome.i18n.getMessage(k),
      key,
    )
    .catch(async (e) => {
      throw new Error(
        JSON.stringify([
          key,
          await p.locator("body").innerText(),
          reads,
          writes.length,
          errors,
        ]),
        { cause: e },
      );
    });
}
async function confirm(p) {
  await p.locator("#confirm").click();
  await p.locator("#dialog .danger").click();
}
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
  const review = await start();
  await state(review, "selection");
  assert.equal(await review.locator("li").count(), 2);
  assert.deepEqual(reads, ["0"]);
  const stored = await review.evaluate(async () => [
    await chrome.storage.local.get(null),
    await chrome.storage.session.get(null),
  ]);
  assert.equal(stored[0].tlvrConfig.pagePauseSeconds, 0);
  assert.equal(JSON.stringify(stored).includes("lluvia"), false);
  assert.deepEqual(stored[1], {});
  await review.locator("#confirm").click();
  await review.keyboard.press("Escape");
  await review.locator("#stop").click();
  await state(review, "stopped");
  assert.deepEqual(writes, []);
});

test("Selecciona solo un vídeo, confirma con teclado y descarga un CSV", async () => {
  const p = await start();
  await state(p, "selection");
  await p.locator("li input").nth(1).uncheck();
  await audit(p);
  if (process.env.SCREENSHOTS)
    await p.screenshot({ path: "docs/revision.png" });
  await p.setViewportSize({ width: 350, height: 775 });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    350,
  );
  await p.setViewportSize({ width: 1180, height: 840 });
  await p.locator("#toggle").check();
  await p.locator("#toggle").uncheck();
  assert.ok(await p.locator("#confirm").isDisabled());
  await p.locator("li input").first().check();
  await p.locator("#confirm").click();
  assert.match(await p.locator("#quantity").innerText(), /@alvar3zjos3 · 1 /);
  assert.deepEqual(writes, []);
  await p.keyboard.press("Tab");
  await p.keyboard.press("Enter");
  await state(p, "finished");
  assert.deepEqual(writes, [
    { id: fixture[0].id, type: "0", method: "POST", token: "test-only" },
  ]);
  const download = p.waitForEvent("download");
  await p.locator("#download").click();
  assert.match(
    await readFile(await (await download).path(), "utf8"),
    /luzdeabril.*removed/,
  );
  await p.reload();
  await state(p, "expired");
  assert.equal(writes.length, 1);
});

test("La respuesta vacía no se cuenta como éxito", async () => {
  scenario = "empty";
  const p = await start();
  await state(p, "selection");
  await confirm(p);
  await state(p, "invalidData");
  assert.equal(await p.locator("#done").innerText(), "0");
  assert.equal(await p.locator("#failed").innerText(), "1");
  assert.equal(writes.length, 1);
});

test("Pausa, reanuda y conserva el informe JSON parcial al fallar", async () => {
  scenario = "fail";
  await popup.locator("summary").click();
  await popup.locator("#min").fill("1");
  await popup.locator("#max").fill("1");
  await popup.locator("#format").selectOption("json");
  const p = await start();
  await state(p, "selection");
  await confirm(p);
  await p.waitForFunction(
    () => document.querySelector("#done").textContent === "1",
  );
  await p.locator("#pause").click();
  await state(p, "paused");
  await new Promise((resolve) => setTimeout(resolve, 1100));
  assert.equal(writes.length, 1);
  await p.locator("#pause").click();
  await state(p, "network");
  const download = p.waitForEvent("download");
  await p.locator("#download").click();
  const { removed, failed } = JSON.parse(
    await readFile(await (await download).path(), "utf8"),
  );
  assert.equal(removed.length, 1);
  assert.equal(failed.length, 1);
  assert.equal(writes.length, 2);
});

test("Sesión distinta, trabajo paralelo y mensaje de la página bloqueados", async () => {
  const p = await start();
  await state(p, "selection");
  const other = await start(await openPopup());
  await state(other, "busy");
  await context
    .pages()
    .find((p) => p.url().startsWith("https://www.tiktok.com/"))
    .evaluate(() => {
      window.dispatchEvent(
        new CustomEvent("tlr-remove-like", { detail: { awemeId: "123" } }),
      );
      window.__$UNIVERSAL_DATA$__.__DEFAULT_SCOPE__[
        "webapp.app-context"
      ].user.secUid = "different";
    });
  await confirm(p);
  await state(p, "sessionChanged");
  assert.deepEqual(writes, []);
});

for (const [key, expected] of [
  ["logout", "loginRequired"],
  ["limit", "rateLimited"],
]) {
  test("Freno ante " + key, async () => {
    scenario = key;
    const p = await start();
    await state(p, expected);
    assert.deepEqual(writes, []);
    assert.ok(await p.locator("#confirm").isHidden());
  });
}

test("Los textos externos se muestran como texto y se descartan enlaces no válidos", async () => {
  scenario = "html";
  const p = await start();
  await state(p, "selection");
  assert.equal(await p.locator("li img, li a").count(), 0);
  assert.match(await p.locator("li").innerText(), /<img/);
});

test("Conserva la selección entre páginas y se detiene durante una espera", async () => {
  scenario = "multi";
  const p = await start();
  await state(p, "selection");
  await p.locator("li input").first().uncheck();
  await p.locator("#next").click();
  assert.equal(await p.locator("li").count(), 2);
  await p.locator("#prev").click();
  assert.equal(await p.locator("li input").first().isChecked(), false);
  await confirm(p);
  await p.waitForFunction(
    () => document.querySelector("#done").textContent === "1",
  );
  await p.locator("#stop").click();
  await state(p, "stopped");
  assert.equal(writes.length, 1);
});

test("La recarga del perfil invalida la revisión, incluso si es la misma cuenta", async () => {
  scenario = "hydrate";
  const p = await start();
  await state(p, "selection");
  await context
    .pages()
    .find((p) => p.url().startsWith("https://www.tiktok.com/"))
    .reload();
  await confirm(p);
  await state(p, "sessionChanged");
  assert.deepEqual(writes, []);
});

test("Por defecto elimina todos los Me gusta de varias páginas tras una sola confirmación", async () => {
  scenario = "pages";
  await popup.locator("summary").click();
  await popup.locator("#min").fill("1");
  await popup.locator("#max").fill("1");
  await popup.locator("#pause").fill("0");
  const p = await start(popup, "auto");
  await state(p, "autoQuestion");
  assert.equal(await p.locator("#handle").innerText(), "@alvar3zjos3");
  assert.deepEqual(reads, []);
  assert.deepEqual(writes, []);
  await audit(p);
  if (process.env.SCREENSHOTS)
    await p.screenshot({
      path: "docs/automatico.png",
      clip: { x: 0, y: 0, width: 1180, height: 500 },
    });
  await p.locator("#startAuto").click();
  await state(p, "finished");
  assert.deepEqual(reads, ["0", "580"]);
  assert.deepEqual(
    writes.map((r) => r.id),
    fixture.slice(0, 3).map((v) => v.id),
  );
  assert.equal(await p.locator("#done").innerText(), "3");
  assert.ok(await p.locator("#confirm").isHidden());
  assert.equal(await p.locator("li small").count(), 3);
});
test("El filtro automático limita la eliminación a las descripciones coincidentes", async () => {
  await popup.locator("#filter").check();
  await popup.locator("#words").fill("música");
  const p = await start(popup, "auto");
  await state(p, "filteredQuestion");
  assert.equal(await p.locator("#terms").innerText(), "música");
  await p.locator("#startAuto").click();
  await state(p, "finished");
  assert.deepEqual(
    writes.map((r) => r.id),
    [fixture[4].id],
  );
});
test("Cancelar el modo automático no inicia solicitudes de lectura ni escritura", async () => {
  const p = await start(popup, "auto");
  await state(p, "autoQuestion");
  await p.locator("#cancelAuto").click();
  await state(p, "stopped");
  assert.deepEqual([reads, writes], [[], []]);
});
