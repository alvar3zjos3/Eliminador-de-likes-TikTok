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

const readJSON = async (name) => JSON.parse(await readFile(name, "utf8"));
const video = {
  id: "7390000000000000000",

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
    assert.equal(hits[0].url, "");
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
      authorName: "@",
      desc: prefix + 'texto,"Hola"\n',
      url: "",
    };
    const items = { removed: [], failed: [item] };
    const csv = report(items, "csv");
    assert.equal(csv.split("\n").length, 2);
    assert.match(csv, /"'@"/);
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
  for (const name of ["popup.html", "review.html", "history.html"]) {
    const html = await readFile(name, "utf8");
    for (const [, key] of html.matchAll(/data-(?:label|i18n)="(\w+)"/g))
      assert.ok(key in es, key);
  }
});
import { remaining, eta } from "../journal.js";
test("Solo continúa desde el siguiente índice y con la misma huella", () => {
  assert.deepEqual(
    [...remaining(["1", "2", "3"], { next: 2, account: 1 }, 1)],
    ["3"],
  );
  assert.throws(
    () => remaining([], { account: 1, next: 0 }, 2),
    /sessionChanged/,
  );
  assert.throws(
    () => remaining([], { account: 1, next: -1 }, 1),
    /invalidData/,
  );
  assert.equal(eta(61), "2 min");
});
import { rules } from "../rules.js";
test("Excepciones y fechas inclusivas con hashtags completos", () => {
  const row = {
    authorName: "",
    id: "1",
    desc: "#Árbol #artista",
    date: "2026-03-20",
  };
  assert.ok(rules({ after: row.date, before: row.date, tags: "árbol" })(row));
  for (const f of [
    { tags: "art" },
    { exclude: "1" },
    { exclude: "#árbol" },
    { before: "2026-01-01" },
  ])
    assert.ok(!rules(f)(row));
  for (const f of [
    { exclude: " " },
    { tags: "#" },
    { after: "2026-02-29" },
    { before: "2025-01-01", after: row.date },
  ])
    assert.throws(() => rules(f), /badRules/);
});
import { summarize, activityReport } from "../activity.js";
test("Informes agrupados en UTC sin campos privados ni doble recuento", () => {
  const day = 86400000;
  const row = {
    time: day * 7,
    size: 3,
    done: 2,
    uncertain: 1,
    account: "private",
  };
  const stats = summarize([row, row, { ...row, time: day - 1 }], 7, day * 8);
  assert.deepEqual(stats.daily, [{ date: "1970-01-08", count: 4 }]);
  assert.equal(stats.unconfirmed, 2);
  assert.equal(activityReport(stats, "csv").split("\n").length, 3);
  assert.ok(!activityReport(stats, "json").includes("private"));
  assert.equal(summarize([], 0).removed, 0);
});
import { videoPath } from "../controls.js";
test("Solo se inspeccionan rutas de vídeo inequívocas", () => {
  for (const bad of [
    undefined,
    "https://www.tiktok.com/messages",
    "https://www.tiktok.com.example.org/",
    "https://www.tiktok.com/profile",
    "https://www.tiktok.com/login?next=/video/3",
    "https://www.tiktok.com/@/video/1",
  ])
    assert.equal(videoPath(bad), null);
});
import { actionPatterns } from "../controls.js";
test("Un contador de Favoritos nunca convierte el botón de guardar en una retirada", () => {
  const patterns = actionPatterns("bookmarks");
  for (const label of [
    "Add to Favorites. 8408 added to Favorites",
    "Add to Favorites. 35.6K added to Favorites",
  ]) {
    const value = label.toLowerCase();
    assert.ok(patterns.some((pair) => new RegExp(pair[1], "u").test(value)));
    assert.ok(!patterns.some((pair) => new RegExp(pair[0], "u").test(value)));
  }
  for (const kind of ["bookmarks", "likes", "reposts"]) {
    const options = actionPatterns(kind);
    for (const label of [
      "like video\n753.2k likes",
      "remove",
      "remove from favorites. delete video",
      "remove from favorites. 3 added to favorites and repost",
    ]) {
      assert.ok(!options.some((pair) => new RegExp(pair[0], "u").test(label)));
    }
  }
});

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
test("Firefox solo anuncia XPI firmados con versión, ID y huella coincidentes", async () => {
  const id = "likes-tiktok@alvarezjose.me";
  const { addons } = await readJSON("firefox/updates.json");
  for (const update of addons[id].updates) {
    assert.match(update.version, /^\d+\.\d+\.\d+$/);
    const name = "tiktok-" + update.version + "-firefox.xpi";
    const path = "firefox/" + name;
    assert.equal(
      update.update_link,
      "https://raw.githubusercontent.com/alvar3zjos3/Eliminador-de-likes-TikTok/main/" +
        path,
    );
    const hash = createHash("sha256")
      .update(await readFile(path))
      .digest("hex");
    assert.equal(update.update_hash, "sha256:" + hash);
    assert.ok(
      (await readFile("firefox/SHA256SUMS.txt", "utf8"))
        .split("\n")
        .includes(hash + "  " + name),
    );
    const manifest = JSON.parse(
      execFileSync("unzip", ["-p", path, "manifest.json"]),
    );
    assert.equal(manifest.version, update.version);
    assert.equal(manifest.browser_specific_settings.gecko.id, id);
    assert.ok(
      execFileSync("unzip", ["-p", path, "META-INF/mozilla.rsa"]).length > 0,
    );
  }
});

