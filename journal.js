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
export async function saved() {
  return webext.storage.local.get(["batch", "timeline", "ids"]);
}
export async function begin(
  account,
  targets,
  resumeId,
  deferred = [],
  kind = "likes",
) {
  const { batch, timeline = [] } = await saved();
  if (
    resumeId &&
    (batch?.id !== resumeId ||
      batch.account !== account ||
      (batch.kind ?? "likes") !== kind)
  )
    throw new Error("expired");
  if (batch && !resumeId) throw new Error("savedJob");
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
  await storage.set({
    batch: current,
    ids: [...targets.map((v) => v.id), ...deferred],
    timeline: history,
  });
  return {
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
