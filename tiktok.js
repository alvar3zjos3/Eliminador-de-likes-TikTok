import { webext } from "./platform.js";
import { delay } from "./core.js";

const origin = "https://www.tiktok.com";

// Esta función solo lee la sesión. No deja escuchas ni funciones instaladas en la página.
export function readContext() {
  if (
    location.origin !== "https://www.tiktok.com" ||
    /^\/login(\/|$)/.test(location.pathname)
  )
    return null;
  let data = window.__$UNIVERSAL_DATA$__;
  if (!data?.__DEFAULT_SCOPE__?.["webapp.app-context"]?.user) {
    const source = document.getElementById(
      "__UNIVERSAL_DATA_FOR_REHYDRATION__",
    );
    if (!source) return null;
    try {
      data = JSON.parse(source.textContent);
    } catch {
      return null;
    }
  }
  const context = data?.__DEFAULT_SCOPE__?.["webapp.app-context"];
  if (
    !context?.user ||
    context.isLogin === false ||
    context.isLoggedIn === false
  )
    return null;
  const { secUid, uniqueId } = context.user;
  if (typeof secUid !== "string" || typeof uniqueId !== "string") return null;
  return {
    secUid,
    uniqueId,
  };
}

// El navegador ejecuta esta función en el mundo aislado del documento elegido.
export async function request({ secUid, cursor, identity }) {
  if (identity && globalThis.__likesDocument !== identity)
    return { error: "sessionChanged" };
  if (location.origin !== "https://www.tiktok.com")
    return { error: "sessionChanged" };
  const url = new URL("/api/favorite/item_list/", location.origin);
  const headers = { accept: "application/json" };
  const params = {
    aid: "1988",
    count: "30",
    coverFormat: "2",
    needPinnedItemIds: "true",
    post_item_list_request_type: "0",
    secUid,
    cursor,
  };
  url.search = new URLSearchParams(params);
  const signal = AbortSignal.timeout(15000);
  try {
    const response = await fetch(url, {
      method: "GET",
      mode: "same-origin",
      credentials: "same-origin",
      redirect: "error",
      cache: "no-store",
      headers,
      signal,
    });
    if (response.status === 429) return { error: "rateLimited" };
    if ([401, 403].includes(response.status)) return { error: "loginRequired" };
    if (!response.ok) return { error: "network" };
    const json = await response.json();
    if (json?.status_code !== 0 || json.verifyConfig || json.verify_config)
      return { error: "invalidData" };
    const itemList = Array.isArray(json.itemList)
      ? json.itemList.map((item) => ({
          id: item?.id,
          isPhoto: Boolean(
            item?.imagePost?.images?.length ||
            item?.imagePostInfo?.images?.length,
          ),
          desc: item?.desc,
          createTime: item?.createTime,
          author: { uniqueId: item?.author?.uniqueId },
        }))
      : null;
    return { ok: true, itemList, hasMore: json.hasMore, cursor: json.cursor };
  } catch (error) {
    if (signal.aborted) return { error: "timeout" };
    return { error: error instanceof SyntaxError ? "invalidData" : "network" };
  }
}

export async function execute(target, func, args = [], world = "ISOLATED") {
  try {
    const [frame] = await webext.scripting.executeScript({
      target,
      world,
      func,
      args,
    });
    if (frame?.frameId !== 0 || frame.error) throw new Error();
    return frame;
  } catch {
    throw new Error("tabUnavailable");
  }
}

