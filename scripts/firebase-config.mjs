import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, renameSync } from "node:fs";
const [project, appId] = process.argv.slice(2);
if (
  !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project || "") ||
  !/^1:\d+:web:[a-z0-9]+$/i.test(appId || "")
) {
  console.error(
    "Usage: npm run firebase:config -- PROJECT_ID FIREBASE_WEB_APP_ID",
  );
  process.exit(1);
}
const raw = execFileSync(
  "firebase",
  ["apps:sdkconfig", "WEB", appId, "--project", project, "--json"],
  { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
);
const config = JSON.parse(raw).result?.sdkConfig;
if (
  !config ||
  config.projectId !== project ||
  config.appId !== appId ||
  !config.apiKey
)
  throw Error("Unexpected Firebase web configuration");
const env = new URL("../backend/.env", import.meta.url);
const tmp = new URL("../backend/.env.next", import.meta.url);
let text = existsSync(env)
  ? readFileSync(env, "utf8")
  : "RAILRADAR_ENABLED=false\nSTATUS_LIMIT=0\n";
for (const [key, value] of Object.entries({
  FIREBASE_PROJECT_ID: project,
  FIREBASE_APP_ID: appId,
  FIREBASE_API_KEY: config.apiKey,
  FIREBASE_AUTH_DOMAIN: config.authDomain || project + ".firebaseapp.com",
})) {
  const pattern = new RegExp("^\\s*" + key + "\\s*=.*$", "m");
  text = pattern.test(text)
    ? text.replace(pattern, key + "=" + value)
    : text.trimEnd() + "\n" + key + "=" + value + "\n";
}
writeFileSync(tmp, text, { mode: 0o600, flag: "wx" });
renameSync(tmp, env);
console.log(
  "Configured Firebase web app for " +
    project +
    ". Restart the backend to load settings.",
);
