import { webext } from "./platform.js";
import { byId as el, t } from "./common.js";
import { defaults, keywords, preferences } from "./core.js";

const form = el("options");
el("version").textContent = "v" + webext.runtime.getManifest().version;
el("words").placeholder = t("sample");

function sync() {
  const filtering = el("filter").checked;
  const auto = form.elements.strategy.value === "auto";
  el("hint").textContent = t(
    auto ? (filtering ? "autoFilter" : "autoHint") : "hint",
  );
  el("action").textContent = t(
    auto ? (filtering ? "removeMatches" : "removeAll") : "review",
  );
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
  const key = crypto.randomUUID();
  await webext.storage.session.set({
    [key]: { ...job, created: Date.now() },
  });
  try {
    await webext.tabs.create({
      url: webext.runtime.getURL("review.html") + "#" + key,
    });
  } catch (error) {
    await webext.storage.session.remove(key);
    throw error;
  }
  window.close();
}
el("inspect").onclick = async () => {
  el("inspect").disabled = true;
  try {
    await launch({ strategy: "inspect" });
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
    const mode = el("filter").checked ? "filter" : "all";
    const strategy = form.elements.strategy.value;
    const words = mode === "filter" ? el("words").value.trim() : "";
    keywords(mode, words);
    const config = read();
    await webext.storage.local.set({
      tlvrConfig: { ...config, useKeywords: mode === "filter" },
    });
    await launch({ strategy, mode, words, config });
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
