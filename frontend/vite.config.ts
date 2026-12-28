import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import {existsSync,readFileSync} from 'node:fs'
import {parseEnv} from 'node:util'
const backendEnv=new URL('../backend/.env',import.meta.url)
const port=process.env.PORT||(existsSync(backendEnv)?parseEnv(readFileSync(backendEnv,'utf8')).PORT:null)||"8787"
export default defineConfig({
  plugins: [tailwind()],
  optimizeDeps: { include: ["maplibre-gl"] },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: { proxy: { "/api": "http://127.0.0.1:" + port } },
});
