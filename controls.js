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
    ["eliminar compartido", "compartir de nuevo"],
    ["quitar publicación compartida", "compartir de nuevo"],
    ["eliminar republicación", "volver a compartir"],
    ["eliminar la publicación compartida", "volver a publicar"],
    ["dejar de compartir", "volver a publicar"],
    ["remove repost", "repost this video"],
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
  likes: [
    ["unlike", "like"],
    ["unlike video", "like video"],
    ["remove like", "like"],
    ["quitar me gusta", "me gusta"],
    ["quitar me gusta del vídeo", "dar me gusta al vídeo"],
    ["quitar me gusta del video", "dar me gusta al video"],
    ["ya no me gusta", "me gusta"],
    ["quitar el me gusta", "dar me gusta"],
    ["dejar de indicar que me gusta", "me gusta"],
    ["retirer la mention j’aime", "j’aime"],
    ["gefällt mir nicht mehr", "gefällt mir"],
    ["descurtir", "curtir"],
    ["beğenmekten vazgeç", "beğen"],
    ["batal suka", "suka"],
    ["batalkan suka", "suka"],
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
// En el mundo aislado se verifica el documento, la acción y el elemento antes del clic.
export async function inspectControl(path, patterns, nonce, kind, apply) {
  const labels = patterns.map((pair) =>
    pair.map((pattern) => new RegExp(pattern, "u")),
  );
  let initial = null;
  try {
    const source = document.getElementById(
      "__UNIVERSAL_DATA_FOR_REHYDRATION__",
    );
    const video = JSON.parse(source?.textContent ?? "null")
      ?.__DEFAULT_SCOPE__?.["webapp.video-detail"]?.itemInfo?.itemStruct;
    if (video?.id === path.split("/").pop()) {
      const value =
        kind === "likes"
          ? video.digged
          : kind === "bookmarks"
            ? video.collected
            : null;
      if (typeof value === "boolean") initial = value;
    }
  } catch {
    /* La interfaz puede proporcionar el estado accesible. */
  }
  const valid = () =>
    location.origin === "https://www.tiktok.com" &&
    location.pathname
      .replace(/^\/[a-z]{2}(?:-[a-z]{2})?\//i, "/")
      .replace(/\/$/, "") === path &&
    !document.querySelector(
      '[id^="captcha-"],[role="dialog"] img[alt="Captcha" i],[data-e2e="captcha"],iframe[src*="captcha"]',
    );
  const available = (node) => {
    if (
      node.matches(":disabled") ||
      node.closest('[aria-disabled="true"],[inert],[hidden],[aria-hidden=true]')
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

    return true;
  };
  if (
    valid() &&
    kind === "reposts" &&
    (apply === false || apply === "verify") &&
    ![...document.querySelectorAll("[role=dialog]")].some(
      (dialog) => dialog.getClientRects().length,
    )
  ) {
    // Solo desplegar el menú del artículo visible. El siguiente vídeo ya puede estar en el DOM.
    const share = [
      ...document.querySelectorAll(
        'article [role=button][data-e2e="share-icon"][data-key-interaction="action_share"][aria-expanded=false]',
      ),
    ].filter(available);
    if (
      share.length === 1 &&
      share[0].__menuFor !== path &&
      !share[0].closest("a[href],aside,nav,[data-e2e*=comment]")
    ) {
      share[0].__menuFor = path;
      share[0].click();
      return null;
    }
  }
  if (!valid()) return null;
  const selector =
    kind === "likes"
      ? '[data-e2e="browse-like-icon"],[data-e2e="like-icon"],[data-e2e="like-button"],[data-e2e="browse-like"]'
      : '[data-e2e="favorite-button"],[data-e2e="favorite-icon"],[data-e2e="browse-favorite"],[data-e2e="browse-favorite-icon"]';
  const actionable = 'button,[role="button"],[role="menuitem"]';
  const matches = (index, afterClick = false) => {
    const candidates = new Set(document.querySelectorAll(actionable));
    if (kind === "reposts") {
      for (const entry of document.querySelectorAll(
        '[role=dialog] [data-e2e="share-repost"]',
      )) {
        if (!entry.closest(actionable) && !entry.querySelector(actionable))
          candidates.add(entry);
      }
    }
    if (kind !== "reposts") {
      for (const icon of document.querySelectorAll(selector)) {
        if (
          icon instanceof HTMLElement &&
          !icon.closest(actionable) &&
          !icon.querySelector(actionable) &&
          (initial !== null || icon.hasAttribute("aria-pressed"))
        )
          candidates.add(icon);
      }
    }
    return [...candidates].filter((node) => {
      if (!available(node)) return false;
      const label = (
        node.getAttribute("aria-label") ||
        node.title ||
        node.innerText ||
        ""
      )
        .trim()
        .toLowerCase();
      if (kind === "likes" || kind === "bookmarks") {
        if (
          node.closest(
            '[data-e2e*="comment" i],[data-e2e*="recommend" i],aside,nav,footer',
          )
        )
          return false;
        const marker = node.matches(selector)
          ? node
          : node.querySelector(selector);
        const explicit = labels.some((pair) => pair[0].test(label));
        const pressed =
          node.getAttribute("aria-pressed") ??
          marker?.getAttribute("aria-pressed");
        const identity =
          kind === "likes"
            ? /^(?:like video|unlike video|like|unlike|me gusta|quitar me gusta|dar me gusta)(?:[.\s]+[\d.,]+[kmb]? (?:likes?|me gusta))?$/.test(
                label,
              )
            : /^(?:favoritos|favorites|favourites|favoris|favoriten|favoriler|favorit|kegemaran)$/.test(
                label,
              );
        if (pressed === "true" || pressed === "false") {
          if (
            !marker &&
            !identity &&
            !explicit &&
            !labels.some((pair) => pair[1].test(label))
          )
            return false;
          if (explicit && pressed === "false") return false;
          if (
            !(
              kind === "likes" &&
              marker?.matches(
                '[data-e2e="like-icon"][data-key-interaction="action_like"]',
              )
            ) &&
            !afterClick &&
            initial !== null &&
            initial !== (pressed === "true")
          )
            return false;
          return (pressed === "true") === (index === 0);
        }
        // El reproductor puede anunciar «Add to Favorites» incluso para un vídeo
        // guardado. Exigir el control propio del artículo y el estado del marcador.
        if (
          kind === "bookmarks" &&
          node.matches(
            'article [role=button][data-e2e="favorite-icon"][data-key-interaction="action_favorite"]',
          ) &&
          !explicit
        ) {
          const icon = node.querySelector("svg");
          const counter = node.querySelector('[data-e2e="favorite-count"]');
          if (!icon || !counter || !/\d/.test(counter.textContent))
            return false;
          const color = getComputedStyle(icon).color;
          const saved = color === "rgb(250, 206, 21)";
          const inactive = [
            "rgba(255, 255, 255, 0.9)",
            "rgb(255, 255, 255)",
            "rgb(22, 24, 35)",
            "rgba(22, 24, 35, 0.9)",
          ].includes(color);
          if (!saved && !inactive) return false;
          if (!afterClick && initial === true && !saved) return false;
          return saved === (index === 0);
        }
        if (!afterClick && initial !== null) {
          if (explicit && !initial) return false;
          if (
            marker ||
            (kind === "likes" && identity && label.includes("video"))
          )
            return initial === (index === 0);
          if (initial !== (index === 0)) return false;
        }
      }
      if (
        kind === "reposts" &&
        node.closest("[role=dialog]") &&
        !node.closest('[data-e2e="share-repost"]')
      )
        return false;
      const clean =
        kind === "likes"
          ? label.replace(/[.\s]+[\d.,]+[kmb]? (?:likes?|me gusta)$/, "")
          : label;
      return labels.some((pair) => pair[index].test(clean));
    });
  };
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
    const original = matches(0, true),
      inverse = matches(1, true);
    if (original.length > 1 || inverse.length > 1) return false;
    // Los menús y algunos iconos se cierran o no cambian de texto.
    // Verificar siempre en un documento recién cargado, sin repetir la acción.
    if (i >= 4 && since === null) return "refresh";
    if (original.length || !inverse.length) {
      if (since !== null) return false;
      continue;
    }
    if (article && inverse[0].closest("article") !== article) return false;
    since ??= performance.now();
    if (performance.now() - since >= 1500) return true;
  }
  return false;
}
export async function inspect(tab, kind, expected) {
  const path = videoPath(tab.url);
  if (!path || !Object.hasOwn(pairs, kind) || !expected) return null;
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
