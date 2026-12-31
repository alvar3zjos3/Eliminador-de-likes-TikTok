import { webext } from "./platform.js";
import { execute } from "./tiktok.js";
import {
  videoPath,
  inspect,
  inspectControl,
  actionPatterns,
} from "./controls.js";
import { delay } from "./core.js";

const origin = "https://www.tiktok.com";

// Se inyecta en la pestaña del perfil creada por la extensión. Nunca pulsa una tarjeta.
export function readGrid(kind, handle, identity, activate) {
  if (
    location.origin !== "https://www.tiktok.com" ||
    !["/profile", "/@" + handle].includes(
      location.pathname.replace(/\/$/, ""),
    ) ||
    (identity && identity !== globalThis.__likesDocument)
  )
    return { error: "sessionChanged" };
  if (
    document.querySelector(
      '[id^="captcha-"],[data-e2e="captcha"],iframe[src*="captcha"]',
    )
  )
    return { error: "verifyResult" };
  const visible = (el) =>
    el.getClientRects().length &&
    !el.closest(
      "[hidden],[aria-hidden=true],[inert],nav,aside,footer,[role=dialog]",
    ) &&
    getComputedStyle(el).visibility === "visible";
  const repost = kind === "reposts";
  const names = repost
    ? /^(compartidos|republicaciones|reposteos|reposts?|republicados|republications|republicações|erneut veröffentlicht|yeniden paylaşımlar|posting ulang|siaran semula)$/i
    : /^(guardados|favoritos|favou?rites|favoris|favoriten|favoriler|favorit|kegemaran)$/i;
  const marker = repost
    ? /^user-tab-reposts?$/
    : /^user-tab-(?:favorites?|saved)$/;
  const tabs = [
    ...document.querySelectorAll('[role=tab],[data-e2e^="user-tab"]'),
  ].filter(visible);
  const candidates = tabs.filter(
    (el) =>
      marker.test(el.dataset.e2e) ||
      names.test((el.getAttribute("aria-label") || el.innerText).trim()),
  );
  if (candidates.length !== 1) return { waiting: true };
  const tab = candidates[0];
  const specific = repost ? "repost" : "favorite";
  const panel = [
    ...document.querySelectorAll(
      '[data-e2e="user-' +
        specific +
        '-item-list"],[data-e2e="' +
        specific +
        '-list"]',
    ),
  ].find(visible);
  const selected = (el) =>
    el.matches(
      "[aria-selected=true],[aria-current=true],[data-state=active],[data-active=true]",
    ) ||
    (el.matches('[role=tab][tabindex="0"]:not([aria-selected])') &&
      tabs.some((other) => other.matches('[role=tab][tabindex="-1"]')));
  if (activate && !selected(tab) && !panel) {
    if (tab.matches("[disabled],[aria-disabled=true]"))
      return { error: "noControls" };
    tab.click();
    return { activated: true };
  }
  if (
    (!selected(tab) && !panel) ||
    tabs.some((el) => el !== tab && selected(el))
  )
    return { waiting: true };
  const controlled = document.getElementById(tab.getAttribute("aria-controls"));
  const grid =
    panel ||
    controlled ||
    [
      ...document.querySelectorAll(
        '[role=tabpanel],[data-e2e="user-post-item-list"]',
      ),
    ].find(visible);
  if (!grid || !visible(grid)) return { waiting: true };
  const links = [...grid.querySelectorAll('a[href*="/video/"]')].filter(
    visible,
  );
  const urls = links.map((el) => el.href);
  let container = grid;
  while (
    container &&
    !(
      container.scrollHeight > container.clientHeight &&
      /auto|scroll/.test(getComputedStyle(container).overflowY)
    )
  )
    container = container.parentElement;
  container ||= document.scrollingElement;
  const before = container.scrollTop;
  container.scrollBy(0, Math.max(240, container.clientHeight * 0.8));
  return {
    urls,
    before,
    height: container.scrollHeight,
    bottom: before + container.clientHeight >= container.scrollHeight - 4,
    loading: !!grid.querySelector("[aria-busy=true],[role=progressbar]"),
  };
}

