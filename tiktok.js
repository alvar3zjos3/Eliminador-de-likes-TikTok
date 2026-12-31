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
    csrf: typeof context.csrfToken === "string" ? context.csrfToken : "",
  };
}

// El navegador ejecuta esta función en el mundo aislado del documento elegido.
export async function request({ secUid, cursor, id, csrf, identity }) {
  if (identity && globalThis.__likesDocument !== identity)
    return { error: "sessionChanged" };
  if (location.origin !== "https://www.tiktok.com")
    return { error: "sessionChanged" };
  const write = id !== undefined;
  const url = new URL(
    write ? "/api/commit/item/digg/" : "/api/favorite/item_list/",
    location.origin,
  );
  const headers = { accept: "application/json" };
  let params;
  if (write) {
    if (!/^[1-9]\d{0,19}$/.test(id)) return { error: "invalidData" };
    const token =
      csrf ||
      document.cookie.match(/(?:^|;\s*)tt[_-]csrf[_-]token=([^;]+)/i)?.[1];
    if (!token || !/^[\x21-\x7e]{1,512}$/.test(token))
      return { error: "loginRequired" };
    headers["tt-csrf-token"] = token;
    headers["content-type"] = "application/x-www-form-urlencoded";
    params = {
      aid: "1988",
      app_name: "tiktok_web",
      device_platform: "web_pc",
      aweme_id: id,
      type: "0",
    };
  } else {
    params = {
      aid: "1988",
      count: "30",
      coverFormat: "2",
      needPinnedItemIds: "true",
      post_item_list_request_type: "0",
      secUid,
      cursor,
    };
  }
  url.search = new URLSearchParams(params);
  const signal = AbortSignal.timeout(15000);
  try {
    const response = await fetch(url, {
      method: write ? "POST" : "GET",
      mode: "same-origin",
      credentials: "same-origin",
      redirect: "error",
      cache: "no-store",
      headers,
      signal,
      body: write ? "" : undefined,
    });
    if (response.status === 429) return { error: "rateLimited" };
    if ([401, 403].includes(response.status)) return { error: "loginRequired" };
    if (!response.ok) return { error: "network" };
    const json = await response.json();
    if (json?.status_code !== 0 || json.verifyConfig || json.verify_config)
      return { error: "invalidData" };
    if (write) {
      if (json.is_digg == null) return { ok: true, needsCheck: true };
      if (![false, 0].includes(json.is_digg)) return { error: "invalidData" };
      return { ok: true };
    }
    const itemList = Array.isArray(json.itemList)
      ? json.itemList.map((item) => ({
          id: item?.id,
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
    throw new Error(target.documentIds ? "sessionChanged" : "network");
  }
}

export async function connect(signal) {
  const { id: tabId } = await webext.tabs.create({
    url: origin + "/profile",
    active: false,
  });
  const deadline = Date.now() + 30000;
  let frame;
  let firstLoad;
  while (Date.now() < deadline) {
    await delay(350, signal);
    const tab = await webext.tabs.get(tabId).catch(() => null);
    if (!tab) throw new Error("sessionChanged");
    if (tab.status !== "complete") continue;
    if (!tab.url?.startsWith(origin + "/")) throw new Error("loginRequired");
    firstLoad ??= Date.now();
    frame = await execute({ tabId }, readContext, [], "MAIN");
    if (frame.result) break;
    if (Date.now() - firstLoad > 4500) throw new Error("loginRequired");
  }
  if (!frame) throw new Error("timeout");
  const { secUid, uniqueId } = frame.result ?? {};
  if (
    !/^[a-z0-9._]{1,64}$/i.test(uniqueId ?? "") ||
    !secUid ||
    secUid.length > 512
  )
    throw new Error("loginRequired");
  const target = { tabId };
  let identity;
  if (frame.documentId) {
    target.documentIds = [frame.documentId];
  } else {
    // Firefox anterior a 153 y Safari anterior a 18.4 no devuelven documentId.
    // Una recarga destruye esta marca del contexto aislado de la extensión.
    const marker = await execute(target, () => {
      globalThis.__likesDocument = crypto.randomUUID();
      return globalThis.__likesDocument;
    });
    identity = marker.result;
    if (!identity) throw new Error("sessionChanged");
  }

  async function verifyAccount(destination = target) {
    signal.throwIfAborted();
    const { result } = await execute(destination, readContext, [], "MAIN");
    if (result?.secUid !== secUid || result.uniqueId !== uniqueId)
      throw new Error("sessionChanged");
    signal.throwIfAborted();
    return result;
  }

  async function send(operation, gate) {
    signal.throwIfAborted();
    if (gate?.paused) await gate.ready();
    const result = await verifyAccount();
    if (gate?.paused) return send(operation, gate);
    signal.throwIfAborted();
    const { result: response } = await execute(target, request, [
      {
        ...operation,
        secUid,
        csrf: result.csrf,
        identity: identity ?? null,
      },
    ]);
    if (response?.ok !== true)
      throw new Error(response?.error ?? "invalidData");
    return response;
  }

  return {
    fingerprint: async () =>
      Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(secUid),
          ),
        ),
        (n) => n.toString(16).padStart(2, "0"),
      ).join(""),
    handle: "@" + uniqueId,
    target,
    verifyAccount,
    identity,
    list: (cursor) => send({ cursor }),
    remove: (id, gate) => send({ id }, gate),
  };
}
