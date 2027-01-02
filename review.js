import { runBatches } from "./batches.js";
import { webext } from "./platform.js";
import { byId as el, t } from "./common.js";
import {
  collect,
  pageItems,
  delay,
  interval,
  keywords,
  preferences,
  Queue,
  report,
} from "./core.js";
import { checkHeart, collectGrid, removeItem } from "./automation.js";
import { connect } from "./tiktok.js";

import { begin, saved, remaining, eta } from "./journal.js";
import { rules } from "./rules.js";
const queue = new Queue();
const { signal } = queue;
const results = { removed: [], failed: [], skipped: [] };
const processed = () =>
  results.removed.length + results.skipped.length + results.failed.length;
const selected = new Set();
const pageSize = 10;
let page = 0;
let items = [];
let editable = false;
let selectNew = true;
const outcomes = new Map();
let category = "likes";
const label = () =>
  t({ likes: "likes", reposts: "shared", bookmarks: "favorites" }[category]);

function status(key, hint = "") {
  el("status").textContent = t(key);
  el("detail").textContent = hint ? t(hint) : "";
}

function updateCount() {
  el("count").textContent = selected.size;
  el("toggle").checked = selected.size === items.length;
  el("toggle").indeterminate =
    selected.size > 0 && selected.size < items.length;
  el("confirm").disabled = !selected.size;
}

function render() {
  const offset = page * pageSize;
  const list = el("list");
  list.replaceChildren();
  for (const item of items.slice(offset, offset + pageSize)) {
    const row = document.createElement("li");
    const box = document.createElement("input");
    const label = document.createElement("label");
    const text = document.createElement("span");
    const author = document.createElement("b");
    const desc = document.createElement("span");
    box.type = "checkbox";
    box.checked = selected.has(item.id);
    box.disabled = !editable;
    box.onchange = () => {
      if (box.checked) selected.add(item.id);
      else selected.delete(item.id);
      updateCount();
    };
    author.textContent = item.authorName || item.id;
    desc.dir = "auto";
    desc.textContent = item.desc || "—";
    text.append(author, desc);
    label.append(box, text);
    row.append(label);
    if (outcomes.has(item.id)) {
      const outcome = document.createElement("small");
      outcome.textContent = t(outcomes.get(item.id));
      row.append(outcome);
    }
    if (item.url) {
      const link = document.createElement("a");
      link.className = "video";
      link.setAttribute(
        "aria-label",
        t("video") + " " + item.authorName + " " + item.id,
      );
      link.href = item.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      row.append(link);
    }
    list.append(row);
  }
  el("toggle").disabled = !editable;
  el("page").textContent =
    page + 1 + " / " + Math.ceil(items.length / pageSize);
  el("pager").hidden = items.length <= pageSize;
  el("prev").disabled = !page;
  el("next").disabled = offset + pageSize >= items.length;
  updateCount();
}

el("toggle").onchange = () => {
  selected.clear();
  selectNew = el("toggle").checked;
  if (selectNew) for (const item of items) selected.add(item.id);
  render();
};
el("prev").onclick = () => {
  page--;
  render();
};
el("next").onclick = () => {
  page++;
  render();
};

function confirmSelection(handle, partial) {
  editable = true;
  el("confirm").hidden = false;
  el("collection").hidden = false;
  el("stop").textContent = t("cancel");
  el("question").textContent =
    category === "likes"
      ? t(partial ? "partialQuestion" : "question")
      : t("confirmChanges") + " · " + t(category);
  el("quantity").textContent = "";
  el("confirm").onclick = () => {
    if (!selected.size || !editable) return;
    el("quantity").textContent = handle + " · " + selected.size + " " + label();
    el("dialog").returnValue = "cancel";
    el("dialog").showModal();
  };
  render();
  return new Promise((resolve, reject) => {
    function cancelled() {
      reject(signal.reason);
    }
    signal.addEventListener("abort", cancelled, { once: true });
    if (partial && selected.size) el("confirm").click();
    el("dialog").onclose = () => {
      if (el("dialog").returnValue === "discard") {
        queue.stop();
        return;
      }
      if (el("dialog").returnValue !== "remove" || !editable || !selected.size)
        return;
      signal.removeEventListener("abort", cancelled);
      editable = false;
      el("confirm").hidden = true;
      render();
      resolve(items.filter((item) => selected.has(item.id)));
    };
  });
}

