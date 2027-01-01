import { sourceTab } from "./tiktok.js";
import { webext } from "./platform.js";
import { byId as el, t } from "./common.js";
import { defaults, keywords, preferences } from "./core.js";

import { rules } from "./rules.js";
const inTab = location.hash === "#menu";
const previous = inTab
  ? JSON.parse(sessionStorage.getItem("returnMenu") || "null")
  : null;
if (inTab) document.body.classList.add("standalone");
let advanced = {};
const fields = ["after", "before", "authors", "tags", "exclude"];
el("openRules").onclick = () => {
  for (const key of fields) el(key).value = advanced[key] ?? "";
  el("badRules").hidden = true;
  el("rules").showModal();
};
el("back").onclick = () => el("rules").close();
el("clear").onclick = () => el("ruleForm").reset();
el("ruleForm").onsubmit = (e) => {
  e.preventDefault();
  const raw = Object.fromEntries(
    fields.map((k) => [k, el(k).value]).filter(([, v]) => v.length),
  );
  try {
    rules(raw);
  } catch {
    el("badRules").hidden = false;
    return;
  }
  advanced = raw;
  el("rules").close();
  sync();
};
const form = el("options");
el("version").textContent = "v" + webext.runtime.getManifest().version;
el("words").placeholder = t("sample");

function sync() {
  const kind = form.elements.kind.value;
  const likes = kind === "likes";
  el("reviewCollections").hidden = kind !== "bookmarks";
  const filtering = likes && el("filter").checked;
  document.querySelector(".filterLine").hidden = !likes;
  const count = Object.keys(advanced).length;
  el("openRules").textContent = t("advanced") + (count ? " · " + count : "");
  const limited = filtering || count;
  const auto = form.elements.strategy.value === "auto";
  el("hint").textContent = t(
    auto ? (limited ? "autoFilter" : "autoHint") : "hint",
  );
  el("action").textContent = t(
    auto ? (limited ? "removeMatches" : "removeAll") : "review",
  );
  if (!likes) {
    el("hint").textContent = t("gridHint");
    el("action").textContent = auto ? t(kind) : t("selection");
  }
  const range = el("mode").value === "range";
  el("terms").hidden = !filtering;
  el("range").hidden = !range;
  el("fixed").hidden = range;
  el("min").disabled = el("max").disabled = !range;
  el("values").disabled = range;
  const time = range
    ? el("min").value + "–" + el("max").value + " s"
    : t("fixed");
  el("summary").textContent = time + " · " + el("format").value.toUpperCase();
  el("error").hidden = true;
}

function read() {
  const range = el("mode").value === "range";
  return preferences({
    requestIntervalMode: el("mode").value,
    requestIntervalRange: range
      ? { min: el("min").valueAsNumber, max: el("max").valueAsNumber }
      : defaults.requestIntervalRange,
    requestIntervalSet: range
      ? defaults.requestIntervalSet
      : el("values")
          .value.split(",")
          .map((s) => (/^\d+$/.test(s.trim()) ? Number(s) : NaN)),
    pagePauseSeconds: el("pause").valueAsNumber,
    exportFileType: el("format").value,
  });
}

function showError(message) {
  el("error").textContent = t(message);
  el("error").hidden = false;
}

async function launch(job) {
  const bound = previous?.sourceId;
  const original = Number.isInteger(bound)
    ? await webext.tabs.get(bound).catch(() => null)
    : null;
  const sourceId = original?.url?.startsWith("https://www.tiktok.com/")
    ? bound
    : await sourceTab();
  if (sourceId === null) {
    showError("openTab");
    el("review").disabled = el("inspect").disabled = false;
    return;
  }
  const key = crypto.randomUUID();
  await webext.storage.session.set({
    [key]: { ...job, sourceId, created: Date.now() },
  });
  try {
    const url = webext.runtime.getURL("review.html") + "#" + key;
    if (inTab) {
      location.replace(url);
      return;
    }
    await webext.tabs.create({ url });
  } catch (error) {
    await webext.storage.session.remove(key);
    throw error;
  }
  window.close();
}
el("reviewCollections").onclick = async () => {
  const button = el("reviewCollections");
  button.disabled = true;
  try {
    await launch({ strategy: "collections" });
  } catch {
    showError("unavailable");
  } finally {
    button.disabled = false;
  }
};
el("inspect").onclick = async () => {
  el("inspect").disabled = true;
  try {
    await launch({
      strategy: "inspect",
      kind: form.elements.kind.value,
      mode: "all",
    });
  } catch {
    showError("unavailable");
    el("inspect").disabled = false;
  }
};
form.addEventListener("input", sync);
form.addEventListener(
  "invalid",
  () => {
    el("settings").open = true;
  },
  true,
);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (el("review").disabled) return;
  el("review").disabled = true;
  try {
    const kind = form.elements.kind.value;
    const mode = kind === "likes" && el("filter").checked ? "filter" : "all";
    const strategy = form.elements.strategy.value;
    const words = mode === "filter" ? el("words").value.trim() : "";
    keywords(mode, words);
    const config = read();
    await webext.storage.local.set({
      tlvrConfig: { ...config, useKeywords: el("filter").checked },
    });
    await launch({
      kind,
      strategy,
      mode,
      words,
      config,
      advanced: kind === "likes" ? advanced : {},
    });
  } catch (error) {
    if (error.message === "invalidSettings") el("settings").open = true;
    if (error.message === "invalidFilter") el("words").focus();
    showError(
      ["invalidFilter", "invalidSettings"].includes(error.message)
        ? error.message
        : "unavailable",
    );
    el("review").disabled = false;
  }
});

try {
  const { tlvrConfig } = await webext.storage.local.get("tlvrConfig");
  let config = defaults;
  if (tlvrConfig) {
    try {
      config = preferences(tlvrConfig);
    } catch {
      config = defaults;
    }
    await webext.storage.local.set({
      tlvrConfig: { ...config, useKeywords: !!tlvrConfig.useKeywords },
    });
  }
  if (["likes", "bookmarks", "reposts"].includes(previous?.kind))
    form.elements.kind.value = previous.kind;
  if (previous?.strategy === "manual") form.elements.strategy.value = "manual";
  el("mode").value = config.requestIntervalMode;
  el("min").value = config.requestIntervalRange.min;
  el("max").value = config.requestIntervalRange.max;
  el("values").value = config.requestIntervalSet.join(", ");
  el("pause").value = config.pagePauseSeconds;
  el("format").value = config.exportFileType;
  el("filter").checked = !!tlvrConfig?.useKeywords;
  sync();
  el("inspect").disabled = false;
  el("review").disabled = false;
} catch {
  showError("unavailable");
}
