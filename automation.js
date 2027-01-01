import { execute } from "./tiktok.js";
import {
  videoPath,
  inspect,
  inspectControl,
  actionPatterns,
} from "./controls.js";
import { delay } from "./core.js";

const origin = "https://www.tiktok.com";

// Se inyecta en la pestaña del perfil elegida para esta tarea. Nunca pulsa una tarjeta.
export function readGrid(kind, handle, identity, activate) {
  if (
    location.origin !== "https://www.tiktok.com" ||
    !["/profile", "/@" + handle.toLowerCase()].includes(
      location.pathname
        .replace(/^\/[a-z]{2}(?:-[a-z]{2})?\//i, "/")
        .replace(/\/$/, "")
        .toLowerCase(),
    ) ||
    (identity && identity !== globalThis.__likesDocument)
  )
    return { error: "sessionChanged" };
  if (
    document.querySelector(
      '[id^="captcha-"],[role="dialog"] img[alt="Captcha" i],[data-e2e="captcha"],iframe[src*="captcha"]',
    )
  )
    return { error: "challenge" };
  const visible = (el) =>
    el.getClientRects().length &&
    !el.closest(
      "[hidden],[aria-hidden=true],[inert],aside,footer,[role=dialog]",
    ) &&
    getComputedStyle(el).visibility === "visible";
  const repost = kind === "reposts";
  const liked = kind === "likes";
  const names = liked
    ? /^(me gusta|liked|likes|curtidos|gefällt mir|j’aime|beğenilenler|disukai)$/i
    : repost
      ? /^(compartidos|republicaciones|reposteos|reposts?|republicados|republications|republicações|erneut veröffentlicht|yeniden paylaşımlar|posting ulang|siaran semula)$/i
      : /^(guardados|favoritos|favou?rites|favoris|favoriten|favoriler|favorit|kegemaran)$/i;
  const marker = liked
    ? /^(?:user-tab-liked|liked-tab)$/
    : repost
      ? /^(?:user-tab-reposts?|repost-tab)$/
      : /^(?:user-tab-(?:favorites?|saved)|favorites-tab)$/;
  // TikTok a veces coloca el identificador dentro del elemento con rol de pestaña.
  const tabs = [
    ...new Set(
      [
        ...document.querySelectorAll(
          '[role=tab],[data-e2e^="user-tab-"],[data-e2e="repost-tab"],[data-e2e="favorites-tab"],[data-e2e="liked-tab"]',
        ),
      ]
        .filter(visible)
        .map((el) => el.closest("[role=tab]") ?? el),
    ),
  ];
  const identified = (el) =>
    marker.test(el.dataset.e2e) ||
    [...el.querySelectorAll('[data-e2e^="user-tab-"]')].some((child) =>
      marker.test(child.dataset.e2e),
    );
  const candidates = tabs.filter(
    (el) =>
      identified(el) ||
      names.test((el.getAttribute("aria-label") || el.innerText || "").trim()),
  );
  if (candidates.length !== 1) return { waiting: true };
  const tab = candidates[0];
  const strip = tab.closest("[role=tablist]") ?? tab.parentElement;
  const siblings = tabs.filter(
    (el) => strip?.contains(el) && !el.closest("[role=tabpanel]"),
  );
  const folders = kind === "collections";
  const specific = liked ? "liked" : repost ? "repost" : "favorite";
  const currentList = liked
    ? "user-liked-item-list"
    : repost
      ? "user-repost-item-list"
      : folders
        ? "collection-item-list"
        : "favorites-item-list";
  const activeList = [
    ...document.querySelectorAll('[data-e2e="' + currentList + '"]'),
  ].find(visible);
  const aliases = repost
    ? ["repost-item-list", "user-reposted-item-list", "reposts-item-list"]
    : folders
      ? ["user-collection-item-list"]
      : liked
        ? ["liked-item-list"]
        : [
            "user-favorites-item-list",
            "favorite-item-list",
            "user-collect-item-list",
          ];
  const alternative = [
    ...document.querySelectorAll(
      aliases.map((name) => '[data-e2e="' + name + '"]').join(","),
    ),
  ].filter(visible);
  const panel =
    activeList ||
    (alternative.length === 1 && alternative[0]) ||
    [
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
      siblings.some((other) => other.matches('[role=tab][tabindex="-1"]')));
  const generic = [
    ...document.querySelectorAll('[data-e2e="user-post-item-list"]'),
  ].filter(visible);
  // Dentro de Favoritos se distinguen Publicaciones y Colecciones con sus contadores.
  // Solo se acciona el par de selectores exactos, nunca «Crear una nueva colección».
  const sub =
    liked || repost
      ? []
      : [
          ...document.querySelectorAll(
            'button,[role=tab],[role=button],[data-e2e^="user-tab-"],p,span,div',
          ),
        ].filter(
          (node) =>
            !node.closest("article,a[href],[data-e2e=user-post-item]") &&
            node.childElementCount <= 3 &&
            node.textContent.length < 65 &&
            /^(?:publicaciones|posts|publications|beiträge|publicações|gönderiler|postingan|siaran|colecciones|collections|sammlungen|coleções|koleksiyonlar|koleksi)(?:\s*\(?[\d.,]+\)?)?$/i.test(
              node.textContent.trim(),
            ) &&
            visible(node),
        );
  const controls = [
    ...new Set(
      sub.map(
        (node) => node.closest("button,[role=tab],[role=button]") ?? node,
      ),
    ),
  ];
  const unique = (re) => {
    const group = controls.filter((node) => re.test(node.textContent.trim()));
    const outer = group.filter(
      (node) => !group.some((other) => other !== node && other.contains(node)),
    );
    return outer.length === 1 ? outer[0] : null;
  };
  const exactSub = (name) =>
    [
      ...document.querySelectorAll('button[data-e2e="sub-tab-' + name + '"]'),
    ].filter(visible);
  const foldersTab = exactSub("collections"),
    postsTab = exactSub("posts");
  const collections =
    foldersTab.length === 1
      ? foldersTab[0]
      : unique(
          /^(?:colecciones|collections|sammlungen|coleções|koleksiyonlar|koleksi)/i,
        );
  const posts =
    postsTab.length === 1
      ? postsTab[0]
      : unique(
          /^(?:publicaciones|posts|publications|beiträge|publicações|gönderiler|postingan|siaran)/i,
        );
  const submenu =
    !liked &&
    !repost &&
    collections &&
    posts &&
    !collections.contains(posts) &&
    !posts.contains(collections);
  const main = tab.closest("main") || document.querySelector("main");
  const groups = new Set(
    [
      ...(main?.querySelectorAll(
        '[data-e2e="user-post-item"],[data-e2e="user-repost-item"],[data-e2e="user-favorite-item"]',
      ) ?? []),
    ]
      .filter(visible)
      .map((card) => card.parentElement),
  );
  const cardGrid = groups.size === 1 && !liked ? [...groups][0] : null;
  if (activate && !selected(tab) && !panel && !submenu) {
    if (tab.matches("[disabled],[aria-disabled=true]"))
      return { error: "noControls" };
    // No mezclar los vídeos de la sección anterior con la primera página nueva.
    globalThis.__previousGrid = {
      kind,
      grid: generic[0] ?? cardGrid,
      links: [
        ...((generic[0] ?? cardGrid)?.querySelectorAll('a[href*="/video/"]') ??
          []),
      ],
    };
    tab.click();
    return { activated: true };
  }
  const previous = globalThis.__previousGrid;
  const changed =
    previous?.kind === kind &&
    generic.length === 1 &&
    (previous.grid !== generic[0] ||
      previous.links.length ||
      generic[0].querySelector('a[href*="/video/"]')) &&
    previous.links.every((a) => !a.isConnected || !generic[0].contains(a));
  const switched =
    changed &&
    identified(tab) &&
    !tab.hasAttribute("aria-selected") &&
    !tab.hasAttribute("data-state") &&
    !tab.hasAttribute("data-active");
  if (
    (!selected(tab) && !panel && !switched && !submenu) ||
    siblings.some(
      (el) =>
        el !== tab &&
        !sub.includes(el) &&
        el !== posts &&
        el !== collections &&
        selected(el),
    )
  )
    return { waiting: true };
  if (liked && !panel) return { waiting: true };
  if (folders && !submenu) return { waiting: true };
  if (submenu) {
    const target = folders ? collections : posts;
    const prior = globalThis.__likesSubview;
    if (!activeList && !selected(target) && prior !== kind) {
      if (
        target.matches("[disabled],[aria-disabled=true]") ||
        target.closest("a[href]")
      )
        return { error: "sectionMissing" };
      globalThis.__likesSubview = kind;
      target.click();
      return { activated: true };
    }
    if (
      selected(folders ? posts : collections) ||
      target.matches("[aria-selected=false]")
    )
      return { waiting: true };
  }
  const controlled = document.getElementById(tab.getAttribute("aria-controls"));
  const panels = [...document.querySelectorAll("[role=tabpanel]")].filter(
    visible,
  );
  const grid =
    (submenu &&
      document.getElementById(
        (folders ? collections : posts).getAttribute("aria-controls"),
      )) ||
    panel ||
    controlled ||
    (panels.length === 1
      ? panels[0]
      : generic.length === 1
        ? generic[0]
        : selected(tab)
          ? cardGrid
          : null);
  if (
    !panel &&
    !controlled &&
    previous?.kind === kind &&
    previous.grid === grid &&
    previous.links.some((a) => grid?.contains(a))
  )
    return { waiting: true };
  let entries, expected;
  if (folders) {
    const digits = collections.textContent.match(/[\d.,]+/);
    expected = digits && /^\d+$/.test(digits[0]) ? Number(digits[0]) : null;
    const area = activeList || tab.closest("main") || document.body;
    const cards = [
      ...area.querySelectorAll(
        'a[href*="/collection/"],[data-e2e="collection-item"],[data-e2e="user-collection-item"]',
      ),
    ].filter(visible);
    entries = [];
    for (const card of cards) {
      const link = card.closest("a[href]") || card.querySelector("a[href]");
      if (
        link &&
        (link.origin !== location.origin ||
          !(
            link.pathname.startsWith("/@" + handle + "/collection/") ||
            link.pathname.startsWith("/collection/")
          ))
      )
        continue;
      const title = (
        card.innerText ||
        card.getAttribute("aria-label") ||
        card.title ||
        link?.pathname.split("/").pop() ||
        ""
      )
        .trim()
        .slice(0, 240);
      if (title)
        entries.push({
          title,
          url: link ? location.origin + link.pathname : "",
        });
    }
    if (!entries.length && expected !== 0) return { waiting: true };
  } else if (!grid || !visible(grid)) return { waiting: true };
  if (tab.matches("[aria-selected=false]")) return { waiting: true };
  const links = folders
    ? []
    : [...grid.querySelectorAll('a[href*="/video/"]')].filter(visible);
  const urls = links.map((el) => el.href);
  if (
    !folders &&
    !links.length &&
    !grid.querySelector('a[href*="/photo/"]') &&
    tab.dataset.e2e?.endsWith("-tab")
  )
    return { waiting: true };
  let container = grid || document.scrollingElement;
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
    entries,
    expected,
    before,
    height: container.scrollHeight,
    bottom: before + container.clientHeight >= container.scrollHeight - 4,
    loading: !!grid?.querySelector("[aria-busy=true],[role=progressbar]"),
  };
}

