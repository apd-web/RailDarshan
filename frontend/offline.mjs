import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = readdirSync("dist", { recursive: true })
  .filter(
    (f) =>
      /\.(js|css|woff2|json|webmanifest|html|svg|hdr|jpg)$/.test(f) && f !== "sw.js",
  )
  .map((f) => "/" + f);
const hash = createHash("sha256");
for (const file of files) hash.update(readFileSync("dist" + file));
const version = "raildarshan-" + hash.digest("hex").slice(0, 12);
writeFileSync(
  "dist/sw.js",
  `
const version=${JSON.stringify(version)},files=${JSON.stringify(files)}
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('raildarshan-')&&k!==version).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(u.origin!==location.origin||u.pathname.startsWith('/api/')||e.request.method!=='GET')return
 const file=e.request.mode==='navigate'?'/index.html':u.pathname
 if(files.includes(file))e.respondWith(caches.open(version).then(c=>c.match(file)).then(r=>r||fetch(e.request)))
})
`,
);
