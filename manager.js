import { webext } from "./platform.js";
import { byId as el, t } from "./common.js";
import { discover, inspect, videoPath } from "./controls.js";
import { delay } from "./core.js";

const modes = Array.from(el("modes").querySelectorAll("button"));
let kind = "bookmarks";
const selected = new Set();
function sync() {
  el("count").textContent = selected.size;
  el("proceed").disabled = !selected.size;
}
function reset() {
  selected.clear();
  el("videos").replaceChildren();
  el("candidates").replaceChildren();
  el("links").hidden = true;
  el("feedback").textContent = "";
  sync();
}
for (const option of modes)
  option.onclick = () => {
    reset();
    kind = option.dataset.kind || option.dataset.i18n;
    for (const node of modes)
      node.setAttribute("aria-pressed", String(node === option));
  };
function append(record) {
  const row = document.createElement("li");
  const label = document.createElement("label");
  const box = document.createElement("input");
  box.type = "checkbox";
  box.onchange = () => {
    if (box.checked) selected.add(record);
    else selected.delete(record);
    sync();
  };
  label.append(box, record.handle + " · " + record.path.slice(1));
  const outcome = document.createElement("small");
  row.append(label, outcome);
  record.message = (key) => {
    outcome.textContent = t(key);
  };
  el("videos").append(row);
}
function appendLink(path, verified) {
  const row = document.createElement("li");
  const link = document.createElement("a");
  link.href = "https://www.tiktok.com" + path;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = path.slice(1) + " ↗";
  const note = document.createElement("small");
  note.textContent = verified
    ? t(kind === "reposts" ? "shared" : kind)
    : t("unverified");
  row.append(link, note);
  el("candidates").append(row);
  el("links").hidden = false;
}
function freeze(value) {
  for (const field of document.querySelectorAll(
    "main button:not(#stop),main input",
  ))
    field.disabled = value;
  el("stop").hidden = !value;
}
async function exclusive(operation) {
  const controller = new AbortController();
  freeze(true);
  el("stop").onclick = () => controller.abort(new Error("stopped"));
  try {
    await navigator.locks.request(
      "tiktok-review",
      { ifAvailable: true },
      async (lock) => {
        if (!lock) throw new Error("busy");
        await operation(controller.signal);
      },
    );
  } catch (error) {
    el("feedback").textContent = t(
      ["busy", "sessionChanged", "stopped", "verifyResult"].includes(
        error.message,
      )
        ? error.message
        : "unavailable",
    );
  } finally {
    freeze(false);
    sync();
  }
}
el("scan").onclick = () =>
  exclusive(async (signal) => {
    reset();
    el("feedback").textContent = t("listing");
    const tabs = await webext.tabs.query({ currentWindow: true });
    let handle;
    const seen = new Set();
    const ready = [];
    const links = new Map();
    for (const tab of tabs) {
      signal.throwIfAborted();
      const path = videoPath(tab.url);
      if (!path) {
        const grid = await discover(tab, kind).catch(() => []);
        for (const item of grid) {
          if (!links.has(item.path) || item.verified)
            links.set(item.path, item.verified);
        }
        continue;
      }
      if (seen.has(path)) continue;
      if (!links.has(path)) links.set(path, false);
      const record = await inspect(tab, kind).catch(() => null);
      if (!record) continue;
      handle ??= record.handle;
      if (record.handle !== handle) throw new Error("sessionChanged");
      seen.add(path);
      ready.push(record);
    }
    signal.throwIfAborted();
    for (const record of ready) {
      append(record);
      links.delete(record.path);
    }
    for (const [path, verified] of links) appendLink(path, verified);
    el("feedback").textContent = ready.length
      ? t(kind) + " · " + ready.length
      : links.size
        ? t("reviewLinks") + " · " + links.size
        : t("noControls");
  });
const dialog = el("decision");
el("proceed").onclick = () => {
  if (!selected.size) return;
  el("operation").textContent = t(kind);
  el("details").textContent = Array.from(
    selected,
    (r) => r.handle + " · " + r.path.slice(1),
  ).join("\n");
  dialog.returnValue = "cancel";
  dialog.showModal();
};
dialog.onclose = () => {
  if (dialog.returnValue !== "accept" || !selected.size) return;
  const targets = [...selected];
  exclusive(async (signal) => {
    try {
      for (const [i, target] of targets.entries()) {
        if (i) await delay(3000, signal);
        signal.throwIfAborted();
        el("feedback").textContent =
          t(kind) + " · " + (i + 1) + " / " + targets.length;
        try {
          await target.apply(signal);
          target.message("visibleChange");
        } catch (error) {
          target.message("uncertain");
          throw error;
        }
      }
      el("feedback").textContent =
        t("visibleChange") + " · " + targets.length + ". " + t("verifyResult");
    } finally {
      selected.clear();
      for (const box of el("videos").querySelectorAll("input")) box.remove();
    }
  });
};