function confirmAutomatic(terms) {
  status(terms.length ? "filteredQuestion" : "autoQuestion", "autoNotice");
  el("workspace").hidden = true;
  el("automatic").hidden = false;
  el("terms").hidden = !terms.length;
  el("terms").textContent = terms.join(" · ");
  el("startAuto").textContent = t(terms.length ? "removeMatches" : "removeAll");
  if (category !== "likes") {
    status(category, "gridNotice");
    el("startAuto").textContent = t("confirmChanges") + " · " + label();
  }
  el("cancelAuto").focus();
  return new Promise((resolve, reject) => {
    el("cancelAuto").onclick = () => {
      queue.stop();
      reject(signal.reason);
    };
    el("startAuto").onclick = () => {
      el("startAuto").disabled = true;
      el("workspace").hidden = false;
      resolve();
    };
  }).finally(() => {
    el("automatic").hidden = true;
  });
}

function updateResults(item) {
  outcomes.set(
    item.id,
    results.failed.includes(item)
      ? "failed"
      : results.skipped.includes(item)
        ? "skipped"
        : "confirmed",
  );
  if (items.slice(page * pageSize, (page + 1) * pageSize).includes(item))
    render();
  el("done").textContent = results.removed.length;
  el("failed").textContent = results.failed.length;
  el("skipped").textContent = results.skipped.length;
  el("progress").value = processed();
  el("download").hidden = !processed() && !results.failed.length;
}