import { request } from "../tiktok.js";
test("La consulta de Me gusta solo lee la lista y no envía retiradas", async (t) => {
  const original = globalThis.location;
  t.after(() => {
    if (original === undefined) delete globalThis.location;
    else globalThis.location = original;
  });
  globalThis.location = { origin: "https://www.tiktok.com" };
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, params) => {
    calls.push([url.pathname, params.method]);
    return Response.json({ status_code: 0, itemList: [], hasMore: false });
  });
  const response = await request({ id: "123", secUid: "test", cursor: "0" });
  assert.ok(response.ok);
  assert.deepEqual(calls, [["/api/favorite/item_list/", "GET"]]);
});
test("Historial anterior y categorías nuevas quedan separados", () => {
  const entry = { time: 1, size: 1, done: 1, uncertain: 0 };
  const stats = summarize(
    [entry, { ...entry, kind: "reposts" }, { ...entry, kind: "bookmarks" }],
    0,
    2,
  );
  assert.deepEqual(
    stats.sessions.map((s) => s.kind),
    ["likes", "reposts", "bookmarks"],
  );
  assert.match(activityReport(stats, "csv"), /,reposts,1,1,0/);
});

test("Omitir sin clic permite continuar y tres omisiones seguidas detienen la cola", async () => {
  const queue = new Queue();
  const results = { removed: [], skipped: [], failed: [] };
  const items = Array.from({ length: 7 }, (_, i) => ({
    id: String(i + 1),
    authorName: "a",
    desc: "test",
    url: "",
  }));
  const seen = [];
  await assert.rejects(
    queue.run(items, {
      results,
      wait: async () => {},
      remove: async (id) => (id === "3" ? undefined : { skipped: "covered" }),
      onChange: (item) => seen.push(item.id),
    }),
    /noControls/,
  );
  assert.deepEqual(seen, ["1", "2", "3", "4", "5", "6"]);
  assert.deepEqual(results.removed, [items[2]]);
  assert.equal(results.failed.length, 0);
  assert.equal(results.skipped.length, 5);
  assert.match(report(results, "csv"), /"covered","skipped"/);
  assert.deepEqual(JSON.parse(report(results, "json")), results);
});

import { comparePage, runBatches } from "../batches.js";
test("Un desplazamiento de la página nunca confirma un Me gusta", () => {
  const before = { ids: ["1", "2", "3", "4"], more: true };
  const sent = new Set(["1", "2"]);
  assert.ok(
    comparePage(before, { ids: ["3", "4", "5", "6"], more: true }, sent),
  );
  assert.ok(
    comparePage(before, { ids: ["2", "3", "4", "5"], more: true }, sent),
  );
  assert.ok(!comparePage(before, { ids: ["4", "5", "6"], more: true }, sent));
  assert.ok(!comparePage(before, { ids: [], more: false }, sent));
});

test("Una verificación aislada fallida sigue con el siguiente ID sin repetirlo", async () => {
  const results = { removed: [], failed: [], skipped: [] };
  const writes = [];
  await new Queue().run([{ id: "1" }, { id: "2" }], {
    results,
    wait: async () => {},
    onChange: async () => {},
    remove: async (id) => {
      writes.push(id);
      if (id === "1") throw new Error("verifyResult");
    },
  });
  assert.deepEqual(writes, ["1", "2"]);
  assert.deepEqual(results.removed, [{ id: "2" }]);
  assert.deepEqual(results.failed, [{ id: "1" }]);
});

