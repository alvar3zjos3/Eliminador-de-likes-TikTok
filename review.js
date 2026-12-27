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
import { connect } from "./tiktok.js";

import { begin, saved, remaining, eta } from "./journal.js";
import { rules } from "./rules.js";
const queue = new Queue();
const { signal } = queue;
const results = { removed: [], failed: [] };
const selected = new Set();
const pageSize = 10;
let page = 0;
let items = [];
let editable = false;
const outcomes = new Map();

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
  if (el("toggle").checked) for (const item of items) selected.add(item.id);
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

function confirmSelection(handle) {
  editable = true;
  el("confirm").hidden = false;
  el("collection").hidden = false;
  el("stop").textContent = t("cancel");
  el("quantity").textContent = "";
  el("confirm").onclick = () => {
    if (!selected.size || !editable) return;
    el("quantity").textContent =
      handle + " · " + selected.size + " " + t("likes");
    el("dialog").returnValue = "cancel";
    el("dialog").showModal();
  };
  render();
  return new Promise((resolve, reject) => {
    function cancelled() {
      reject(signal.reason);
    }
    signal.addEventListener("abort", cancelled, { once: true });
    el("dialog").onclose = () => {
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
  outcomes.set(item.id, results.failed.includes(item) ? "failed" : "confirmed");
  if (items.slice(page * pageSize, (page + 1) * pageSize).includes(item))
    render();
  el("done").textContent = results.removed.length;
  el("failed").textContent = results.failed.length;
  el("progress").value = results.removed.length;
  el("download").hidden = !results.removed.length && !results.failed.length;
}

function download(format) {
  const blob = new Blob([report(results, format)], {
    type:
      (format === "csv" ? "text/csv" : "application/json") + ";charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "tiktok-" + Date.now() + "." + format;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

el("stop").onclick = () => {
  el("stop").disabled = true;
  el("pause").disabled = true;
  status("stopping", "pending");
  queue.stop();
};
window.addEventListener("pagehide", () => queue.stop(), { once: true });

async function run({ config, mode, words, strategy, resumeId, advanced = {} }) {
  if (strategy === "inspect") {
    const api = await connect(signal);
    el("handle").textContent = api.handle;
    pageItems(await api.list("0"));
    signal.throwIfAborted();
    el("workspace").hidden = true;
    document.querySelector("[data-login]").hidden = true;
    return status("connected", "readOnlyHint");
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
  const api = await connect(signal);
  el("handle").textContent = api.handle;
  el("scope").textContent = summary.length ? summary.join(" · ") : t("all");
  el("download").textContent =
    t("download") + " · " + config.exportFileType.toUpperCase();
  el("download").onclick = () => download(config.exportFileType);
  document.querySelector("[data-login]").hidden = true;
  let pending;
  if (resumeId) {
    const { batch, ids } = await saved();
    if (automatic || batch?.id !== resumeId) throw new Error("expired");
    pending = remaining(ids, batch, await api.fingerprint());
    el("keepManual").checked = true;
    el("keepManual").disabled = true;
    el("scope").textContent = t("recover");
  }
  if (automatic) await confirmAutomatic(summary);
  function allowPause(phase, detail) {
    el("pause").hidden = false;
    el("pause").onclick = () => {
      if (queue.paused) queue.resume();
      else queue.pause();
      status(
        queue.paused ? "paused" : phase,
        queue.paused ? "pending" : detail,
      );
      el("pause").textContent = t(queue.paused ? "resume" : "pause");
    };
  }
  const hint = automatic ? "keep" : "safe";
  status("listing", hint);
  allowPause("listing", hint);
  items = await collect({
    list: async (cursor) => {
      await queue.ready();
      return api.list(cursor);
    },
    terms,
    accept,
    signal,
    wait: () => delay(config.pagePauseSeconds * 1000, signal),
    onPage: ({ pages, listed, matches }) => {
      el("pages").textContent = pages;
      el("total").textContent = listed;
      el("count").textContent = matches;
    },
  });
  await queue.ready();
  el("pause").hidden = true;
  if (pending) items = items.filter((v) => pending.has(v.id));
  if (!items.length) return status("none", "safe");
  for (const item of items) selected.add(item.id);
  let targets = items;
  if (!automatic) {
    status("selection", "selectHint");
    targets = await confirmSelection(api.handle);
  }
  el("collection").hidden = false;
  el("choose").hidden = true;
  el("processing").hidden = false;
  render();
  status("running", "pending");
  el("progress").hidden = false;
  el("progress").max = targets.length;
  el("stop").textContent = t("stop");
  const remember = el(automatic ? "keepAuto" : "keepManual").checked;
  const journal = remember
    ? await begin(await api.fingerprint(), targets, resumeId)
    : null;
  const times =
    config.requestIntervalMode === "range"
      ? Object.values(config.requestIntervalRange)
      : config.requestIntervalSet;
  const seconds = times.reduce((a, b) => a + b) / times.length;
  const estimate = () => {
    const left = targets.length - results.removed.length;
    el("eta").hidden = left < 2;
    el("eta").textContent = t("estimate") + " · " + eta((left - 1) * seconds);
  };
  estimate();
  allowPause("running", "pending");
  await queue.run(targets, {
    results,
    onChange: async (item) => {
      updateResults(item);
      estimate();
      if (results.removed.at(-1) === item) await journal?.confirm();
    },
    remove: async (id) => {
      await journal?.reserve();
      return api.remove(id, queue);
    },
    wait: () => delay(interval(config), signal),
  });
  status("finished", "reload");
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
    "savedJob",
    "expired",
    "network",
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
  if (code === "loginRequired" || code === "sessionChanged")
    document.querySelector("[data-login]").hidden = false;
  status(
    known.includes(code) ? code : "unavailable",
    results.failed.length ? "check" : "restart",
  );
} finally {
  editable = false;
  el("eta").hidden = true;
  el("pause").hidden = el("confirm").hidden = el("stop").hidden = true;
  if (items.length) render();
}
