import { webext } from "./platform.js";
import { byId as el, t } from "./common.js";
import { saved } from "./journal.js";
import { defaults, preferences } from "./core.js";

async function render() {
  const { batch, timeline = [], ids = [] } = await saved();
  el("historyList").replaceChildren();
  el("empty").hidden = !!timeline.length;
  el("forget").hidden = !timeline.length;
  for (const entry of timeline) {
    const line = document.createElement("p");
    line.textContent = [
      new Date(entry.time).toLocaleString(),
      t("removed") + " " + entry.done + " / " + entry.size,
      entry.uncertain ? t("interrupted") : "",
    ]
      .filter(Boolean)
      .join(" · ");
    el("historyList").append(line);
  }
  el("recover").hidden = !batch || batch.next >= ids.length;
  el("recover").onclick = async () => {
    try {
      const { tlvrConfig } = await webext.storage.local.get("tlvrConfig");
      const key = crypto.randomUUID();
      await webext.storage.session.set({
        [key]: {
          strategy: "manual",
          resumeId: batch.id,
          mode: "all",
          words: "",
          config: preferences(tlvrConfig ?? defaults),
          created: Date.now(),
        },
      });
      location.assign("review.html#" + key);
    } catch {
      el("problem").textContent = t("unavailable");
    }
  };
}
el("forget").onclick = async () => {
  if (!confirm(t("forget") + "?")) return;
  try {
    await navigator.locks.request(
      "tiktok-review",
      { ifAvailable: true },
      async (lock) => {
        if (!lock) {
          el("problem").textContent = t("busy");
          return;
        }
        await webext.storage.local.remove(["timeline", "batch", "ids"]);
        el("problem").textContent = "";
        await render();
      },
    );
  } catch {
    el("problem").textContent = t("unavailable");
  }
};
try {
  await render();
} catch {
  el("problem").textContent = t("unavailable");
}
