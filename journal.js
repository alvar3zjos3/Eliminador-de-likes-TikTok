import { webext } from "./platform.js";

export function remaining(ids, state, account) {
  if (!state || state.account !== account) throw new Error("sessionChanged");
  if (
    !Array.isArray(ids) ||
    !Number.isSafeInteger(state.next) ||
    state.next < 0 ||
    state.next > ids.length
  )
    throw new Error("invalidData");
  // Se reserva el índice antes del envío para no repetir una operación incierta.
  return new Set(ids.slice(state.next));
}
export function eta(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  return Math.ceil(seconds / 60) + " min";
}
export async function saved(resumeId) {
  const {
    batch,
    ids = [],
    timeline = [],
    pendingLists = [],
  } = await webext.storage.local.get([
    "batch",
    "timeline",
    "ids",
    "pendingLists",
  ]);
  // Compatibilidad con la cola original de 3.0/3.2.0. No volver a ofrecer el envío incierto.
  const lists = [...(batch ? [{ batch, ids }] : []), ...pendingLists].filter(
    (job) => job.batch.next < job.ids.length,
  );
  const selected = resumeId
    ? lists.find((job) => job.batch.id === resumeId)
    : lists[0];
  return { timeline, lists, ...selected };
}
export async function begin(
  account,
  targets,
  resumeId,
  deferred = [],
  kind = "likes",
) {
  const { batch, timeline, lists } = await saved(resumeId);
  if (
    resumeId &&
    (batch?.id !== resumeId ||
      batch.account !== account ||
      (batch.kind ?? "likes") !== kind)
  )
    throw new Error("expired");
  const pendingLists = lists.filter((job) => job.batch.id !== resumeId);
  const current = { id: crypto.randomUUID(), account, kind, next: 0 };
  const entry = {
    time: Date.now(),
    kind,
    size: targets.length,
    done: 0,
    uncertain: 0,
  };
  const history = [entry, ...timeline].slice(0, 30);
  const storage = webext.storage.local;
  const ids = [...targets.map((v) => v.id), ...deferred];
  await storage.set({
    batch: current,
    pendingLists,
    ids,
    timeline: history,
  });
  return {
    async skip() {
      // Mantenerlo pendiente para revisión manual, sin reintentarlo en esta ejecución.
      ids.push(ids[current.next]);
      current.next++;
      await storage.set({ batch: current, ids });
    },
    async reserve() {
      current.next++;
      entry.uncertain = 1;
      await storage.set({ batch: current, timeline: history });
    },
    async confirm() {
      entry.uncertain = 0;
      entry.done++;
      if (entry.done === entry.size && !deferred.length)
        await storage.set({ timeline: history, batch: null, ids: [] });
      else await storage.set({ timeline: history });
    },
  };
}