// La pestaña elegida en la ventana emergente queda vinculada a esta tarea.
export async function sourceTab() {
  const tabs = (
    await webext.tabs.query({ currentWindow: true, url: origin + "/*" })
  ).filter((tab) => tab.url?.startsWith(origin + "/") && !tab.discarded);
  return (
    tabs.find((tab) => tab.active)?.id ??
    (tabs.length === 1 ? tabs[0].id : null)
  );
}
function route(url) {
  if (!url?.startsWith(origin + "/")) return "";
  return (
    new URL(url).pathname
      .replace(/^\/[a-z]{2}(?:-[a-z]{2})?\//i, "/")
      .replace(/\/$/, "") || "/"
  );
}
export async function connect(signal, sourceId) {
  const tabId = sourceId === undefined ? await sourceTab() : sourceId;
  if (!Number.isInteger(tabId)) throw new Error("openTab");
  const target = { tabId };
  async function current() {
    signal.throwIfAborted();
    const tab = await webext.tabs.get(tabId).catch(() => null);
    if (!tab || !route(tab.url)) throw new Error("tabUnavailable");
    return tab;
  }
  const initial = await current();
  let path = route(initial.url);
  if (
    !/^\/(?:foryou|following|explore|profile|friends|search|@[a-z\d._]{1,64}(?:\/(?:video|photo)\/[1-9]\d{0,19})?)?$/i.test(
      path,
    )
  )
    throw new Error("openTab");
  let account;
  async function verifyAccount(destination = target) {
    signal.throwIfAborted();
    const { result } = await execute(destination, readContext, [], "MAIN");
    if (
      !result?.secUid ||
      result.secUid.length > 512 ||
      !/^[a-z0-9._]{1,64}$/i.test(result.uniqueId ?? "")
    )
      throw new Error("loginRequired");
    if (
      account &&
      (result.secUid !== account.secUid || result.uniqueId !== account.uniqueId)
    )
      throw new Error("sessionChanged");
    signal.throwIfAborted();
    return result;
  }
  account = await verifyAccount();
  let identity;
  async function bind() {
    // Marcador independiente de documentIds, también en Firefox para Android.
    identity = crypto.randomUUID();
    await execute(
      target,
      (value) => {
        globalThis.__likesDocument = value;
        delete globalThis.__likesSubview;
        delete globalThis.__previousGrid;
      },
      [identity],
    );
  }
  await bind();
  async function ensure() {
    const tab = await current();
    if (
      route(tab.url) !== path ||
      (tab.pendingUrl && route(tab.pendingUrl) !== path)
    )
      throw new Error("tabUnavailable");
    await verifyAccount();
    return tab;
  }
  async function navigate(next, gate, refresh = false) {
    await gate.ready();
    const before = await ensure();
    if (!refresh && path === next) return before;
    await gate.ready();
    if (refresh) await webext.tabs.reload(tabId, { bypassCache: true });
    else await webext.tabs.update(tabId, { url: origin + next });
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      await delay(250, gate.signal);
      const tab = await current();
      const actual = route(tab.url);
      if (actual.startsWith("/login")) throw new Error("loginRequired");
      if (tab.status !== "complete") continue;
      if (actual !== next) {
        if (actual === path) continue;
        throw new Error("tabUnavailable");
      }
      // El navegador puede devolver la página anterior justo después de reload.
      const { result: old } = await execute(
        target,
        (value) => globalThis.__likesDocument === value,
        [identity],
      );
      if (old) continue;
      await verifyAccount();
      path = actual;
      await bind();
      return tab;
    }
    throw new Error("timeout");
  }
  return {
    fingerprint: async () =>
      Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(account.secUid),
          ),
        ),
        (n) => n.toString(16).padStart(2, "0"),
      ).join(""),
    handle: "@" + account.uniqueId,
    target,
    verifyAccount,
    ensure,
    navigate,
    get identity() {
      return identity;
    },
    async profile(gate) {
      const own = "/@" + account.uniqueId;
      if (path.toLowerCase() === own.toLowerCase()) return ensure();
      return navigate(own, gate);
    },
    async list(cursor) {
      await ensure();
      const { result } = await execute(target, request, [
        { secUid: account.secUid, cursor, identity },
      ]);
      if (result?.ok !== true) throw new Error(result?.error ?? "invalidData");
      return result;
    },
  };
}
