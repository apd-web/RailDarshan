import { betaApi } from "./beta.mjs";
import { localStore } from "./localStore.mjs";
import { createServer } from "node:http";
import { createApi } from "./api.mjs";
import {
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
  createReadStream,
  statSync,
} from "node:fs";
import { join, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
const env = fileURLToPath(new URL("./.env", import.meta.url));
if (existsSync(env)) process.loadEnvFile(env);
const port = Number(process.env.PORT || 8787);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(
    "Invalid PORT. Set a port from 1 to 65535 in backend/.env or your shell.",
  );
  process.exit(1);
}
const host = process.env.HOST || "127.0.0.1";
const root = fileURLToPath(new URL("../frontend/dist", import.meta.url));
const dir =
  process.env.QUOTA_DIR || fileURLToPath(new URL("./", import.meta.url));
const file = join(dir, ".quota.json");
const tmp = join(dir, ".quota.tmp");
if (
  process.env.NODE_ENV === "production" &&
  process.env.RAILRADAR_ENABLED === "true" &&
  !process.env.QUOTA_DIR
) {
  console.error(
    "Set QUOTA_DIR to a persistent, writable, single-instance directory before enabling RailRadar.",
  );
  process.exit(1);
}
const api = createApi(process.env, fetch, Date.now, {
  read(month) {
    if (!existsSync(file)) return 0;
    const data = JSON.parse(readFileSync(file, "utf8"));
    if (
      typeof data.month !== "string" ||
      !Number.isSafeInteger(data.used) ||
      data.used < 0
    )
      throw Error("Invalid quota file");
    return data.month === month ? data.used : 0;
  },
  write(month, used) {
    writeFileSync(tmp, JSON.stringify({ month, used }));
    renameSync(tmp, file);
  },
});
const db = localStore(join(dir, ".beta.sqlite"));
const handle = betaApi({ db, env: process.env, rail: api });
const expire = () => {
  db.query("DELETE FROM sessions WHERE expires<=?", Date.now()).catch(() =>
    console.error("session cleanup failed"),
  );
  db.query(
    "DELETE FROM unlocks WHERE day < ?",
    new Date(Date.now() - 86400000).toISOString().slice(0, 10),
  ).catch(() => console.error("usage cleanup failed"));
};
expire();
setInterval(expire, 3600000).unref();
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
  ".json": "application/json",
  ".jpg": "image/jpeg",
  ".hdr": "application/octet-stream",
};
const requests = new Map();
const server = createServer(async (req, res) => {
  try {
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    const { pathname } = new URL(req.url, "http://localhost");
    if (
      !["GET", "HEAD"].includes(req.method) &&
      !pathname.startsWith("/api/")
    ) {
      res.writeHead(405);
      return res.end();
    }
    if (pathname.startsWith("/api/")) {
      const ip = req.socket.remoteAddress,
        now = Date.now();
      for (const [key, v] of requests) if (v.end <= now) requests.delete(key);
      const meter = requests.get(ip) ?? { end: now + 60000, count: 0 };
      requests.set(ip, meter);
      if (++meter.count > 120) {
        res.writeHead(429, { "Content-Type": "application/json" });
        return res.end('{"error":"Too many requests"}');
      }
      let body = "";
      if (!["GET", "HEAD"].includes(req.method)) {
        req.setEncoding("utf8");
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 4096) {
            res.writeHead(413);
            return res.end();
          }
        }
      }
      const response = await handle(
        new Request(new URL(req.url, "http://localhost"), {
          method: req.method === "HEAD" ? "GET" : req.method,
          headers: req.headers,
          body: body || undefined,
        }),
      );
      const cookie = response.headers.get("Set-Cookie");
      if (cookie) res.setHeader("Set-Cookie", cookie);
      res.writeHead(response.status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(await response.text());
    }
    const decoded = decodeURIComponent(pathname);
    if (decoded.split("/").some((segment) => segment.startsWith("."))) {
      res.writeHead(404);
      return res.end();
    }
    let path = resolve(root, "." + decoded);
    if (!extname(path)) path = join(root, "index.html");
    if (
      !path.startsWith(root + sep) ||
      !statSync(path, { throwIfNoEntry: false })?.isFile()
    ) {
      res.writeHead(404);
      return res.end(
        "File unavailable. Build the frontend with npm run build.",
      );
    }
    res.writeHead(200, {
      "Content-Type": types[extname(path)] || "application/octet-stream",
      "Cache-Control": pathname.startsWith("/assets/")
        ? "public,max-age=31536000,immutable"
        : "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    createReadStream(path)
      .on("error", () => res.destroy())
      .pipe(res);
  } catch {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end('{"error":"Server error"}');
  }
});
server.on("error", async (error) => {
  if (error.code === "EADDRINUSE") {
    const status = await fetch("http://127.0.0.1:" + port + "/api/health", {
      signal: AbortSignal.timeout(1800),
    })
      .then((r) => r.json())
      .catch(() => null);
    if (status?.service === "RailDarshan" && status.ok) {
      console.log(
        "RailDarshan already running at http://127.0.0.1:" +
          port +
          " (reuse this instance). Restart its original process to reload .env.",
      );
      return;
    }
    console.error(
      "Port " +
        port +
        " belongs to another listener. Choose a free PORT for both services.",
    );
  } else console.error("Backend failed to listen:", error.code);
  process.exitCode = 1;
});
server.listen(port, host, () =>
  console.log("RailDarshan API on http://" + host + ":" + port),
);
