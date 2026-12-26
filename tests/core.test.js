import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import {
  collect,
  defaults,
  delay,
  interval,
  keywords,
  preferences,
  Queue,
  report,
} from "../core.js";
import { request } from "../tiktok.js";

const readJSON = async (name) => JSON.parse(await readFile(name, "utf8"));
const video = {
  id: "7390000000000000000",
  author: { uniqueId: "cine" },
  desc: "Música 🎧",
};
const options = {
  terms: [],
  signal: new AbortController().signal,
  onPage: () => {},
  wait: () => {},
};
const page = { itemList: [video], hasMore: false };

test("La opción de todos es explícita. Un filtro vacío o dañado bloquea el proceso", () => {
  assert.deepEqual(keywords("all", ""), []);
  for (const entry of ["", "  ", ",,,", null, "x".repeat(301)])
    assert.throws(() => keywords("filter", entry), /invalidFilter/);
  assert.throws(() => keywords(undefined, "hola"));
  assert.deepEqual(keywords("filter", " MÚSICA, 🎧,música"), ["música", "🎧"]);
});

test("Preferencias válidas, sin conservar búsquedas anteriores. Respeta las pausas de cero entre páginas", () => {
  const config = preferences({
    ...defaults,
    keywordsFilter: "personal",
    pagePauseSeconds: 0,
  });
  assert.equal(config.pagePauseSeconds, 0);
  assert.equal("keywordsFilter" in config, false);
  assert.equal(
    interval({
      ...config,
      requestIntervalMode: "set",
      requestIntervalSet: [2],
    }),
    2000,
  );
  assert.ok(interval(config) >= 2000 && interval(config) <= 4000);
  for (const invalid of [
    { requestIntervalSet: [0] },
    { requestIntervalSet: [] },
    { requestIntervalRange: { min: 5, max: 3 } },
    { pagePauseSeconds: 121 },
    { requestIntervalMode: "off" },
    { exportFileType: "html" },
  ]) {
    assert.throws(
      () => preferences({ ...defaults, ...invalid }),
      /invalidSettings/,
    );
  }
});

test("El filtro admite emojis, Unicode y campos opcionales nulos", async () => {
  for (const word of ["mu\u0301sica", "🎧"]) {
    const hits = await collect({
      ...options,
      list: () => ({
        ...page,
        itemList: [video, { id: "2", desc: null, author: null }],
      }),
      terms: keywords("filter", word),
    });
    assert.equal(hits.length, 1);
    assert.equal(hits[0].url, "https://www.tiktok.com/@cine/video/" + video.id);
  }
  assert.deepEqual(
    await collect({
      ...options,
      list: () => ({ itemList: [], hasMore: false }),
    }),
    [],
  );
});

test("Paginación con cursor de 64 bits, sin duplicados y con una espera entre páginas", async () => {
  const cursor = "7732000000000000000";
  const requests = [];
  const counts = [];
  let waits = 0;
  const items = await collect({
    ...options,
    list: (token) => {
      requests.push(token);
      return token === "0"
        ? { ...page, cursor, hasMore: 1 }
        : { ...page, itemList: [video, { id: 5, desc: null }] };
    },
    onPage: (stats) => counts.push(stats),
    wait: () => waits++,
  });
  assert.deepEqual(requests, ["0", cursor]);
  assert.equal(waits, 1);
  assert.deepEqual(
    items.map((i) => i.id),
    [video.id, "5"],
  );
  assert.deepEqual(counts.at(-1), { pages: 2, listed: 2, matches: 2 });
});

test("Detiene listas incompletas, cursores cíclicos, IDs imprecisos y páginas vacías intermedias", async () => {
  for (const broken of [
    null,
    {},
    { itemList: [], hasMore: true, cursor: "1" },
    { ...page, hasMore: true, cursor: 0 },
    { ...page, hasMore: true, cursor: "1" },
    { ...page, hasMore: "false" },
    { ...page, itemList: [{ id: 2 ** 56 }] },
    { ...page, itemList: [{ id: "123&foo" }] },
    { ...page, itemList: [{ id: "0" }] },
  ]) {
    await assert.rejects(
      collect({ ...options, list: () => broken }),
      /invalidData|incomplete/,
    );
  }
});

test("Cancelar durante la lectura descarta una respuesta tardía", async () => {
  const queue = new Queue();
  await assert.rejects(
    collect({
      ...options,
      signal: queue.signal,
      list: () => {
        queue.stop();
        return page;
      },
    }),
    /stopped/,
  );
});

