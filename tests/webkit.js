import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { webkit } from "playwright";

test("WebKit muestra los dos modos y el filtro en pantalla pequeña", async (t) => {
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 375, height: 720 },
  });
  const page = await context.newPage();
  const messages = JSON.parse(
    await readFile("dist/safari/_locales/es/messages.json", "utf8"),
  );
  const manifest = JSON.parse(
    await readFile("dist/safari/manifest.json", "utf8"),
  );
  await page.addInitScript(
    ({ messages, manifest }) => {
      globalThis.browser = {
        i18n: { getMessage: (key) => messages[key].message },
        runtime: { getManifest: () => manifest },
        storage: { local: { get: async () => ({}) } },
      };
    },
    { messages, manifest },
  );
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (
      url.origin !== "https://webextension.invalid" ||
      !/^\/[a-z]+\.(?:html|css|js|svg)$/.test(url.pathname)
    )
      return route.abort();
    return route.fulfill({ path: "dist/safari" + url.pathname });
  });
  await page.goto("https://webextension.invalid/popup.html");
  await page.locator("#review:enabled").waitFor({ timeout: 5000 });
  assert.equal(
    await page.locator("#action").innerText(),
    messages.removeAll.message,
  );
  await page.locator("input[value=manual]").check();
  await page.locator("#filter").check();
  await page.locator("#review").click();
  assert.equal(
    await page.locator("#error").innerText(),
    messages.invalidFilter.message,
  );
  await page.locator("summary").click();
  for (const width of [320, 375, 430, 980]) {
    await page.setViewportSize({ width, height: 720 });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  }
});
