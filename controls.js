import { execute, readContext } from "./tiktok.js";
const pairs = {
  bookmarks: [
    ["remove from favorites", "add to favorites"],
    ["remove from favourites", "add to favourites"],
    ["quitar de favoritos", "añadir a favoritos"],
    ["eliminar de favoritos", "agregar a favoritos"],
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
    ["deshacer republicación", "republicar"],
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
    ["eliminar de la colección", "agregar a la colección"],
    ["retirer de la collection", "ajouter à la collection"],
    ["aus sammlung entfernen", "zur sammlung hinzufügen"],
    ["remover da coleção", "adicionar à coleção"],
    ["koleksiyondan kaldır", "koleksiyona ekle"],
    ["hapus dari koleksi", "tambahkan ke koleksi"],
    ["alih keluar daripada koleksi", "tambah pada koleksi"],
  ],
};
export function videoPath(url) {
  if (typeof url !== "string") return null;
  return (
    /^https:\/\/www\.tiktok\.com(\/@[a-zA-Z0-9._]{1,64}\/video\/[1-9]\d{0,19})(?:[?#].*)?$/.exec(
      url,
    )?.[1] ?? null
  );
}
// Se ejecuta en el mundo aislado. Nunca usa color, posición ni botones genéricos de compartir o borrar.
async function inspectControl(path, labels, nonce, apply) {
  const valid = () =>
    location.origin === "https://www.tiktok.com" && location.pathname === path;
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
      return labels.some((pair) => pair[index] === label);
    });
  const buttons = matches(0);
  if (buttons.length !== 1 || matches(1).length) return null;
  const button = buttons[0];
  if (!apply) {
    button.__activityNonce = nonce;
    return true;
  }
  if (button.__activityNonce !== nonce || !valid()) return null;
  delete button.__activityNonce;
  button.click();
  for (let i = 0; i < 16; i++) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (!valid()) return false;
    if (!matches(0).length && matches(1).length === 1) return true;
  }
  return false;
}
export async function inspect(tab, kind) {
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
  if (frame.documentId) target.documentIds = [frame.documentId];
  const expires = Date.now() + 5 * 60_000;
  const args = [path, pairs[kind], crypto.randomUUID()];
  if ((await execute(target, inspectControl, [...args, false])).result !== true)
    return null;
  return {
    path,
    handle: "@" + account.uniqueId,
    async apply(signal) {
      if (Date.now() > expires) throw new Error("sessionChanged");
      const { result } = await execute(target, readContext, [], "MAIN");
      if (
        result?.secUid !== account.secUid ||
        result.uniqueId !== account.uniqueId
      )
        throw new Error("sessionChanged");
      signal.throwIfAborted();
      const outcome = await execute(target, inspectControl, [...args, true]);
      if (outcome.result !== true) throw new Error("verifyResult");
    },
  };
}
