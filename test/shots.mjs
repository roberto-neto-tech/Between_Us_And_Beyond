// Screenshots de telemóvel (iPhone 13) em claro e escuro de cada separador.
// Uso: node test/shots.mjs [separador ...]   ex.: node test/shots.mjs notas cartas
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// usa o playwright do projeto (npm install) ou, se não houver, um instalado globalmente
let pw;
try { pw = await import("playwright"); } catch { pw = createRequire(import.meta.url)("playwright"); }
const { chromium, devices } = pw.default || pw;
const out = join(root, "test", "out", "shots");
mkdirSync(out, { recursive: true });
const page = pathToFileURL(join(root, "test", "out", "index.html")).href;

const all = ["inicio", "diario", "cartas", "notas", "momentos", "caminho", "c-caminho-teste", "albuns", "mochila", "objetivos", "perguntas", "definicoes"];
const tabs = process.argv.slice(2).length ? process.argv.slice(2) : all;

const browser = await chromium.launch();
const errors = [];
for (const scheme of ["light", "dark"]) {
  const ctx = await browser.newContext({ ...devices["iPhone 13"], colorScheme: scheme });
  await ctx.addInitScript(() => { try { localStorage.setItem("eu", "roberto"); localStorage.setItem("onboarded", "1"); } catch (e) {} });
  for (const t of tabs) {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(`${t}/${scheme}: ${e.message}`));
    await p.goto(page + "#" + t);
    await p.waitForTimeout(900);
    await p.screenshot({ path: join(out, `${t}-${scheme}.png`), fullPage: false });
    await p.close();
  }
  await ctx.close();
}
await browser.close();
if (errors.length) { console.error("✗ Erros na página:\n" + errors.join("\n")); process.exit(1); }
console.log(`✓ ${tabs.length * 2} screenshots em test/out/shots/`);