function download(format) {
  const blob = new Blob([report(results, format)], {
    type:
      (format === "csv" ? "text/csv" : "application/json") + ";charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "tiktok-" + category + "-" + Date.now() + "." + format;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function stop() {
  el("stop").disabled = true;
  el("pause").disabled = true;
  status("stopping", "pending");
  queue.stop();
}
el("stop").onclick = stop;
window.addEventListener("pagehide", () => queue.stop(), { once: true });

async function run({
  config,
  mode,
  words,
  strategy,
  resumeId,
  sourceId,
  advanced = {},
  kind = "likes",
}) {
  if (!["likes", "reposts", "bookmarks"].includes(kind))
    throw new Error("expired");
  category = kind;
  const grid = kind !== "likes";
  document.querySelector(".brand span").textContent = label();
  if (grid) {
    if (mode !== "all" || Object.keys(advanced).length)
      throw new Error("invalidFilter");
    document.querySelector('[value="remove"]').textContent = t(kind);
  }
  sessionStorage.setItem(
    "returnMenu",
    JSON.stringify({
      sourceId,
      kind: strategy === "collections" ? "bookmarks" : kind,
      strategy,
    }),
  );
  el("menu").hidden = false;
  if (strategy === "collections") {
    const api = await connect(signal, sourceId);
    el("handle").textContent = api.handle;
    document.querySelector(".brand span").textContent = t("favorites");
    document.querySelector("[data-login]").hidden = true;
    el("workspace").hidden = true;
    el("folders").hidden = false;
    status("reviewCollections", "tabNotice");
    await collectGrid({
      api,
      kind: "collections",
      scan: queue,
      wait: () => delay(1200, signal),
      onPage: ({ listed, expected }, added) => {
        for (const entry of added) {
          const row = document.createElement("li");
          const link = document.createElement(entry.url ? "a" : "b");
          link.textContent = entry.title;
          link.dir = "auto";
          if (entry.url) {
            link.href = entry.url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
          }
          row.append(link);
          el("folders").append(row);
        }
        el("status").textContent =
          t("collections") +
          " · " +
          listed +
          (expected == null ? "" : " / " + expected);
        el("detail").textContent = t("tabNotice");
      },
    });
    el("detail").textContent = t("collectionsHint");
    return;
  }
  if (kind === "bookmarks")
    for (const notice of document.querySelectorAll(
      "[data-i18n=favoritesWarning]",
    ))
      notice.hidden = false;
  if (strategy === "inspect") {
    const api = await connect(signal, sourceId);
    el("handle").textContent = api.handle;
    if (grid) {
      const samples = [];
      const preview = new Queue();
      el("workspace").hidden = true;
      document.querySelector("[data-login]").hidden = true;
      try {
        const page = await api.list("0", kind);
        if (page.itemList?.length === 0) throw new Error("emptySection");
        samples.push(...pageItems(page));
      } catch (error) {
        if (
          ![
            "network",
            "invalidData",
            "timeout",
            "incomplete",
            "emptySection",
          ].includes(error.message)
        )
          throw error;
        try {
          await collectGrid({
            api,
            kind,
            scan: preview,
            accept: () => true,
            wait: () => delay(600, preview.signal),
            onPage: (_, added) => {
              samples.push(...added);
              if (added.length) preview.stop();
            },
          });
        } catch (e) {
          if (e !== preview.signal.reason) throw e;
        }
      }
      items = samples;
      status(items.length ? "connected" : "none", "noChanges");
      if (items.length) {
        el("workspace").hidden = false;
        el("workspace").classList.add("preview");
        el("stop").hidden = true;
        el("collection").hidden = false;
        el("choose").hidden = true;
        el("processing").hidden = false;
        el("total").textContent = items.length;
        el("pages").textContent = 1;
        render();
      }
      return;
    }
    const first = pageItems(await api.list("0")).find((item) => item.url);
    signal.throwIfAborted();
    el("workspace").hidden = true;
    document.querySelector("[data-login]").hidden = true;
    status("connected", "readOnlyHint");
    el("detail").textContent +=
      " · " + t(api.canUnlike ? "directReady" : "directMissing");
    if (!first) return;
    const button = el("checkHeart");
    button.hidden = false;
    await new Promise((resolve) => {
      button.onclick = resolve;
    });
    button.hidden = true;
    status("opening", "keep");
    const result = await checkHeart(api, first, queue);
    status(
      result === "active" ? "heartActive" : "heartUnavailable",
      "noChanges",
    );
    if (result !== "active") el("detail").textContent += " · " + result;
    return;
  }
  if (!["manual", "auto"].includes(strategy)) throw new Error("expired");
  const automatic = strategy === "auto";
  const terms = keywords(mode, words);
  const accept = rules(advanced);
  const summary = [
    ...terms,
    ...Object.entries(advanced).map(([k, v]) => t(k) + " · " + v),
  ];
  preferences(config);
  const api = await connect(signal, sourceId);
  el("handle").textContent = api.handle;
  el("scope").textContent = summary.length ? summary.join(" · ") : t("all");
  el("download").textContent =
    t("download") + " · " + config.exportFileType.toUpperCase();
  el("download").onclick = () => download(config.exportFileType);
  document.querySelector("[data-login]").hidden = true;
  let pending;
  if (resumeId) {
    const { batch, ids } = await saved(resumeId);
    if (automatic || batch?.id !== resumeId || (batch.kind ?? "likes") !== kind)
      throw new Error("expired");
    pending = remaining(ids, batch, await api.fingerprint());
    el("keepManual").checked = true;
    el("keepManual").disabled = true;
    el("scope").textContent = t("recover");
  }
  const fastAvailable = !grid;
  for (const id of ["fastAuto", "fastManual"])
    el(id).parentElement.hidden = !fastAvailable;
  if (automatic) await confirmAutomatic(summary);
  if (automatic && !grid && el("fastAuto").checked)
    await api.prepareFast(queue);
  function allowPause(phase, detail, task = queue) {
    el("pause").hidden = false;
    el("pause").textContent = t("pause");
    el("pause").onclick = () => {
      if (task.paused) task.resume();
      else task.pause();
      status(task.paused ? "paused" : phase, task.paused ? "pending" : detail);
      el("pause").textContent = t(task.paused ? "resume" : "pause");
    };
  }
  // Terminar la lectura no autoriza escrituras. La cola de retirada tiene
  // su propia señal y solo se usa tras confirmar el alcance parcial.
  const scan = new Queue();
  const cancelScan = () => scan.stop();
  signal.throwIfAborted();
  signal.addEventListener("abort", cancelScan, { once: true });
  const unseen = new Set(pending);
  let partial = false;
  editable = !automatic;
  status("listing", "scanHint");
  allowPause("listing", "scanHint", scan);
  el("stop").onclick = () => {
    partial = true;
    scan.stop();
  };
  const interrupted = new Promise((_, reject) => {
    scan.signal.addEventListener("abort", () => reject(scan.signal.reason), {
      once: true,
    });
  });
  let profileGrid = false;
  let receivedPage = false;
  const options = {
    kind,
    scan,
    api,
    list: async (cursor) => {
      await scan.ready();
      const page = await api.list(cursor, kind);
      if (grid && cursor === "0" && page.itemList?.length === 0)
        throw new Error("emptySection");
      return page;
    },
    terms,
    accept: (item) => (!pending || pending.has(item.id)) && accept(item),
    signal: scan.signal,
    wait: () =>
      delay(profileGrid ? 900 : config.pagePauseSeconds * 1000, scan.signal),
    onPage: ({ pages, listed }, added) => {
      receivedPage = true;
      el("pages").textContent = pages;
      el("total").textContent = listed;
      for (const item of added) {
        unseen.delete(item.id);
        items.push(item);
        if (selectNew) selected.add(item.id);
      }
      if (items.length) {
        el("collection").hidden = false;
        render();
      }
    },
  };
  async function readList() {
    try {
      return await collect(options);
    } catch (error) {
      // La cuadrícula se usa únicamente antes de recibir páginas de la lista.
      if (
        scan.signal.aborted ||
        summary.length ||
        receivedPage ||
        !(
          grid
            ? [
                "network",
                "timeout",
                "invalidData",
                "incomplete",
                "emptySection",
              ]
            : ["network", "timeout"]
        ).includes(error.message)
      )
        throw error;
      profileGrid = true;
      return collectGrid(options);
    }
  }
  try {
    await Promise.race([interrupted, readList()]);
    await scan.ready();
  } catch (error) {
    if (!partial || error !== scan.signal.reason) throw error;
  } finally {
    signal.removeEventListener("abort", cancelScan);
    el("stop").onclick = stop;
    el("pause").hidden = true;
  }
  signal.throwIfAborted();
  if (!items.length || (partial && !selected.size)) {
    return status(partial ? "stopped" : "none", "noChanges");
  }
  let targets = items;
  if (!automatic || partial) {
    el("fastManual").parentElement.hidden = !fastAvailable;
    if (automatic) el("fastManual").checked = el("fastAuto").checked;
    if (automatic) el("keepManual").checked = el("keepAuto").checked;
    status(partial ? "partial" : "selection", grid ? "gridHint" : "selectHint");
    targets = await confirmSelection(api.handle, partial);
  }
  signal.throwIfAborted();
  el("collection").hidden = false;
  el("choose").hidden = true;
  el("processing").hidden = false;
  render();
  el("menu").hidden = true;
  const fast =
    fastAvailable &&
    el(automatic && !partial ? "fastAuto" : "fastManual").checked;
  if (fast && (!automatic || partial)) await api.prepareFast(queue);
  const phase = fast ? "directReady" : "running";
  status(phase, "pending");
  el("progress").hidden = false;
  el("progress").max = targets.length;
  el("stop").textContent = t("stop");
  const remember = el(
    automatic && !partial ? "keepAuto" : "keepManual",
  ).checked;
  const journal = remember
    ? await begin(
        await api.fingerprint(),
        targets,
        resumeId,
        partial || profileGrid ? [...unseen] : [],
        kind,
      )
    : null;
  const times =
    config.requestIntervalMode === "range"
      ? Object.values(config.requestIntervalRange)
      : config.requestIntervalSet;
  const started = Date.now();
  const baseTime =
    times.reduce((a, b) => a + b) / times.length + (fast ? 0.5 : 5);
  const estimate = () => {
    const left = targets.length - processed();
    const seconds =
      processed() > 1 ? (Date.now() - started) / 1000 / processed() : baseTime;
    el("eta").hidden = left < 2;
    el("eta").textContent = t("estimate") + " · " + eta((left - 1) * seconds);
  };
  estimate();
  allowPause(phase, "pending");
  const index = new Map(targets.map((item) => [item.id, item]));
  const progress = (id, n) => {
    el("detail").textContent =
      label() + " · " + n + " / " + targets.length + " · " + id;
  };
  const wait = () => delay(interval(config), signal);
  const onChange = async (item) => {
    updateResults(item);
    estimate();
    if (results.removed.at(-1) === item) await journal?.confirm();
    if (results.skipped.at(-1) === item) await journal?.skip();
  };
  let batchNumber = 0;
  while (processed() < targets.length) {
    const offset = processed();
    try {
      if (fast) {
        await runBatches(targets.slice(offset), {
          api,
          queue,
          results,
          wait,
          onChange,
          reserve: () => journal?.reserve(),
          progress: (_, n, inBatch) => {
            if (inBatch === 1) batchNumber++;
            if (queue.paused || signal.aborted) return;
            el("detail").textContent =
              t("batchLabel") +
              " " +
              batchNumber +
              " · " +
              t("sent") +
              " " +
              (offset + n - results.skipped.length) +
              " · " +
              t("awaiting") +
              " " +
              inBatch;
          },
          verifying: (count) => {
            if (queue.paused || signal.aborted) return;
            el("detail").textContent = t("verifying") + " · " + count;
          },
        });
      } else {
        await queue.run(targets.slice(offset), {
          results,
          onChange,
          remove: async (id) => {
            progress(id, processed() + 1);
            const item = index.get(id);
            try {
              return await removeItem(api, kind, item, queue, () =>
                journal?.reserve(),
              );
            } catch (error) {
              item.reason = [
                "challenge",
                "loginRequired",
                "sessionChanged",
                "verifyResult",
                "tabUnavailable",
                "timeout",
                "invalidData",
              ].includes(error.message)
                ? error.message
                : "interrupted";
              throw error;
            }
          },
          wait,
        });
      }
    } catch (error) {
      const left = targets.length - processed();
      const recoverable = fast
        ? ["batchStalled", "incomplete", "invalidData", "network", "timeout"]
        : ["playerStalled", "noControls"];
      if (signal.aborted || !left || !recoverable.includes(error.message))
        throw error;
      status(error.message, "resumeHint");
      el("menu").hidden = false;
      el("eta").hidden = true;
      el("pause").textContent = t("resumeRemaining") + " · " + left;
      await new Promise((resolve, reject) => {
        const abort = () => reject(signal.reason);
        signal.addEventListener("abort", abort, { once: true });
        el("pause").onclick = () => {
          signal.removeEventListener("abort", abort);
          queue.resume();
          resolve();
        };
      });
      el("menu").hidden = true;
      status(phase, "pending");
      allowPause(phase, "pending");
      await wait();
      await api.ensure();
    }
  }
  status(
    results.failed.length
      ? "partialDone"
      : grid || profileGrid
        ? "gridFinished"
        : "finished",
    results.failed.length
      ? "uncertainHint"
      : results.skipped.length
        ? "skippedHint"
        : "reload",
  );
}

async function start() {
  const key = location.hash.slice(1);
  history.replaceState(null, "", "review.html");
  if (!/^[0-9a-f-]{36}$/.test(key)) throw new Error("expired");
  const job = (await webext.storage.session.get(key))[key];
  await webext.storage.session.remove(key);
  if (!job || Date.now() - job.created > 60_000) throw new Error("expired");
  await navigator.locks.request(
    "tiktok-review",
    { ifAvailable: true },
    async (lock) => {
      if (!lock) throw new Error("busy");
      el("workspace").hidden = false;
      await run(job);
    },
  );
}

status("opening", "keep");
try {
  await start();
} catch (error) {
  const code = signal.aborted ? "stopped" : error.message;
  const known = [
    "stopped",
    "busy",
    "expired",
    "network",
    "openTab",
    "tabUnavailable",
    "verifyResult",
    "noControls",
    "directMissing",
    "batchStalled",
    "playerStalled",
    "challenge",
    "sectionMissing",
    "rateLimited",
    "sessionChanged",
    "invalidData",
    "incomplete",
    "loginRequired",
    "timeout",
    "invalidSettings",
    "invalidFilter",
    "badRules",
  ];
  if (
    code === "loginRequired" ||
    code === "sessionChanged" ||
    code === "openTab"
  )
    document.querySelector("[data-login]").hidden = false;
  status(
    known.includes(code) ? code : "unavailable",
    code === "directMissing"
      ? "directHelp"
      : code === "noControls"
        ? "skippedHint"
        : results.failed.length
          ? "check"
          : code === "openTab" || code === "tabUnavailable"
            ? "keep"
            : "restart",
  );
  if (processed())
    el("detail").textContent +=
      " · " + t("pendingCount") + " " + (selected.size - processed());
} finally {
  el("menu").hidden = false;
  editable = false;
  el("eta").hidden = true;
  el("pause").hidden = el("confirm").hidden = el("stop").hidden = true;
  if (items.length) render();
}
