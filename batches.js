import { delay, pageItems } from "./core.js";

// Al contraerse la página, los elementos ajenos al lote sirven de referencia.
export function comparePage(before, after, sent) {
  const present = new Set(after.ids);
  const rest = before.ids.filter((id) => !sent.has(id) || present.has(id));
  if (!rest.every((id, i) => after.ids[i] === id)) return false;
  if (!before.more && (after.more || rest.length !== after.ids.length))
    return false;
  if (before.more && rest.length === 0 && after.ids.length === 0) return false;
  return true;
}

const transient = ["network", "timeout", "invalidData", "incomplete"];
async function read(api, cursor, queue) {
  for (const ms of [0, 900, 2400]) {
    if (ms) await delay(ms, queue.signal);
    await queue.ready();
    try {
      const data = await api.list(cursor, "likes");
      await api.ensure();
      const videos = new Set(pageItems(data).map((item) => item.id));
      const ids = data.itemList.map((item) => String(item.id));
      if (
        ids.some((id) => !/^[1-9]\d{0,19}$/.test(id)) ||
        new Set(ids).size !== ids.length
      )
        throw new Error("invalidData");
      return { ids, videos, more: !!data.hasMore, next: String(data.cursor) };
    } catch (error) {
      if (!transient.includes(error.message) || ms === 2400) throw error;
    }
  }
}

// Si se mueve el cursor, reconstruir la lista desde el principio. Una lectura
// incompleta o la desaparición de otras referencias no acredita la retirada.
async function reconcile(api, queue, original, sent) {
  const ids = new Set(),
    cursors = new Set();
  let cursor = "0";
  for (;;) {
    if (cursors.has(cursor)) throw new Error("incomplete");
    cursors.add(cursor);
    const page = await read(api, cursor, queue);
    for (const id of page.ids) {
      if (ids.has(id)) throw new Error("incomplete");
      ids.add(id);
    }
    if (!page.more) break;
    cursor = page.next;
    await delay(500, queue.signal);
  }
  if (
    (original.more && !ids.size) ||
    original.ids.some((id) => !sent.has(id) && !ids.has(id))
  )
    throw new Error("incomplete");
  return ids;
}

async function verify(api, queue, cursor, original, group) {
  const sent = new Set(group.map((item) => item.id));
  for (const ms of [650, 1700, 3200]) {
    await delay(ms, queue.signal);
    const fresh = await read(api, cursor, queue);
    if (!comparePage(original, fresh, sent)) continue;
    if (ms === 3200 || !fresh.ids.some((id) => sent.has(id)))
      return { page: fresh, present: new Set(fresh.ids) };
  }
  return { page: null, present: await reconcile(api, queue, original, sent) };
}

export async function runBatches(
  targets,
  { api, queue, results, wait, progress, reserve, onChange, verifying },
) {
  let cursor = "0",
    page,
    limit = 1,
    index = 0,
    consecutive = 0;
  let restarted = false;
  const seen = new Set();
  while (index < targets.length) {
    page ??= await read(api, cursor, queue);
    if (!page.videos.has(targets[index].id)) {
      if (page.more && page.next !== cursor && !seen.has(page.next)) {
        seen.add(cursor);
        cursor = page.next;
      } else if (cursor !== "0" && !restarted) {
        restarted = true;
        cursor = "0";
        seen.clear();
      } else if (!page.more) {
        // Ya no figura en la lista. No enviar ni atribuirse el cambio.
        const item = targets[index++];
        item.reason = "notListed";
        results.skipped.push(item);
        await onChange(item);
        cursor = "0";
        seen.clear();
        restarted = false;
      } else throw new Error("incomplete");
      page = null;
      continue;
    }
    restarted = false;
    // Dejar una referencia en páginas no terminales cuando sea posible.
    const size = Math.min(
      limit,
      Math.max(1, page.ids.length - Number(page.more)),
    );
    const group = [];
    let failure, present;
    try {
      while (
        group.length < size &&
        index < targets.length &&
        page.videos.has(targets[index].id)
      ) {
        if (index) await wait();
        await queue.ready();
        await api.ensure();
        await queue.ready();
        const item = targets[index];
        await reserve();
        group.push(item);
        index++;
        await queue.ready();
        try {
          await api.unlike(item.id);
        } catch (error) {
          // Una respuesta ambigua puede corresponder a una retirada aplicada.
          // Comprobar la lista antes de continuar, sin repetir la escritura.
          if (!["network", "timeout", "verifyResult"].includes(error.message))
            throw error;
          item.reason = error.message;
          break;
        }
        progress(item.id, index, group.length);
      }
      verifying(group.length);
      ({ page, present } = await verify(api, queue, cursor, page, group));
    } catch (error) {
      failure = error;
    }
    for (const item of group) {
      if (failure || present.has(item.id)) {
        item.reason = failure?.message ?? item.reason ?? "stillListed";
        results.failed.push(item);
        consecutive++;
      } else {
        delete item.reason;
        results.removed.push(item);
        consecutive = 0;
      }
      await onChange(item);
    }
    if (failure) throw failure;
    if (consecutive >= 3) throw new Error("batchStalled");
    if (!page) {
      cursor = "0";
      seen.clear();
    }
    limit = consecutive ? 1 : 30;
  }
  return index;
}
