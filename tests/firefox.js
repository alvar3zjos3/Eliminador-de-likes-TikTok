import { test } from "node:test";
import { once } from "node:events";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { connect } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import { firefox } from "playwright";
import { makeServer, fixture } from "./site.js";

test(
  "Firefox instala la extensión y completa una eliminación automática simulada",
  { timeout: 60000 },
  async (t) => {
    const state = { writes: [], reads: [], scenario: "pages" };
    const { server } = await makeServer(state);
    // Solo se permite el túnel hacia el servidor local de pruebas.
    const proxy = createServer((_, response) => response.writeHead(403).end());
    proxy.on("connect", (req, socket) => {
      if (req.url !== "www.tiktok.com:443") return socket.destroy();
      const local = connect(server.address().port, "127.0.0.1", () => {
        socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        socket.pipe(local).pipe(socket);
      });
      local.on("error", () => socket.destroy());
      socket.on("error", () => local.destroy());
      socket.on("close", () => local.destroy());
    });
    proxy.listen(0, "127.0.0.1");
    await once(proxy, "listening");
    const driver = spawn("geckodriver", [
      "--allow-system-access",
      "--port",
      "0",
      "--host",
      "127.0.0.1",
    ]);
    t.after(() => {
      driver.kill();
      proxy.close();
      server.close();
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
      if (!response.ok) throw new Error(value.message);
      return value;
    }
    const manifest = JSON.parse(
      await readFile("dist/firefox/manifest.json", "utf8"),
    );
    const id = manifest.browser_specific_settings.gecko.id;

    const uuid = crypto.randomUUID();
    const host = "127.0.0.1:" + proxy.address().port;
    const { sessionId } = await send("/session", {
      capabilities: {
        alwaysMatch: {
          browserName: "firefox",
          acceptInsecureCerts: true,
          proxy: { proxyType: "manual", httpProxy: host, sslProxy: host },
          "moz:firefoxOptions": {
            binary: process.env.FIREFOX_BINARY ?? firefox.executablePath(),
            args: ["-headless"],
            prefs: {
              "extensions.webextensions.uuids": JSON.stringify({ [id]: uuid }),
              "network.dns.disablePrefetch": true,
              "network.trr.mode": 5,
              "network.proxy.failover_direct": false,
              "browser.shell.checkDefaultBrowser": false,
            },
          },
        },
      },
    });
    const session = (path, body, method) =>
      send("/session/" + sessionId + path, body, method);
    const evaluate = (script) => session("/execute/sync", { script, args: [] });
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
      const path = resolve("dist/tiktok-" + manifest.version + "-firefox.zip");
      assert.equal(
        await session("/moz/addon/install", { path, temporary: true }),
        id,
      );
      await session("/url", { url: "moz-extension://" + uuid + "/popup.html" });
      await until(() =>
        evaluate("return document.querySelector('#review:enabled') !== null"),
      );
      const first = await session("/window");
      await evaluate(`
      document.querySelector('#settings').open=true;
      for(const [id,value] of [['pause',0],['min',1],['max',1]]){
        const field=document.getElementById(id);
        field.value=value;
        field.dispatchEvent(new Event('input',{bubbles:true}));
      }
      document.querySelector('#review').click();
    `);
      const handle = await until(async () =>
        (await session("/window/handles")).find((h) => h !== first),
      );
      await session("/window", { handle });
      await until(() =>
        evaluate(
          "return document.querySelector('#startAuto')?.offsetWidth > 0",
        ),
      );
      assert.deepEqual(state.writes, []);
      await evaluate("document.getElementById('startAuto').click()");
      await until(() =>
        evaluate("return document.getElementById('done').textContent==='3'"),
      );
      assert.deepEqual(state.reads, ["0", "580"]);
      assert.deepEqual(
        state.writes.map((w) => w.id),
        fixture.slice(0, 3).map((v) => v.id),
      );
    } finally {
      await session("", undefined, "DELETE");
    }
  },
);
