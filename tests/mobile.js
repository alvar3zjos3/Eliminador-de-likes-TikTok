import { test } from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

test("El panel se adapta a pantallas táctiles pequeñas", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const context = await browser.newContext({
    isMobile: true,
    javaScriptEnabled: false,
    hasTouch: true,
    viewport: { width: 375, height: 720 },
  });
  const page = await context.newPage();
  await page.goto(pathToFileURL("dist/chromium/popup.html").href);
  for (const width of [320, 375, 430]) {
    await page.setViewportSize({ width, height: 720 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.equal(await page.locator("input[name=strategy]").count(), 2);
    assert.equal(await page.locator("input[name=kind]").count(), 3);
    assert.ok(await page.locator("#inspect").isVisible());
  }
});
