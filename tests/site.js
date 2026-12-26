import { createHash, X509Certificate } from "node:crypto";
import { createServer } from "node:https";
import { execFileSync } from "node:child_process";
export const fixture = [
  ["luzdeabril", "Lisboa a pie. Tres miradores para ver el atardecer."],
  ["estudio.sur", "Cómo grabamos el sonido de la lluvia"],
  ["cocina.lenta", "Pan de masa madre en casa, paso a paso"],
  ["rutasdelnorte", "Un fin de semana en la costa de Asturias"],
  ["sonidodebarrio", "Música en directo desde el centro"],
].map(([uniqueId, desc], index) => ({
  id: "739000000000000000" + index,
  desc,
  author: { uniqueId },
}));

function fakeTikTok(request, response, { scenario, reads, writes }) {
  const url = new URL(request.url, "https://www.tiktok.com");
  function reply({
    status = 200,
    json,
    body = "",
    contentType = "application/json",
  }) {
    response.writeHead(status, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    });
    response.end(json ? JSON.stringify(json) : body);
  }
  if (url.pathname === "/profile") {
    const ctx = {
      user: { uniqueId: "alvar3zjos3", secUid: "simulated" },
      csrfToken: "test-only",
    };
    const data = JSON.stringify({
      __DEFAULT_SCOPE__: { "webapp.app-context": ctx },
    });
    const body =
      scenario === "logout"
        ? "<p>Login</p>"
        : scenario === "hydrate"
          ? '<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">' +
            data +
            "</script>"
          : "<script>window.__$UNIVERSAL_DATA$__=" + data + "</script>";
    return reply({ contentType: "text/html", body });
  }
  if (url.pathname === "/api/favorite/item_list/") {
    reads.push(url.searchParams.get("cursor"));
    if (scenario === "pages") {
      const first = url.searchParams.get("cursor") === "0";
      return reply({
        json: {
          status_code: 0,
          itemList: first ? fixture.slice(0, 2) : fixture.slice(1, 3),
          hasMore: first,
          cursor: first ? "580" : "0",
        },
      });
    }
    if (scenario === "limit") return reply({ status: 429 });
    const itemList =
      scenario === "multi"
        ? Array.from({ length: 12 }, (_, i) => ({
            ...fixture[0],
            id: String(i + 1),
          }))
        : scenario === "html"
          ? [
              {
                ...fixture[0],
                desc: "<img src=x onerror=alert(1)>",
                author: { uniqueId: "../me" },
              },
            ]
          : fixture;
    return reply({ json: { status_code: 0, itemList, hasMore: false } });
  }
  if (url.pathname === "/api/commit/item/digg/") {
    writes.push({
      id: url.searchParams.get("aweme_id"),
      type: url.searchParams.get("type"),
      method: request.method,
      token: request.headers["tt-csrf-token"],
    });
    if (scenario === "empty") return reply({ status: 200, body: "" });
    if (scenario === "fail" && writes.length === 2)
      return reply({ status: 503 });
    return reply({ json: { status_code: 0, is_digg: 0 } });
  }
  return reply({ status: 404 });
}

export async function makeServer(state) {
  const pem = execFileSync(
    "openssl",
    [
      "req",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-x509",
      "-noenc",
      "-keyout",
      "-",
      "-out",
      "-",
      "-subj",
      "/CN=localhost",
      "-days",
      "1",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  const pin = createHash("sha256")
    .update(
      new X509Certificate(pem).publicKey.export({
        format: "der",
        type: "spki",
      }),
    )
    .digest("base64");
  const server = createServer({ key: pem, cert: pem }, (req, res) =>
    fakeTikTok(req, res, state),
  );
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, pin };
}