// En una cuadrícula virtual se acumulan identificadores antes de efectuar cambios.
export async function collectGrid({ api, kind, scan, onPage, accept, wait }) {
  const seen = new Set();
  let activate = true,
    idle = 0,
    waiting = 0,
    previous = "",
    pages = 0;
  for (;;) {
    await scan.ready();
    const account = await api.verifyAccount();
    await scan.ready();
    const { result } = await execute(api.target, readGrid, [
      kind,
      account.uniqueId,
      api.identity ?? null,
      activate,
    ]);
    scan.signal.throwIfAborted();
    if (result?.error) throw new Error(result.error);
    if (result?.activated || result?.waiting) {
      if (result.activated) activate = false;
      if (pages || ++waiting > 24) throw new Error("noControls");
      await delay(500, scan.signal);
      continue;
    }
    if (!Array.isArray(result?.urls)) throw new Error("incomplete");
    activate = false;
    const added = [];
    const prior = seen.size;
    for (const url of result.urls) {
      const path = videoPath(url);
      if (!path) continue;
      const [, authorName, , id] = path.split("/");
      if (seen.has(id)) continue;
      seen.add(id);
      const item = {
        id,
        authorName,
        url: origin + path,
        desc: id,
        unknownText: true,
        date: "",
      };
      if (accept(item)) added.push(item);
    }
    const position = result.before + "/" + result.height;
    idle = prior === seen.size && previous === position ? idle + 1 : 0;
    previous = position;
    onPage({ pages: ++pages, listed: seen.size }, added);
    if (result.bottom && !result.loading && idle >= 3) return;
    if (idle >= 10 || pages >= 10000) throw new Error("incomplete");
    await wait();
  }
}

async function withVideo(item, api, queue, operation) {
  const path = videoPath(item.url);
  if (!path || !path.endsWith("/" + item.id)) throw new Error("invalidData");
  await queue.ready();
  await api.verifyAccount();
  await queue.ready();
  const tab = await webext.tabs.create({ url: origin + path, active: false });
  const target = { tabId: tab.id };
  try {
    for (let i = 0; i < 60; i++) {
      await delay(500, queue.signal);
      await queue.ready();
      const current = await webext.tabs.get(tab.id);
      if (current.status !== "complete" || current.url === "about:blank")
        continue;
      if (videoPath(current.url) !== path) throw new Error("sessionChanged");
      const account = await api.verifyAccount(target);
      return await operation({ current, target, path, account });
    }
    throw new Error("timeout");
  } finally {
    // No cerrar una pestaña que el usuario haya reutilizado.
    const current = await webext.tabs.get(tab.id).catch(() => null);
    if (videoPath(current?.url) === path)
      await webext.tabs.remove(tab.id).catch(() => {});
  }
}

function unlikeConfirmed(id, path) {
  if (
    location.origin !== "https://www.tiktok.com" ||
    location.pathname !== path
  )
    return false;
  const json = document.getElementById("__UNIVERSAL_DATA_FOR_REHYDRATION__");
  const data = json
    ? JSON.parse(json.textContent)
    : window.__$UNIVERSAL_DATA$__;
  const video =
    data?.__DEFAULT_SCOPE__?.["webapp.video-detail"]?.itemInfo?.itemStruct;
  return video?.id === id && video.digged === false;
}

export async function removeItem(api, kind, item, queue, reserve) {
  if (kind === "likes") {
    await reserve();
    const result = await api.remove(item.id, queue);
    if (!result.needsCheck) return;
    return withVideo(item, api, queue, async ({ target, path }) => {
      const { result } = await execute(
        target,
        unlikeConfirmed,
        [item.id, path],
        "MAIN",
      );
      if (result !== true) throw new Error("verifyResult");
    });
  }
  if (!["reposts", "bookmarks"].includes(kind)) throw new Error("invalidData");
  await withVideo(item, api, queue, async ({ current, account }) => {
    for (let i = 0; i < 12; i++) {
      await queue.ready();
      const record = await inspect(current, kind, account);
      if (record) {
        await queue.ready();
        await api.verifyAccount();
        await queue.ready();
        return record.apply(queue.signal, reserve);
      }
      await delay(500, queue.signal);
    }
    throw new Error("noControls");
  });
  // Un cambio visual optimista no acredita persistencia. Consultar otro documento.
  await withVideo(item, api, queue, async ({ target, path }) => {
    let stable = 0;
    for (let i = 0; i < 12; i++) {
      await queue.ready();
      const { result } = await execute(target, inspectControl, [
        path,
        actionPatterns(kind),
        null,
        kind,
        "verify",
      ]);
      stable = result === true ? stable + 1 : 0;
      if (stable >= 3) {
        await api.verifyAccount(target);
        return;
      }
      await delay(500, queue.signal);
    }
    throw new Error("verifyResult");
  });
}
