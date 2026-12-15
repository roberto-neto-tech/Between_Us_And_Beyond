// Gera o site público (apoio + política de privacidade) para o GitHub Pages.
//
//   npm run store:site   →   store/out/site/
//
//   index.html               página de apoio
//   privacidade/index.html   política, gerada a partir de store/privacidade.md
//   .nojekyll
//
// O site é publicado a partir de outro repositório, num endereço do género
// https://<dono>.github.io/<repo>/, por isso todas as ligações são relativas.
// Sem recursos externos: tipos de letra do sistema e um <style> na própria página.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SAIDA = join(AQUI, "out", "site");

const APP = "Entre Nós e Mais Além";
const APP_EN = "Between Us and Beyond";
const EMAIL = "roberto.neto.tech@gmail.com";
const DESCRICAO = "Um diário a dois e os vossos momentos, com fotos, só para ti e para o teu par.";

// ---------------------------------------------------------------- markdown

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Texto → id estável: minúsculas, sem acentos, só letras, números e hífenes. */
export function slug(texto) {
  return String(texto)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Tira a marcação inline, para os ids e para os rótulos das tabelas. */
const semMarcas = (s) =>
  s.replace(/`([^`]+)`/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*+([^*]+)\*+/g, "$1");

/** Negrito, itálico, código, ligações; emails e endereços www ficam clicáveis. */
export function inline(texto) {
  const guardados = [];
  const guardar = (html) => `\u0000${guardados.push(html) - 1}\u0000`;
  let s = texto.replace(/`([^`]+)`/g, (_, c) => guardar(`<code>${esc(c)}</code>`));
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => guardar(`<a href="${esc(u)}">${inline(t)}</a>`));
  s = s.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, (m) => guardar(`<a href="mailto:${esc(m)}">${esc(m)}</a>`));
  s = s.replace(/\bwww\.[\w-]+(?:\.[\w-]+)+/g, (m) => guardar(`<a href="https://${esc(m)}" rel="noopener">${esc(m)}</a>`));
  s = esc(s);
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?![*\w])/g, "$1<em>$2</em>");
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => guardados[+i]);
}

const celulas = (linha) =>
  linha.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));

/**
 * Converte o subconjunto de markdown que a política usa: títulos, parágrafos,
 * listas (- e 1.), tabelas, negrito, itálico, código e ligações.
 * Devolve o HTML e a lista de títulos com os respetivos ids.
 */
export function markdown(md) {
  const linhas = md.replace(/\r\n?/g, "\n").split("\n");
  const html = [];
  const titulos = [];
  const usados = new Map();
  const idUnico = (texto) => {
    const base = slug(semMarcas(texto)) || "seccao";
    const n = usados.get(base) || 0;
    usados.set(base, n + 1);
    return n ? `${base}-${n + 1}` : base;
  };
  const eTitulo = (l) => /^#{1,6}\s/.test(l);
  const eItem = (l) => /^\s*(?:[-*+]|\d+[.)])\s+/.test(l);
  const eTabela = (l, seg) => /^\s*\|/.test(l) && /^\s*\|?\s*:?-{3,}/.test(seg || "");

  let i = 0;
  while (i < linhas.length) {
    const l = linhas[i];
    if (!l.trim()) { i++; continue; }

    const t = l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (t) {
      const nivel = t[1].length;
      const id = idUnico(t[2]);
      titulos.push({ nivel, texto: semMarcas(t[2]), id });
      html.push(`<h${nivel} id="${id}">${inline(t[2])}</h${nivel}>`);
      i++;
      continue;
    }

    if (eTabela(l, linhas[i + 1])) {
      const cab = celulas(l);
      i += 2;
      const corpo = [];
      while (i < linhas.length && /^\s*\|/.test(linhas[i])) corpo.push(celulas(linhas[i++]));
      html.push(
        '<div class="tabela"><table>' +
          `<thead><tr>${cab.map((c) => `<th scope="col">${inline(c)}</th>`).join("")}</tr></thead>` +
          "<tbody>" +
          corpo
            .map((r) => `<tr>${cab.map((c, k) =>
              k === 0
                ? `<th scope="row">${inline(r[k] || "")}</th>`
                : `<td data-rotulo="${esc(semMarcas(c))}">${inline(r[k] || "")}</td>`).join("")}</tr>`)
            .join("") +
          "</tbody></table></div>",
      );
      continue;
    }

    if (eItem(l)) {
      const ordenada = /^\s*\d+[.)]\s/.test(l);
      const itens = [];
      while (i < linhas.length) {
        const m = linhas[i].match(/^\s*(?:[-*+]|\d+[.)])\s+(.*)$/);
        if (m) itens.push(m[1]);
        else if (linhas[i].trim() && /^\s+/.test(linhas[i]) && itens.length) itens[itens.length - 1] += " " + linhas[i].trim();
        else break;
        i++;
      }
      const tag = ordenada ? "ol" : "ul";
      html.push(`<${tag}>${itens.map((x) => `<li>${inline(x)}</li>`).join("")}</${tag}>`);
      continue;
    }

    const par = [];
    while (i < linhas.length && linhas[i].trim() && !eTitulo(linhas[i]) && !eItem(linhas[i]) && !eTabela(linhas[i], linhas[i + 1])) {
      par.push(linhas[i++].trim());
    }
    html.push(`<p>${inline(par.join(" "))}</p>`);
  }
  return { html: html.join("\n"), titulos };
}

