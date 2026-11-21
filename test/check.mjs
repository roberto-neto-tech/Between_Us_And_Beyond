// Verifica a sintaxe do <script> principal de src/app.html e alguns erros comuns.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const app = readFileSync(join(root, "src", "app.html"), "utf8");
const problems = [];

const i = app.indexOf("<script>"), j = app.lastIndexOf("</script>");
if (i < 0 || j < 0) problems.push("Não encontrei o <script> principal.");
else {
  mkdirSync(join(root, "test", "out"), { recursive: true });
  const f = join(root, "test", "out", "app-script.js");
  writeFileSync(f, app.slice(i + 8, j));
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); }
  catch (e) { problems.push("Erro de sintaxe no script:\n" + String(e.stderr || e.message)); }
}

if (/<!doctype|<html|<head>|<body/i.test(app.slice(0, 2000))) problems.push("src/app.html não deve ter doctype/html/head/body (o claude.ai acrescenta-os).");
if (!/<title>[^<]+<\/title>/.test(app.slice(0, 8192))) problems.push("Falta <title> nos primeiros 8KB.");
if (/\b(alert|confirm|prompt)\(/.test(app.slice(i))) problems.push("alert/confirm/prompt não funcionam no claude.ai.");
if (/https?:\/\/(?!fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare|cdn\.jsdelivr|unpkg\.com|open\.spotify|music\.youtube|www\.youtube|youtu\.be|maps\.app\.goo\.gl|claude\.ai|support\.claude)[a-z0-9.-]+\//i.test(app.replace(/href="[^"]*"/g, "")))
  console.warn("⚠ Há URLs externos fora da lista habitual — confirma que não são imagens/fetch (bloqueados pela CSP).");

if (problems.length) { console.error("✗ " + problems.join("\n✗ ")); process.exit(1); }
console.log("✓ src/app.html: sintaxe e regras básicas OK");
