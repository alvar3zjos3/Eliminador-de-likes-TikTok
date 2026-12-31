import { webext } from "./platform.js";
import { byId as el, t } from "./common.js";
import { saved } from "./journal.js";
import { defaults, preferences } from "./core.js";

import { summarize, activityReport } from "./activity.js";
function draw(summary) {
  const totals = el("totals");
  totals.replaceChildren();
  for (const [key, value] of [
    ["sessions", summary.sessions.length],
    ["removed", summary.removed],
    ["uncertain", summary.unconfirmed],
  ]) {
    const tile = document.createElement("div");
    const n = document.createElement("strong");
    n.textContent = value.toLocaleString();
    tile.append(t(key), n);
    totals.append(tile);
  }
  for (const [kind, key] of [
    ["likes", "likes"],
    ["reposts", "shared"],
    ["bookmarks", "favorites"],
  ]) {
    const tile = document.createElement("div");
    const count = document.createElement("strong");
    count.textContent = summary.sessions
      .filter((s) => s.kind === kind)
      .reduce((sum, s) => sum + s.done, 0)
      .toLocaleString();
    tile.append(t(key), count);
    totals.append(tile);
  }
  const chart = el("chart");
  chart.replaceChildren();
  const max = Math.max(1, ...summary.daily.map((d) => d.count));
  for (const { date, count } of summary.daily) {
    const row = document.createElement("label");
    const bar = document.createElement("meter");
    bar.max = max;
    bar.value = count;
    row.append(date, bar, String(count));
    chart.append(row);
  }
  for (const type of ["csv", "json"]) {
    el(type).disabled = !summary.sessions.length;
    el(type).onclick = () => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([activityReport(summary, type)], {
          type: type === "csv" ? "text/csv;charset=utf-8" : "application/json",
        }),
      );
      link.download = "actividad-" + Date.now() + "." + type;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1500);
    };
  }
}
el("period").onchange = () =>
  render().catch(() => {
    el("problem").textContent = t("unavailable");
  });
async function render() {
  const { lists, timeline } = await saved();
  el("historyList").replaceChildren();
  const summary = summarize(timeline, Number(el("period").value));
  el("activity").hidden = !timeline.length;
  draw(summary);
  el("empty").hidden = !!summary.sessions.length;
  el("forget").hidden = !timeline.length;
  for (const entry of summary.sessions) {
    const line = document.createElement("p");
    line.textContent = [
      t(
        entry.kind === "bookmarks"
          ? "favorites"
          : entry.kind === "reposts"
            ? "shared"
            : "likes",
      ),
      new Date(entry.started).toLocaleString(),
      t("removed") + " " + entry.done + " / " + entry.size,
      entry.uncertain ? t("interrupted") : "",
    ]
      .filter(Boolean)
      .join(" · ");
    el("historyList").append(line);
  }
  el("recover").hidden = !lists.length;
  el("recover").replaceChildren();
  for (const { batch, ids } of lists) {
    const button = document.createElement("button");
    button.className = "primary";
    button.textContent = [
      t("recover"),
      t(
        batch.kind === "bookmarks"
          ? "favorites"
          : batch.kind === "reposts"
            ? "shared"
            : "likes",
      ),
      ids.length - batch.next,
    ].join(" · ");
    el("recover").append(button);
    button.onclick = async () => {
      try {
        const { tlvrConfig } = await webext.storage.local.get("tlvrConfig");
        const key = crypto.randomUUID();
        await webext.storage.session.set({
          [key]: {
            strategy: "manual",
            resumeId: batch.id,
            kind: batch.kind ?? "likes",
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
        await webext.storage.local.remove([
          "timeline",
          "batch",
          "ids",
          "pendingLists",
        ]);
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
