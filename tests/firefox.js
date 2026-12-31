import { test } from "node:test";
import { once } from "node:events";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { readFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { firefox } from "playwright";

const signedVersion = JSON.parse(await readFile("firefox/updates.json", "utf8"))
  .addons["likes-tiktok@alvarezjose.me"].updates[0].version;
for (const temporary of [true, false])
  test(
    temporary
      ? "Firefox instala el ZIP temporal 3.2.0 y valida los controles"
      : "Firefox instala el XPI firmado " +
          signedVersion +
          " en un perfil independiente",
    { timeout: 60000 },
    async (t) => {
      const driver = spawn("geckodriver", [
        "--allow-system-access",
        "--port",
        "0",
        "--host",
        "127.0.0.1",
      ]);
      t.after(() => {
        driver.stdin.end();
        driver.stdout.destroy();
        driver.stderr.destroy();
        driver.kill();
      });
      const [line] = await once(driver.stdout, "data");
      const endpoint = line.toString().match(/127\.0\.0\.1:\d+/)[0];
      driver.stdout.resume();
      driver.stderr.resume();
      async function send(path, body, method = body ? "POST" : "GET") {
        const response = await fetch("http://" + endpoint + path, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(20000),
        });
        const { value } = await response.json();
        if (!response.ok) throw new Error(path + " · " + value.message);
        return value;
      }
      const manifest = JSON.parse(
        await readFile("dist/firefox/manifest.json", "utf8"),
      );
      const id = manifest.browser_specific_settings.gecko.id;
      assert.equal(
        manifest.browser_specific_settings.gecko.update_url,
        "https://raw.githubusercontent.com/alvar3zjos3/Eliminador-de-likes-TikTok/main/firefox/updates.json",
      );

      const uuid = crypto.randomUUID();
      const { sessionId } = await send("/session", {
        capabilities: {
          alwaysMatch: {
            browserName: "firefox",
            "moz:firefoxOptions": {
              binary: process.env.FIREFOX_BINARY ?? firefox.executablePath(),
              args: ["-headless"],
              prefs: {
                "extensions.webextensions.uuids": JSON.stringify({
                  [id]: uuid,
                }),
                "browser.shell.checkDefaultBrowser": false,
              },
            },
          },
        },
      });
      const session = (path, body, method) =>
        send("/session/" + sessionId + path, body, method);
      const evaluate = (script) =>
        session("/execute/sync", { script, args: [] });
      async function until(fn) {
        for (let i = 0; i < 80; i++) {
          const result = await fn();
          if (result) return result;
          await wait(150);
        }
        throw new Error(
          "Tiempo de espera agotado. " +
            (await evaluate("return document.body.innerText.slice(0,320)")),
        );
      }
      try {
        const path = temporary
          ? resolve("dist/tiktok-" + manifest.version + "-firefox.zip")
          : resolve("firefox/tiktok-" + signedVersion + "-firefox.xpi");
        assert.equal(
          await session("/moz/addon/install", { path, temporary }),
          id,
        );
        await session("/url", {
          url: "moz-extension://" + uuid + "/popup.html",
        });
        await until(() =>
          evaluate("return document.querySelector('#review:enabled') !== null"),
        );
        assert.equal(
          await evaluate(
            "return document.querySelector('#version').textContent",
          ),
          "v" + (temporary ? manifest.version : signedVersion),
        );
        assert.ok(
          await evaluate(`
 document.querySelector('input[value=manual]').click();
 document.querySelector('#filter').click();
 document.querySelector('#review').click();
 return !document.querySelector('#error').hidden && document.querySelector('#inspect').textContent.length > 0;
 `),
        );
        assert.equal((await session("/window/handles")).length, 1);
      } finally {
        await session("", undefined, "DELETE");
      }
    },
  );