// ------------------------------------------------------------------ páginas

const CSS = `
:root{color-scheme:light dark;--fundo:#FBF8F4;--cartao:#FFFFFF;--texto:#2A2421;--suave:#6B5F58;--linha:#E9E1D8;--coral:#E8634F;--ligacao:#B23A28;--codigo:#F2EBE3}
@media (prefers-color-scheme:dark){:root{--fundo:#1B1715;--cartao:#252019;--texto:#F3ECE5;--suave:#B5A89E;--linha:#3A322C;--ligacao:#F49483;--codigo:#2E2722}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;scroll-padding-top:16px}
body{margin:0;background:var(--fundo);color:var(--texto);font:17px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;border-top:4px solid var(--coral);overflow-wrap:break-word}
main,header,footer{max-width:44rem;margin:0 auto;padding-left:max(16px,env(safe-area-inset-left));padding-right:max(16px,env(safe-area-inset-right))}
header{padding-top:20px}
main{padding-top:8px;padding-bottom:32px}
footer{padding-top:20px;padding-bottom:max(32px,env(safe-area-inset-bottom));border-top:1px solid var(--linha);color:var(--suave);font-size:.9rem}
.marca{font-weight:700;color:var(--texto);text-decoration:none;letter-spacing:-.01em}
.marca::before{content:"";display:inline-block;width:.6em;height:.6em;border-radius:50%;background:var(--coral);margin-right:.5em}
h1{font-size:1.9rem;line-height:1.15;letter-spacing:-.02em;margin:1.2rem 0 .6rem}
h2{font-size:1.3rem;line-height:1.25;letter-spacing:-.01em;margin:2.4rem 0 .6rem;padding-top:1.4rem;border-top:1px solid var(--linha)}
h3{font-size:1.1rem;margin:1.6rem 0 .4rem}
p{margin:.8rem 0}
ul,ol{margin:.8rem 0;padding-left:1.3rem}
li{margin:.45rem 0}
li::marker{color:var(--coral)}
a{color:var(--ligacao);text-decoration-thickness:1px;text-underline-offset:.18em}
a:hover{text-decoration-thickness:2px}
a:focus-visible{outline:2px solid var(--coral);outline-offset:2px;border-radius:2px}
code{font:.9em ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--codigo);padding:.1em .35em;border-radius:4px}
.lede{font-size:1.15rem;color:var(--suave);margin-top:0}
.cartao{background:var(--cartao);border:1px solid var(--linha);border-radius:14px;padding:4px 18px 10px;margin:18px 0}
.cartao h2{border:0;padding-top:0;margin-top:1rem}
.botao{display:inline-block;background:var(--coral);color:#2A1410;font-weight:600;text-decoration:none;padding:.7rem 1.1rem;border-radius:999px;margin:.3rem 0 .6rem}
.botao:hover{filter:brightness(1.05)}
.email{font-weight:600;font-size:1.05rem}
.tabela{margin:1rem 0;overflow-x:auto;-webkit-overflow-scrolling:touch}
table{border-collapse:collapse;width:100%;font-size:.95rem}
th,td{text-align:left;vertical-align:top;padding:.6rem .7rem;border-bottom:1px solid var(--linha)}
thead th{font-size:.8rem;text-transform:uppercase;letter-spacing:.06em;color:var(--suave);border-bottom:2px solid var(--coral)}
tbody th{white-space:nowrap}
@media (max-width:640px){
 table,tbody,tr,th,td{display:block}
 thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
 tbody tr{background:var(--cartao);border:1px solid var(--linha);border-radius:12px;padding:12px 14px;margin:10px 0}
 th,td{padding:0;border:0}
 tbody th{white-space:normal;font-size:1.05rem;margin-bottom:.3rem}
 td{margin-top:.5rem}
 td::before{content:attr(data-rotulo);display:block;font-size:.72rem;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--suave)}
}
`.trim().replace(/\n\s*/g, "\n");

