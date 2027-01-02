export const defaults = {
  requestIntervalMode: "range",
  requestIntervalRange: { min: 2, max: 4 },
  requestIntervalSet: [1, 3, 5],
  pagePauseSeconds: 1,
  exportFileType: "csv",
};

function bounded(n, min, max) {
  return Number.isInteger(n) && n >= min && n <= max;
}

export function preferences(input) {
  const {
    requestIntervalMode,
    requestIntervalRange,
    requestIntervalSet,
    pagePauseSeconds,
    exportFileType,
  } = input;
  const { min, max } = requestIntervalRange;
  if (
    !["range", "set"].includes(requestIntervalMode) ||
    !bounded(min, 1, 10) ||
    !bounded(max, min, 10) ||
    !Array.isArray(requestIntervalSet) ||
    !bounded(requestIntervalSet.length, 1, 20) ||
    !requestIntervalSet.every((n) => bounded(n, 1, 10)) ||
    !bounded(pagePauseSeconds, 0, 120) ||
    !["csv", "json"].includes(exportFileType)
  ) {
    throw new Error("invalidSettings");
  }
  return {
    requestIntervalMode,
    requestIntervalRange: { min, max },
    requestIntervalSet,
    pagePauseSeconds,
    exportFileType,
  };
}

export function interval(config) {
  if (config.requestIntervalMode === "set") {
    const values = config.requestIntervalSet;
    return values[Math.floor(Math.random() * values.length)] * 1000;
  }
  const { min, max } = config.requestIntervalRange;
  return (min + Math.random() * (max - min)) * 1000;
}

function normalize(text) {
  return text.normalize("NFC").toLowerCase();
}

export function keywords(mode, text) {
  if (mode === "all") return [];
  if (mode !== "filter" || typeof text !== "string" || text.length > 300)
    throw new Error("invalidFilter");
  const terms = text
    .split(",")
    .map((s) => normalize(s.trim()))
    .filter(Boolean);
  if (!terms.length) throw new Error("invalidFilter");
  return [...new Set(terms)];
}

function digits(value) {
  if (Number.isSafeInteger(value)) value = String(value);
  if (typeof value !== "string" || !/^\d{1,20}$/.test(value))
    throw new Error("invalidData");
  return value;
}

function video(item) {
  const id = digits(item?.id);
  if (/^0/.test(id)) throw new Error("invalidData");
  const handle = item.author?.uniqueId;
  const known =
    typeof handle === "string" && /^[a-z0-9._]{1,64}$/i.test(handle);
  if (item.desc != null && typeof item.desc !== "string")
    throw new Error("invalidData");
  return {
    id,
    authorName: known ? "@" + handle : "",
    desc: item.desc ?? "",
    unknownText: item.desc == null,
    date: /^[1-9]\d{8,9}$/.test(item.createTime ?? "")
      ? new Date(Number(item.createTime) * 1000).toISOString().slice(0, 10)
      : "",
    url: known ? `https://www.tiktok.com/@${handle}/video/${id}` : "",
  };
}

// La colección cambia al quitar un Me gusta. Completar la lectura evita saltar páginas.
export async function collect({
  list,
  terms,
  wait,
  onPage,
  signal,
  accept = () => true,
}) {
  const cursors = new Set();
  const ids = new Set();
  const matches = [];
  let cursor = "0";
  for (;;) {
    signal.throwIfAborted();
    if (cursors.has(cursor)) throw new Error("incomplete");
    cursors.add(cursor);
    const page = await list(cursor);
    signal.throwIfAborted();
    const previous = ids.size;
    const offset = matches.length;
    for (const item of pageItems(page)) {
      if (ids.has(item.id)) continue;
      ids.add(item.id);
      if (
        !terms.length ||
        terms.some((term) => normalize(item.desc).includes(term))
      )
        if (accept(item)) matches.push(item);
    }
    onPage(
      { pages: cursors.size, listed: ids.size, matches: matches.length },
      matches.slice(offset),
    );
    if (!page.hasMore) return matches;
    if (
      ids.size === previous &&
      !page.itemList.every((item) => item?.isPhoto === true)
    )
      throw new Error("incomplete");
    cursor = digits(page.cursor);
    await wait();
  }
}

export function report({ removed, failed, skipped }, format) {
  if (format === "json")
    return JSON.stringify({ removed, failed, skipped }, null, 2);
  function cell(text) {
    const line = text.replace(/[\r\n\t]/g, " ");
    const safe = /^[\s\u200B-\u200F\uFEFF]*[=+\-@＝＋－＠]/u.test(line)
      ? "'" + line
      : line;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  const lines = ["id,authorName,desc,url,reason,status"];
  for (const [status, rows] of [
    ["removed", removed],
    ["failed", failed],
    ["skipped", skipped ?? []],
  ]) {
    for (const item of rows)
      lines.push(
        [
          item.id,
          item.authorName,
          item.desc,
          item.url,
          item.reason ?? "",
          status,
        ]
          .map(cell)
          .join(","),
      );
  }
  return "\uFEFF" + lines.join("\r\n");
}

export function delay(ms, signal) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve();
    }, ms);
    function cancel() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener("abort", cancel, { once: true });
  });
}

export class Queue {
  #controller = new AbortController();
  #resume;
  #gate;
  get signal() {
    return this.#controller.signal;
  }
  get paused() {
    return Boolean(this.#resume);
  }
  pause() {
    if (!this.paused)
      this.#gate = new Promise((resolve) => {
        this.#resume = resolve;
      });
  }
  resume() {
    this.#resume?.();
    this.#resume = null;
  }
  stop() {
    this.#controller.abort(new Error("stopped"));
    this.resume();
  }
  async ready() {
    while (this.paused) await this.#gate;
    this.signal.throwIfAborted();
  }
  async run(items, { remove, wait, results, onChange }) {
    let consecutive = 0;
    for (const [index, item] of items.entries()) {
      if (index) await wait();
      await this.ready();
      let result;
      try {
        result = await remove(item.id);
      } catch (error) {
        if (!this.signal.aborted || error !== this.signal.reason) {
          results.failed.push(item);
          await onChange(item);
          if (error.message === "verifyResult") {
            if (++consecutive >= 3) throw new Error("playerStalled");
            if (index + 1 < items.length) continue;
          }
        }
        throw error;
      }
      if (result?.skipped) {
        item.reason = result.skipped;
        results.skipped.push(item);
        consecutive++;
      } else {
        results.removed.push(item);
        consecutive = 0;
      }
      await onChange(item);
      if (consecutive >= 3) throw new Error("noControls");
    }
  }
}

export function pageItems(page) {
  if (
    !Array.isArray(page?.itemList) ||
    ![true, false, 1, 0].includes(page.hasMore)
  )
    throw new Error("invalidData");
  if (page.hasMore && (!page.itemList.length || digits(page.cursor) === "0"))
    throw new Error("incomplete");
  return page.itemList.filter((item) => item?.isPhoto !== true).map(video);
}
