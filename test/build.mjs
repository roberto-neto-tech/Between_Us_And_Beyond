// Gera test/out/index.html: o esqueleto que o claude.ai usa + mock de window.claude + src/app.html.
// Uso: node test/build.mjs [--novo]   (--novo = sem perfil, para testar as boas-vindas)
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "test", "out");
mkdirSync(out, { recursive: true });

const app = readFileSync(join(root, "src", "app.html"), "utf8");
const fixtures = JSON.parse(readFileSync(join(root, "test", "fixtures.json"), "utf8"));
const mock = readFileSync(join(root, "test", "mock-claude.js"), "utf8");

if (process.argv.includes("--novo")) delete fixtures.db["data/users/{uid}"];

// imagens fictícias em test/fixtures/img/<id>.jpg
const imgDir = join(root, "test", "fixtures", "img");
fixtures.blobs = {};
for (const f of readdirSync(imgDir)) {
  const id = f.replace(/\.[a-z]+$/, "");
  fixtures.blobs[id] = "../fixtures/img/" + f;
}

// no teste, blob(id) aponta para os ficheiros locais ou para os uploads simulados
const marker = 'const blob = (id) => "/_blob/" + id;';
if (!app.includes(marker)) throw new Error("Não encontrei a função blob() em src/app.html");
const appTest = app.replace(marker, 'const blob = (id) => (window.__blobs && window.__blobs[id]) || ("/_blob/" + id);');

// mesmo esqueleto/reset que o claude.ai aplica ao publicar
const head = `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style></head><body>`;
const html = head +
  `<script>window.__FIXTURES=${JSON.stringify(fixtures)};</script><script>${mock}</script>` +
  appTest + `</body></html>`;

writeFileSync(join(out, "index.html"), html);
console.log("✓ test/out/index.html gerado (abre no navegador; usa #diario, #notas, #cartas, #caminho, …)");