function pagina({ titulo, descricao, raiz, corpo, rodape }) {
  return `<!doctype html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descricao)}">
<meta name="theme-color" content="#FBF8F4" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#1B1715" media="(prefers-color-scheme: dark)">
<meta name="referrer" content="no-referrer">
<style>
${CSS}
</style>
</head>
<body>
<header><a class="marca" href="${raiz}">${esc(APP)}</a></header>
<main>
${corpo}
</main>
<footer>
<p>${rodape}</p>
<p>${esc(APP)} · <span lang="en">${esc(APP_EN)}</span></p>
</footer>
</body>
</html>
`;
}

function paginaApoio(ancoraApagar) {
  const politica = "privacidade/";
  return pagina({
    titulo: `${APP} — Apoio`,
    descricao: `Apoio da app ${APP}: ajuda, contacto, política de privacidade e como apagar a conta.`,
    raiz: "./",
    rodape: `<a href="${politica}">Política de privacidade</a> · <a href="mailto:${EMAIL}">Contacto</a>`,
    corpo: `<h1>${esc(APP)}</h1>
<p class="lede">${esc(DESCRICAO)}</p>
<p><a class="botao" href="${politica}">Ler a política de privacidade</a></p>

<section class="cartao" aria-labelledby="ajuda">
<h2 id="ajuda">Precisas de ajuda?</h2>
<p>Escreve-nos e diz o que aconteceu. Se puderes, conta em que ecrã estavas e que telemóvel usas. Respondemos por email.</p>
<p><a class="email" href="mailto:${EMAIL}">${EMAIL}</a></p>
</section>

<section class="cartao" aria-labelledby="apagar-a-conta">
<h2 id="apagar-a-conta">Apagar a conta</h2>
<p>Na app, vai a <strong>Nós → Definições → Apagar a minha conta</strong>. Antes de apagares, podes descarregar uma cópia do que é teu.</p>
<p>Se não conseguires entrar na app, pede-nos por email: <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>
<p><a href="${politica}#${ancoraApagar}">O que é apagado e o que fica</a></p>
</section>`,
  });
}

function paginaPrivacidade(html) {
  return pagina({
    titulo: `Política de privacidade — ${APP}`,
    descricao: `Que dados a app ${APP} guarda, para quê, onde ficam, quem os vê e como os podes levar contigo ou apagar.`,
    raiz: "../",
    rodape: `<a href="../">Apoio</a> · <a href="mailto:${EMAIL}">Contacto</a>`,
    corpo: html,
  });
}

// ------------------------------------------------------------------- gerar

export function gerar() {
  const md = readFileSync(join(AQUI, "privacidade.md"), "utf8");
  const { html, titulos } = markdown(md);

  const apagar = titulos.find((t) => /^apagar a (minha )?conta$/i.test(t.texto.trim()));
  if (!apagar) throw new Error('Não encontrei o título "Apagar a conta" em store/privacidade.md.');

  rmSync(SAIDA, { recursive: true, force: true });
  mkdirSync(join(SAIDA, "privacidade"), { recursive: true });
  writeFileSync(join(SAIDA, "index.html"), paginaApoio(apagar.id));
  writeFileSync(join(SAIDA, "privacidade", "index.html"), paginaPrivacidade(html));
  writeFileSync(join(SAIDA, ".nojekyll"), "");
  return { saida: SAIDA, ancora: apagar.id, titulos };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { saida, ancora, titulos } = gerar();
  console.log(`Site gerado em ${saida}`);
  console.log("  index.html");
  console.log("  privacidade/index.html");
  console.log("  .nojekyll");
  console.log("Âncoras da política:");
  for (const t of titulos) console.log(`  ${"  ".repeat(t.nivel - 1)}#${t.id}`);
  console.log(`Apagar a conta: privacidade/#${ancora}`);
}
