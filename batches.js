import { delay, pageItems } from "./core.js";

// El cursor se conserva mientras se procesa la misma página. Si se mueve la
// lista, solo se confirma una retirada al reconocer el resto del bloque.
export function comparePage(before, after, sent) {
  const present = new Set(after.ids);
  const rest = before.ids.filter((id) => !sent.has(id) || present.has(id));
  if (!rest.every((id, i) => after.ids[i] === id)) return false;
  if (!before.more && (after.more || rest.length !== after.ids.length))
    return false;
  if (before.more && rest.length === 0 && after.ids.length === 0) return false;
  return true;
}
async function read(api, cursor, queue) {
  await queue.ready();
  const data = await api.list(cursor, "likes");
  pageItems(data);
  const ids = data.itemList.map((item) => String(item.id));
  if (
    ids.some((id) => !/^\d{1,20}$/.test(id)) ||
    new Set(ids).size !== ids.length
  )
    throw new Error("invalidData");
  return { ids, more: !!data.hasMore, next: String(data.cursor) };
}

// La primera retirada se comprueba por separado. Después se agrupan solo las
// lecturas de comprobación. Las escrituras respetan el intervalo configurado.
export async function runBatches(
  targets,
  { api, queue, results, wait, progress, reserve, onChange, verifying },
) {
  let cursor = "0",
    page,
    limit = 1,
    index = 0;
  const seen = new Set();
  while (index < targets.length) {
    if (!page) {
      try {
        page = await read(api, cursor, queue);
      } catch (error) {
        if (
          ["network", "timeout", "incomplete", "invalidData"].includes(
            error.message,
          )
        )
          return index;
        throw error;
      }
    }
    if (!page.ids.includes(targets[index].id)) {
      if (!page.more || seen.has(page.next)) return index;
      seen.add(cursor);
      cursor = page.next;
      page = null;
      continue;
    }
    const group = [];
    let failure;
    try {
      while (
        group.length < limit &&
        index < targets.length &&
        page.ids.includes(targets[index].id)
      ) {
        if (index) await wait();
        await queue.ready();
        const item = targets[index];
        progress(item.id, index + 1);
        await api.ensure();
        await queue.ready();
        await reserve();
        group.push(item);
        index++;
        await queue.ready();
        await api.unlike(item.id);
      }
      verifying();
      const sent = new Set(group.map((item) => item.id));
      const original = page;
      for (const ms of [650, 1700, 3200]) {
        await delay(ms, queue.signal);
        const fresh = await read(api, cursor, queue);
        await api.ensure();
        // La última lectura debe respetar los otros elementos en el mismo orden.
        // Si un ID sigue presente, comprobar de nuevo sin volver a enviarlo.
        page = comparePage(original, fresh, sent) ? fresh : original;
        if (!page.ids.some((id) => sent.has(id))) break;
      }
    } catch (error) {
      failure = error;
    }
    for (const item of group) {
      if (failure || page.ids.includes(item.id)) {
        item.reason = [
          "challenge",
          "rateLimited",
          "sessionChanged",
          "loginRequired",
          "tabUnavailable",
          "stopped",
        ].includes(failure?.message)
          ? failure.message
          : "verifyResult";
        results.failed.push(item);
      } else results.removed.push(item);
      await onChange(item);
    }
    if (
      failure &&
      ![
        "verifyResult",
        "network",
        "timeout",
        "incomplete",
        "invalidData",
      ].includes(failure.message)
    )
      throw failure;
    // Si la web no confirma el lote, conservar los intentos como inciertos.
    // El reproductor solo podrá recibir los identificadores aún sin enviar.
    if (failure || group.some((item) => page.ids.includes(item.id)))
      return index;
    limit = 6;
  }
  return index;
}