// En una cuadrícula virtual se acumulan identificadores antes de efectuar cambios.
export async function collectGrid({ api, kind, scan, onPage, accept, wait }) {
  await api.profile(scan);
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
      // La primera renderización del perfil puede restaurar la pestaña Vídeos.
      if (!pages && waiting === 6 && result.waiting) activate = true;
      if (result.activated) activate = false;
      if (++waiting > (pages ? 8 : 48)) throw new Error("sectionMissing");
      await delay(500, scan.signal);
      continue;
    }
    waiting = 0;
    if (!Array.isArray(result?.urls)) throw new Error("incomplete");
    activate = false;
    const added = [];
    const prior = seen.size;
    if (kind === "collections") {
      for (const entry of result.entries) {
        const id = entry.url || entry.title;
        if (!seen.has(id)) {
          seen.add(id);
          added.push(entry);
        }
      }
    }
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
    onPage(
      { pages: ++pages, listed: seen.size, expected: result.expected },
      added,
    );
    if (result.bottom && !result.loading && idle >= 3) {
      if (kind === "collections" && result.expected > seen.size && idle < 7) {
        await wait();
        continue;
      }
      return;
    }
    if (idle >= 10 || pages >= 10000) throw new Error("incomplete");
    await wait();
  }
}

// Un solo documento de vídeo a la vez. Ninguna solicitud interna modifica la cuenta.
async function findControl(api, kind, item, queue) {
  if (!["likes", "reposts", "bookmarks"].includes(kind))
    throw new Error("invalidData");
  const path = videoPath(item.url);
  if (!path || !path.endsWith("/" + item.id)) throw new Error("invalidData");
  const current = await api.navigate(path, queue);
  const account = await api.verifyAccount();
  let record;
  for (let i = 0; i < 48; i++) {
    await queue.ready();
    record = await inspect(current, kind, account);
    if (record?.apply || (i >= 8 && record?.reason === "inactive")) break;
    await delay(500, queue.signal);
  }
  await queue.ready();
  await api.ensure();
  return record;
}

// La comprobación de conexión nunca expone ni ejecuta la función de retirada.
export async function checkHeart(api, item, queue) {
  const record = await findControl(api, "likes", item, queue);
  return record?.apply ? "active" : (record?.reason ?? "missing");
}

export async function removeItem(api, kind, item, queue, reserve) {
  const record = await findControl(api, kind, item, queue);
  if (!record?.apply) return { skipped: record?.reason ?? "missing" };
  const path = record.path;
  await queue.ready();
  await record.apply(queue.signal, async () => {
    await queue.ready();
    await reserve();
    await queue.ready();
    await api.ensure();
  });
  // Exigir evidencia persistente en otro documento sin repetir el clic.
  await api.navigate(path, queue, true);
  let stable = 0;
  for (let i = 0; i < 48; i++) {
    await queue.ready();
    const { result } = await execute(api.target, inspectControl, [
      path,
      actionPatterns(kind),
      null,
      kind,
      "verify",
      true,
      record.player,
    ]);
    if (result?.error) throw new Error(result.error);
    stable = result === true ? stable + 1 : 0;
    if (stable >= 3) {
      await api.ensure();
      return;
    }
    await delay(500, queue.signal);
  }
  throw new Error("verifyResult");
}