test("Una pausa y una cancelación antes de la primera escritura no envían nada", async () => {
  const queue = new Queue();
  queue.pause();
  const results = { removed: [], failed: [] };
  const task = queue.run([video], {
    results,
    remove: () => assert.fail(),
    onChange: () => assert.fail(),
  });
  queue.stop();
  await assert.rejects(task, /stopped/);
  assert.deepEqual(results, { removed: [], failed: [] });
});

test("Detener una espera es inmediato y no repite la última escritura", async () => {
  const queue = new Queue();
  const timer = delay(100000, queue.signal);
  queue.stop();
  await assert.rejects(timer, /stopped/);
});

test("CSV neutraliza fórmulas, comillas, saltos y separadores. JSON conserva el original", () => {
  for (const prefix of ["=", " +", "@", "-", "\t=", "＝", "\u200b+"]) {
    const item = {
      id: video.id,
      authorName: "@cine",
      desc: prefix + 'texto,"Hola"\n',
      url: "",
    };
    const items = { removed: [], failed: [item] };
    const csv = report(items, "csv");
    assert.equal(csv.split("\n").length, 2);
    assert.match(csv, /"'@cine"/);
    assert.ok(csv.includes(",\"'" + prefix.replace("\t", " ")));
    assert.match(csv, /""Hola""/);
    assert.match(csv, /"failed"$/);
    assert.deepEqual(JSON.parse(report(items, "json")), items);
  }
});

test("El manifiesto solo solicita los permisos necesarios y las versiones coinciden", async () => {
  const manifest = await readJSON("manifest.json");
  assert.deepEqual(manifest.permissions, ["scripting", "storage"]);
  assert.deepEqual(manifest.host_permissions, ["https://www.tiktok.com/*"]);
  assert.equal(manifest.content_scripts, undefined);
  assert.equal(manifest.web_accessible_resources, undefined);
  assert.equal(manifest.version, (await readJSON("package.json")).version);
  assert.equal(manifest.version, (await readJSON("package-lock.json")).version);
});

test("Todos los idiomas cubren la misma interfaz y cumplen los límites del manifiesto", async () => {
  const es = await readJSON("_locales/es/messages.json");
  const locales = await readdir("_locales");
  assert.equal(locales.length, 7);
  for (const lang of locales) {
    const messages = await readJSON("_locales/" + lang + "/messages.json");
    assert.deepEqual(Object.keys(messages).sort(), Object.keys(es).sort());
    assert.ok(messages.description.message.length <= 132);
    assert.ok(Object.values(messages).every((m) => m.message.trim()));
  }
  for (const name of ["popup.html", "review.html"]) {
    const html = await readFile(name, "utf8");
    for (const [, key] of html.matchAll(/data-(?:label|i18n)="(\w+)"/g))
      assert.ok(key in es, key);
  }
});

test("La API rechaza sesión, límites, caída, tiempo agotado, estado ambiguo y JSON corrupto", async (t) => {
  globalThis.location = new URL("https://www.tiktok.com/profile");
  t.after(() => delete globalThis.location);
  const fetch = t.mock.method(globalThis, "fetch");
  for (const [status, body, error] of [
    [401, "{}", "loginRequired"],
    [403, "{}", "loginRequired"],
    [429, "", "rateLimited"],
    [503, "", "network"],
    [200, "", "invalidData"],
    [200, "<html>", "invalidData"],
    [200, '{"status_code":1}', "invalidData"],
    [200, '{"status_code":0,"is_digg":1}', "invalidData"],
    [200, '{"status_code":0,"verifyConfig":{}}', "invalidData"],
  ]) {
    fetch.mock.mockImplementation(async () => new Response(body, { status }));
    assert.deepEqual(await request({ id: video.id, csrf: "test" }), { error });
  }
  fetch.mock.mockImplementation(async () => {
    throw new TypeError();
  });
  assert.deepEqual(await request({ cursor: "0" }), { error: "network" });
  t.mock.method(AbortSignal, "timeout", () => AbortSignal.abort());
  assert.deepEqual(await request({ cursor: "0" }), { error: "timeout" });
});

test("Sin un origen y un identificador válidos nunca se envía la solicitud", async (t) => {
  globalThis.location = new URL("https://example.org/");
  t.after(() => delete globalThis.location);
  const fetch = t.mock.method(globalThis, "fetch", () => assert.fail());
  assert.deepEqual(await request({ id: video.id }), {
    error: "sessionChanged",
  });
  globalThis.location = new URL("https://www.tiktok.com/");
  assert.deepEqual(await request({ id: "?id=1" }), { error: "invalidData" });
  assert.equal(fetch.mock.callCount(), 0);
});
