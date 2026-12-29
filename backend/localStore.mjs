import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
export function localStore(path) {
  const sql = new DatabaseSync(path);
  sql.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;");
  sql.exec(
    readFileSync(
      new URL("./migrations/0001_beta.sql", import.meta.url),
      "utf8",
    ),
  );
  return {
    async query(text, ...params) {
      return sql.prepare(text).all(...params);
    },
    close: () => sql.close(),
  };
}
