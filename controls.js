import { execute, readContext } from "./tiktok.js";
const pairs = {
  bookmarks: [
    ["remove from favorites", "add to favorites"],
    ["remove from favourites", "add to favourites"],
    ["quitar de favoritos", "añadir a favoritos"],
    ["eliminar de favoritos", "agregar a favoritos"],
    ["quitar de favoritos", "guardar en favoritos"],
    ["retirar de favoritos", "añadir a favoritos"],
    ["remove from favorites", "save to favorites"],
    ["retirer des favoris", "ajouter aux favoris"],
    ["aus favoriten entfernen", "zu favoriten hinzufügen"],
    ["remover dos favoritos", "adicionar aos favoritos"],
    ["favorilerden kaldır", "favorilere ekle"],
    ["hapus dari favorit", "tambahkan ke favorit"],
    ["alih keluar daripada kegemaran", "tambah pada kegemaran"],
  ],
  reposts: [
    ["remove repost", "repost"],
    ["undo repost", "repost"],
    ["eliminar republicación", "republicar"],
    ["eliminar la republicación", "republicar"],
    ["quitar republicación", "republicar"],
    ["quitar la republicación", "republicar"],
    ["deshacer la republicación", "republicar"],
    ["eliminar repost", "repostear"],
    ["quitar repost", "repostear"],
    ["deshacer repost", "repostear"],
    ["remove repost", "repost video"],
    ["deshacer republicación", "republicar"],
    ["eliminar publicación compartida", "compartir de nuevo"],
    ["quitar de compartidos", "volver a publicar"],
    ["eliminar de compartidos", "volver a publicar"],
    ["quitar publicación compartida", "republicar"],
    ["quitar compartido", "volver a publicar"],
    ["eliminar repost", "volver a publicar"],
    ["deshacer repost", "republicar"],
    ["deshacer republicación", "volver a publicar"],
    ["annuler la republication", "republier"],
    ["remover republicação", "republicar"],
    ["erneute veröffentlichung entfernen", "erneut veröffentlichen"],
    ["yeniden paylaşımı kaldır", "yeniden paylaş"],
    ["batalkan posting ulang", "posting ulang"],
    ["buang siaran semula", "siar semula"],
  ],
  collections: [
    ["remove from collection", "add to collection"],
    ["quitar de la colección", "añadir a la colección"],
    ["quitar de colección", "añadir a colección"],
    ["eliminar de colección", "agregar a colección"],
    ["eliminar de la colección", "agregar a la colección"],
    ["retirer de la collection", "ajouter à la collection"],
    ["aus sammlung entfernen", "zur sammlung hinzufügen"],
    ["remover da coleção", "adicionar à coleção"],
    ["koleksiyondan kaldır", "koleksiyona ekle"],
    ["hapus dari koleksi", "tambahkan ke koleksi"],
    ["alih keluar daripada koleksi", "tambah pada koleksi"],
  ],
};
// El contador de TikTok forma parte del nombre accesible. Los patrones
// proceden exclusivamente del catálogo local y se envían como texto al navegador.
export function actionPatterns(kind) {
  const count = String.raw`(?:\.\s+\d+(?:[.,]\d+)?[kmb]?\s+added to favou?rites)?`;
  const spanish = String.raw`(?:\.\s+\d+(?:[.,]\d+)?(?:\s?(?:k|m|mil|millones))?\s+(?:veces en favoritos|(?:añadidos|agregados|guardados) (?:a|en) favoritos))?`;
  return pairs[kind].map((pair) =>
    pair.map((text) => {
      const counted =
        kind === "bookmarks" &&
        /^(?:remove from|add to) favou?rites$/.test(text);
      return (
        "^" +
        text.replace(/[.*+?^\$\{\}()|[\]\\]/g, "\\$&") +
        (counted
          ? count
          : kind === "bookmarks" && text.endsWith("favoritos")
            ? spanish
            : "") +
        "$"
      );
    }),
  );
}
export function videoPath(url) {
  if (typeof url !== "string") return null;
  return (
    /^https:\/\/www\.tiktok\.com(\/@[a-zA-Z0-9._]{1,64}\/video\/[1-9]\d{0,19})(?:[?#].*)?$/.exec(
      url,
    )?.[1] ?? null
  );
}
// Se ejecuta en el mundo aislado. Nunca usa color, posición ni botones genéricos de compartir o borrar.
export async function inspectControl(path, patterns, nonce, kind, apply) {
  const labels = patterns.map((pair) =>
    pair.map((pattern) => new RegExp(pattern, "u")),
  );
  const valid = () =>
    location.origin === "https://www.tiktok.com" &&
    location.pathname === path &&
    !document.querySelector(
      '[id^="captcha-"],[data-e2e="captcha"],iframe[src*="captcha"]',
    );
  if (
    valid() &&
    kind === "reposts" &&
    (apply === false || apply === "verify")
  ) {
    const share = document.querySelectorAll(
      '[data-e2e="share-icon"],[data-e2e="share-button"]',
    );
    if (share.length === 1) {
      // Algunos menús se muestran al pasar el puntero. No pulsar Compartir.
      share[0].dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    }
  }
  if (!valid()) return null;
  const matches = (index) =>
    Array.from(
      document.querySelectorAll('button,[role="button"],[role="menuitem"]'),
    ).filter((node) => {
      if (
        node.matches(":disabled") ||
        node.closest(
          '[aria-disabled="true"],[inert],[hidden],[aria-hidden=true]',
        )
      )
        return false;
      const rect = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      if (
        !rect.width ||
        !rect.height ||
        style.visibility !== "visible" ||
        style.opacity === "0" ||
        style.pointerEvents === "none"
      )
        return false;
      const center = document.elementFromPoint(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
      );
      if (!center || !node.contains(center)) return false;
      const owner = node.closest("a[href],article");
      if (owner) {
        const ids = new Set(
          Array.from(
            owner.querySelectorAll("a[href*='/video/']"),
            (a) => a.pathname,
          ),
        );
        if (owner.matches("a")) ids.add(owner.pathname);
        if (ids.size && (!ids.has(path) || ids.size !== 1)) return false;
      }
      const label = (
        node.getAttribute("aria-label") ||
        node.title ||
        node.innerText ||
        ""
      )
        .trim()
        .toLowerCase();
      if (
        kind === "bookmarks" &&
        /^(favoritos|favorites|favourites|favoris|favoriten|favoriler|favorit|kegemaran)$/.test(
          label,
        ) &&
        node.matches(
          '[data-e2e="favorite-button"],[data-e2e="favorite-icon"],[data-e2e="browse-favorite"]',
        )
      )
        return (
          node.getAttribute("aria-pressed") === (index === 0 ? "true" : "false")
        );
      return labels.some((pair) => pair[index].test(label));
    });
  if (apply === "verify") return matches(1).length === 1 && !matches(0).length;
  const buttons = matches(0);
  if (buttons.length !== 1 || matches(1).length) return null;
  const button = buttons[0];
  if (!apply) {
    button.__activityNonce = nonce;
    return true;
  }
  if (button.__activityNonce !== nonce || !valid()) return null;
  delete button.__activityNonce;
  const article = button.closest("article");
  button.click();
  // El cambio inicial puede ser optimista. Un retroceso interrumpe la cola.
  let since = null;
  for (let i = 0; i < 24; i++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (!valid()) return false;
    const original = matches(0),
      inverse = matches(1);
    if (original.length > 1 || inverse.length > 1) return false;
    if (
      apply === "automatic" &&
      kind === "reposts" &&
      !original.length &&
      !inverse.length &&
      i >= 4 &&
      !button.isConnected
    )
      return "refresh";
    if (original.length || !inverse.length) {
      if (since !== null) return false;
      continue;
    }
    if (article && inverse[0].closest("article") !== article) return false;
    since ??= performance.now();
    if (performance.now() - since >= 6000) return true;
  }
  return false;
}
export async function inspect(tab, kind, expected) {
  const path = videoPath(tab.url);
  if (!path || !Object.hasOwn(pairs, kind)) return null;
  const target = { tabId: tab.id };
  const frame = await execute(target, readContext, [], "MAIN");
  const account = frame.result;
  if (
    typeof account?.uniqueId !== "string" ||
    !/^[a-z0-9._]{1,64}$/i.test(account.uniqueId) ||
    !account.secUid
  )
    return null;
  if (
    expected &&
    (expected.secUid !== account.secUid ||
      expected.uniqueId !== account.uniqueId)
  )
    throw new Error("sessionChanged");
  if (frame.documentId) target.documentIds = [frame.documentId];
  const expires = Date.now() + 5 * 60_000;
  const args = [path, actionPatterns(kind), crypto.randomUUID(), kind];
  if ((await execute(target, inspectControl, [...args, false])).result !== true)
    return null;
  return {
    path,
    handle: "@" + account.uniqueId,
    async apply(signal, beforeClick) {
      if (Date.now() > expires) throw new Error("sessionChanged");
      const { result } = await execute(target, readContext, [], "MAIN");
      if (
        result?.secUid !== account.secUid ||
        result.uniqueId !== account.uniqueId
      )
        throw new Error("sessionChanged");
      await beforeClick?.();
      signal.throwIfAborted();
      const outcome = await execute(target, inspectControl, [
        ...args,
        expected ? "automatic" : true,
      ]);
      if (expected && outcome.result === "refresh") return;
      if (outcome.result !== true) throw new Error("verifyResult");
    },
  };
}

// Se inyecta solo al pulsar Revisar. Lee enlaces, nunca pulsa la cuadrícula.
export function gridLinks(kind, handle) {
  if (location.origin !== "https://www.tiktok.com") return [];
  const path = location.pathname.replace(/\/$/, "");
  const profile = "/@" + handle;
  const collection =
    kind === "collections" &&
    (path.startsWith(profile + "/collection/") ||
      path.startsWith("/collection/"));
  if (!collection && path !== profile && path !== "/profile") return [];
  const labels = {
    reposts:
      /^(?:compartidos|republicaciones|reposteos|reposts?|republicados|republications|republicações|erneut veröffentlicht|yeniden paylaşımlar|posting ulang|siaran semula)$/i,
    bookmarks:
      /^(?:guardados|favoritos|favou?rites|favoris|favoriten|favoriler|favorit|kegemaran)$/i,
    collections:
      /^(?:colecciones|collections|coleções|sammlungen|koleksiyonlar|koleksi)$/i,
  };
  const visible = (node) =>
    !!node.getClientRects().length &&
    !node.closest('[hidden],[aria-hidden="true"],[inert]') &&
    getComputedStyle(node).visibility === "visible";
  const active = Array.from(
    document.querySelectorAll(
      '[role="tab"][aria-selected="true"],[data-e2e^="user-tab"][aria-selected="true"],[data-e2e^="user-tab"][data-state="active"]',
    ),
  ).find(visible);
  const marker = active?.getAttribute("data-e2e") || "";
  const matches =
    active &&
    (labels[kind].test(
      (active.getAttribute("aria-label") || active.innerText).trim(),
    ) ||
      {
        reposts: /^user-tab-reposts?$/,
        bookmarks: /^user-tab-(?:favorites?|saved)$/,
        collections: /^user-tab-collections?$/,
      }[kind].test(marker));
  if (!collection && active && !matches) return [];
  const specific = {
    reposts: "repost",
    bookmarks: "favorite",
    collections: "collection",
  }[kind];
  const panel = Array.from(
    document.querySelectorAll(
      '[data-e2e="user-' +
        specific +
        '-item-list"],[data-e2e="' +
        specific +
        '-list"]',
    ),
  ).find(visible);
  const scope =
    panel ||
    (active && document.getElementById(active.getAttribute("aria-controls"))) ||
    document.querySelector("main") ||
    document.querySelector('[data-e2e="user-post-item-list"]') ||
    document.body;
  const links = [];
  for (const link of scope.querySelectorAll('a[href*="/video/"]')) {
    if (
      !visible(link) ||
      link.closest('aside,nav,header,footer,[role="dialog"]')
    )
      continue;
    if (
      !collection &&
      !panel &&
      !active &&
      !link.closest(
        '[data-e2e="user-post-item"],[data-e2e="user-post-item-list"],[role="tabpanel"],[class*="DivItemContainer"]',
      )
    )
      continue;
    links.push({
      url: link.href,
      verified: !!(collection || panel || matches),
    });
  }
  return links;
}

export async function discover(tab, kind) {
  if (
    !/^https:\/\/www\.tiktok\.com\/(?:profile\/?(?:[?#]|$)|@[a-zA-Z0-9._]{1,64}(?:\/?(?:[?#]|$)|\/collection\/)|collection\/)/.test(
      tab.url,
    )
  )
    return [];
  const target = { tabId: tab.id };
  const frame = await execute(target, readContext, [], "MAIN");
  const user = frame.result;
  if (!user?.secUid || !/^[a-zA-Z0-9._]{1,64}$/.test(user.uniqueId || ""))
    return [];
  if (frame.documentId) target.documentIds = [frame.documentId];
  const { result } = await execute(target, gridLinks, [kind, user.uniqueId]);
  return result
    .map(({ url, verified }) => ({ path: videoPath(url), verified }))
    .filter((item) => item.path);
}
