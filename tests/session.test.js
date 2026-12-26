import { test } from "node:test";
import assert from "node:assert/strict";

test("Sin documentId, recargar el perfil invalida la autorización de escritura", async (t) => {
  const account = {
    user: { uniqueId: "test", secUid: "stub" },
    csrfToken: "test-only",
  };
  globalThis.location = new URL("https://www.tiktok.com/profile");
  globalThis.window = {
    __$UNIVERSAL_DATA$__: {
      __DEFAULT_SCOPE__: { "webapp.app-context": account },
    },
  };
  globalThis.browser = {
    tabs: {
      create: async () => ({ id: 100 }),
      get: async () => ({ status: "complete", url: location.href }),
    },
    scripting: {
      executeScript: async ({ target, func, args }) => {
        assert.equal(target.tabId, 100);
        assert.equal(target.documentIds, undefined);
        return [{ frameId: 0, result: await func(...args) }];
      },
    },
  };
  t.after(() => {
    delete globalThis.location;
    delete globalThis.window;
    delete globalThis.browser;
    delete globalThis.__likesDocument;
  });
  const calls = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ status_code: 0, itemList: [{ id: "1" }], hasMore: false }),
  );
  const { connect } = await import("../tiktok.js");
  const api = await connect(new AbortController().signal);
  assert.equal((await api.list("0")).itemList[0].id, "1");
  delete globalThis.__likesDocument;
  await assert.rejects(api.remove("1"), /sessionChanged/);
  assert.equal(calls.mock.callCount(), 1);
});