test("El modo rápido conserva los resultados parciales y solo reintenta lecturas", async (t) => {
  const results = { removed: [], failed: [], skipped: [] };
  const writes = [];
  let reads = 0;
  const queue = new Queue();
  const api = {
    ensure: async () => {},
    unlike: async (id) => writes.push(id),
    list: async () => ({
      hasMore: false,
      itemList: (reads++ === 0
        ? ["1", "2", "3", "4"]
        : writes.length === 1
          ? ["2", "3", "4"]
          : ["3", "4"]
      ).map((id) => ({ id })),
    }),
  };
  const count = await runBatches([{ id: "1" }, { id: "2" }, { id: "3" }], {
    api,
    queue,
    results,
    progress: () => {},
    wait: async () => {},
    reserve: async () => {},
    onChange: async () => {},
    verifying: () => {},
  });
  assert.equal(count, 3);
  assert.deepEqual(writes, ["1", "2", "3"]);
  assert.deepEqual(
    results.removed.map((item) => item.id),
    ["1", "2"],
  );
  assert.deepEqual(
    results.failed.map((item) => item.id),
    ["3"],
  );
  assert.equal(reads, 5);
});

test("Un límite de TikTok detiene el modo rápido y no permite una segunda escritura", async () => {
  const writes = [];
  const api = {
    ensure: async () => {},
    list: async () => ({
      hasMore: false,
      itemList: [{ id: "1" }, { id: "2" }],
    }),
    unlike: async (id) => {
      writes.push(id);
      throw new Error("rateLimited");
    },
  };
  const results = { removed: [], failed: [], skipped: [] };
  await assert.rejects(
    runBatches([{ id: "1" }, { id: "2" }], {
      api,
      queue: new Queue(),
      results,
      wait: async () => {},
      progress: () => {},
      onChange: async () => {},
      reserve: async () => {},
      verifying: () => {},
    }),
    /rateLimited/,
  );
  assert.deepEqual(writes, ["1"]);
  assert.deepEqual(results.removed, []);
  assert.equal(results.failed[0].reason, "rateLimited");
});

test("242 Me gusta con páginas que se contraen, filtros y una respuesta perdida", async (t) => {
  // El reloj solo se acelera en esta prueba de la cola.
  t.mock.method(globalThis, "setTimeout", (fn) => {
    queueMicrotask(fn);
    return 0;
  });
  const targets = Array.from({ length: 242 }, (_, i) => ({
    id: String(i + 1),
  }));
  const keep = { id: "900" };
  const live = [keep, ...targets, { id: "901", isPhoto: true }];
  const writes = [],
    groups = [];
  let reads = 0;
  const results = { removed: [], failed: [], skipped: [] };
  const api = {
    ensure: async () => {},
    list: async (cursor) => {
      if (++reads === 2) throw new Error("network");
      const start = Number(cursor);
      return {
        itemList: live.slice(start, start + 30),
        hasMore: live.length > start + 30,
        cursor: String(start + 30),
      };
    },
    unlike: async (id) => {
      writes.push(id);
      live.splice(
        live.findIndex((item) => item.id === id),
        1,
      );
      if (id === "1") throw new Error("verifyResult");
    },
  };
  await runBatches(targets, {
    api,
    results,
    queue: new Queue(),
    wait: async () => {},
    reserve: async () => {},
    onChange: async () => {},
    progress: () => {},
    verifying: (n) => groups.push(n),
  });
  assert.deepEqual(
    writes,
    targets.map((item) => item.id),
  );
  assert.deepEqual(results.removed, targets);
  assert.deepEqual(live, [keep, { id: "901", isPhoto: true }]);
  assert.equal(groups[0], 1);
  assert.ok(groups.length <= 11);
  assert.ok(reads <= 13);
});

test("Una lista desordenada exige una lectura completa para confirmar", async (t) => {
  t.mock.method(globalThis, "setTimeout", (fn) => {
    queueMicrotask(fn);
    return 0;
  });
  let reads = 0;
  const writes = [];
  const results = { removed: [], failed: [], skipped: [] };
  const api = {
    ensure: async () => {},
    list: async () => ({
      itemList: (++reads === 1 ? ["1", "2", "3"] : ["3", "2"]).map((id) => ({
        id,
      })),
      hasMore: false,
    }),
    unlike: async (id) => writes.push(id),
  };
  await runBatches([{ id: "1" }], {
    api,
    results,
    queue: new Queue(),
    wait: async () => {},
    reserve: async () => {},
    onChange: async () => {},
    progress: () => {},
    verifying: () => {},
  });
  assert.equal(reads, 5);
  assert.deepEqual(writes, ["1"]);
  assert.deepEqual(results.removed, [{ id: "1" }]);
});

test("El reproductor distingue una interrupción tras tres cambios sin confirmar", async () => {
  const results = { removed: [], failed: [], skipped: [] };
  const items = ["1", "2", "3", "4"].map((id) => ({ id }));
  await assert.rejects(
    new Queue().run(items, {
      results,
      wait: async () => {},
      onChange: async () => {},
      remove: async () => {
        throw new Error("verifyResult");
      },
    }),
    /playerStalled/,
  );
  assert.deepEqual(results.failed, items.slice(0, 3));
});
