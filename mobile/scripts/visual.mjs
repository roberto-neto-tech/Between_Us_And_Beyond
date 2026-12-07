// Verificação visual automática dos ecrãs (versão web), a partir de docs/visual/verificar.cjs.
//
// Uso: npm run visual                 → exporta a web, abre cada rota e lista problemas (sai com 1 se houver)
//      npm run visual -- --defeito    → igual, mas o catálogo mostra um ícone descentrado de propósito (tem de falhar)
//      npm run visual -- --sem-export → reutiliza o último export (mais rápido enquanto se corrige)
//
// Rotas: scripts/rotas-visuais.json. Cada rota é aberta a 375×812 e 430×932, nos 3 temas × claro/escuro.
// Screenshots em test-out/visual/. O Chromium vem de PW_CHROMIUM, /opt/pw-browsers/chromium ou do Playwright.
//
// Problemas detetados:
//  1. ícone fora do centro da caixa > 0,5 px (caixas com testID "ic-…": o svg e a tinta do desenho);
//     ícones feitos com letras ou emojis ("+", "›", "×", "❤", …)
//  2. texto cortado (largura natural do texto > caixa; scrollWidth não serve com reticências)
//  3. sobreposição de texto/botões visíveis
//  4. alvo de toque < 44 px
//  5. margens laterais ≠ 16 no conteúdo direto do ecrã (testID "ecra") e scroll horizontal
//  6. contraste de texto < 4,5 (cor calculada vs fundo do primeiro antepassado com fundo)
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, createReadStream, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAIDA_WEB = path.join(RAIZ, 'test-out', 'web');
const SAIDA_SHOTS = path.join(RAIZ, 'test-out', 'visual');
const args = new Set(process.argv.slice(2));
const DEFEITO = args.has('--defeito');

const TEMAS = ['linho', 'lilas', 'salvia'];
const MODOS = ['claro', 'escuro'];
const TELAS = [
  { w: 375, h: 812 },
  { w: 430, h: 932 },
];

function exportar() {
  console.log('A exportar a versão web (EXPO_PUBLIC_CATALOGO=1)…');
  rmSync(SAIDA_WEB, { recursive: true, force: true });
  const r = spawnSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', SAIDA_WEB], {
    cwd: RAIZ,
    env: { ...process.env, EXPO_PUBLIC_CATALOGO: '1', CI: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });
  if (r.status !== 0) {
    console.error(r.stdout, r.stderr);
    console.error('O export da web falhou. Corrige o erro acima e volta a correr.');
    process.exit(2);
  }
}

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

// Servidor estático com volta ao index.html (a app é uma SPA).
function servir(dir) {
  const srv = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = path.join(dir, url);
    if (!f.startsWith(dir) || !existsSync(f) || statSync(f).isDirectory()) {
      const html = path.join(dir, url, 'index.html');
      const htmlRota = path.join(dir, `${url}.html`);
      f = existsSync(html) ? html : existsSync(htmlRota) ? htmlRota : path.join(dir, 'index.html');
    }
    res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] ?? 'application/octet-stream' });
    createReadStream(f).pipe(res);
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(srv)));
}

function caminhoChromium() {
  if (process.env.PW_CHROMIUM) return process.env.PW_CHROMIUM;
  if (existsSync('/opt/pw-browsers/chromium')) return '/opt/pw-browsers/chromium';
  return undefined; // o do Playwright
}

// Corre dentro da página: devolve a lista de problemas.
export function verificar({ largura }) {
  const out = [];
  const r = (el) => el.getBoundingClientRect();
  const curto = (s) => s.replace(/\s+/g, ' ').trim().slice(0, 32);
  const nome = (el) => {
    const id = el.closest('[data-testid]')?.getAttribute('data-testid');
    const txt = curto(el.textContent || el.getAttribute('aria-label') || '');
    return `${el.tagName.toLowerCase()}${id ? `[${id}]` : ''}${txt ? ` "${txt}"` : ''}`;
  };
  const visivel = (el) => {
    const R = r(el);
    if (R.width < 0.5 || R.height < 0.5) return false;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    }
    return true;
  };
  const temTexto = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const todos = [...document.querySelectorAll('#root *')].filter((el) => !(el instanceof SVGElement));
  const textos = todos.filter((el) => temTexto(el) && visivel(el));

  // Cor → [r, g, b, a] (0–255, a 0–1) através de um canvas (aceita qualquer formato do CSS).
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (cor) => {
    cx.clearRect(0, 0, 1, 1);
    cx.fillStyle = 'rgba(0,0,0,0)';
    cx.fillStyle = cor;
    cx.fillRect(0, 0, 1, 1);
    const [R, G, B, A] = cx.getImageData(0, 0, 1, 1).data;
    return [R, G, B, A / 255];
  };
  const sobre = (c, f) => [0, 1, 2].map((i) => c[i] * c[3] + f[i] * (1 - c[3])).concat(1);
  const lum = (c) => {
    const [R, G, B] = c.slice(0, 3).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * R + 0.7152 * G + 0.0722 * B;
  };
  const razao = (a, b) => {
    const x = lum(a);
    const y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };

  // Os ícones têm pointer-events none: durante a verificação ficam "tocáveis" para elementsFromPoint.
  const est = document.createElement('style');
  est.textContent = 'html body svg, html body svg * { pointer-events: auto !important; }';
  document.head.appendChild(est);

  // 1) Ícones centrados na caixa: o svg e a tinta do desenho (tolerância 0,5 px).
  document.querySelectorAll('[data-testid^="ic-"]').forEach((caixa) => {
    if (caixa.tagName.toLowerCase() === 'svg' || !visivel(caixa)) return;
    const svg = caixa.querySelector('svg');
    if (!svg) {
      out.push(`Caixa de ícone sem svg: ${nome(caixa)}`);
      return;
    }
    const C = r(caixa);
    const cxC = C.left + C.width / 2;
    const cyC = C.top + C.height / 2;
    const S = r(svg);
    const dx = S.left + S.width / 2 - cxC;
    const dy = S.top + S.height / 2 - cyC;
    const id = caixa.getAttribute('data-testid');
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      out.push(`Ícone fora do centro (dx=${dx.toFixed(2)}, dy=${dy.toFixed(2)}): ${id}`);
      return;
    }
    // O ícone tem de estar à vista (não tapado, p. ex. por um gradiente posicionado por cima):
    // o svg tem de ser o elemento de cima no centro (fora do que é antepassado dele).
    const pilha = document.elementsFromPoint(S.left + S.width / 2, S.top + S.height / 2);
    const topo = pilha.find((e) => !e.contains(svg));
    if (topo && !svg.contains(topo) && topo !== svg) out.push(`Ícone tapado por outro elemento: ${id}`);
    const formas = [...svg.querySelectorAll('path, circle, rect, line, polyline, polygon, ellipse')].map(r);
    if (formas.length) {
      const T = {
        l: Math.min(...formas.map((f) => f.left)),
        r: Math.max(...formas.map((f) => f.right)),
        t: Math.min(...formas.map((f) => f.top)),
        b: Math.max(...formas.map((f) => f.bottom)),
      };
      const tx = (T.l + T.r) / 2 - cxC;
      const ty = (T.t + T.b) / 2 - cyC;
      if (Math.abs(tx) > 0.5 || Math.abs(ty) > 0.5) {
        out.push(`Desenho do ícone fora do centro (dx=${tx.toFixed(2)}, dy=${ty.toFixed(2)}): ${id}`);
      }
    }
  });

  est.remove();

  // 1b) Ícones feitos com letras ou emojis (proibido).
  textos.forEach((el) => {
    const t = el.textContent.trim();
    if (el.children.length === 0 && (/^[+›‹×❤●▮✓✔←→<>]+$/.test(t) || /\p{Extended_Pictographic}/u.test(t))) {
      out.push(`Ícone feito com texto "${t}": ${nome(el)}`);
    }
  });

  // 2) Texto cortado: largura natural do texto vs caixa; com várias linhas, altura.
  textos.forEach((el) => {
    const cs = getComputedStyle(el);
    const clamp = cs.webkitLineClamp && cs.webkitLineClamp !== 'none';
    if (cs.overflow === 'visible' && cs.overflowX === 'visible' && cs.textOverflow !== 'ellipsis' && !clamp) return;
    const W = r(el).width;
    if (clamp) {
      if (el.scrollHeight > el.clientHeight + 1) out.push(`Texto cortado (linhas a mais): ${nome(el)}`);
      return;
    }
    const c = el.cloneNode(true);
    Object.assign(c.style, {
      position: 'absolute',
      visibility: 'hidden',
      width: 'max-content',
      maxWidth: 'none',
      overflow: 'visible',
      textOverflow: 'clip',
      whiteSpace: 'nowrap',
    });
    el.parentElement.appendChild(c);
    const natural = r(c).width;
    c.remove();
    const nowrap = cs.whiteSpace === 'nowrap' || cs.whiteSpace === 'pre';
    if (nowrap && natural > W + 0.5) out.push(`Texto cortado (faltam ${(natural - W).toFixed(0)} px): ${nome(el)}`);
    else if (!nowrap && el.scrollHeight > el.clientHeight + 1) out.push(`Texto cortado (altura): ${nome(el)}`);
  });

  // 3) Sobreposição de texto (caixa do texto em si) e de botões.
  const SEL_TOQUE = '[role="button"], [role="link"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], a[href], button, input, textarea';
  const botoes = [...document.querySelectorAll(SEL_TOQUE)].filter(visivel);
  const caixaTexto = (el) => {
    const rg = document.createRange();
    const ns = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    rg.setStartBefore(ns[0]);
    rg.setEndAfter(ns[ns.length - 1]);
    return rg.getBoundingClientRect();
  };
  const alvos = [...textos.map((el) => ({ el, R: caixaTexto(el) })), ...botoes.map((el) => ({ el, R: r(el) }))];
  for (let i = 0; i < alvos.length; i++) {
    for (let j = i + 1; j < alvos.length; j++) {
      const a = alvos[i];
      const b = alvos[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.R.right, b.R.right) - Math.max(a.R.left, b.R.left);
      const h = Math.min(a.R.bottom, b.R.bottom) - Math.max(a.R.top, b.R.top);
      if (w > 1 && h > 1) out.push(`Sobreposição: ${nome(a.el)} × ${nome(b.el)}`);
    }
  }

  // 4) Alvos de toque com pelo menos 44 px.
  botoes.forEach((el) => {
    const R = r(el);
    if (R.width < 44 - 0.5 || R.height < 44 - 0.5) {
      out.push(`Alvo de toque pequeno (${R.width.toFixed(0)}×${R.height.toFixed(0)} px): ${nome(el)}`);
    }
  });

  // 5) Margens: o conteúdo direto do ecrã começa a 16 px da borda e não passa dos 16 px da direita.
  document.querySelectorAll('[data-testid="ecra"]').forEach((ecra) => {
    [...ecra.children].forEach((ch) => {
      if (!visivel(ch) || ch.getAttribute('data-testid')?.startsWith('sangra')) return;
      const R = r(ch);
      const e = R.left - 16;
      const d = largura - 16 - R.right;
      if (Math.abs(e) > 0.5) out.push(`Margem esquerda ${R.left.toFixed(1)} px (devia ser 16): ${nome(ch)}`);
      if (d < -0.5) out.push(`Margem direita ${(largura - R.right).toFixed(1)} px (devia ser 16): ${nome(ch)}`);
    });
  });
  if (document.documentElement.scrollWidth > largura + 0.5) {
    out.push(`Scroll horizontal (${document.documentElement.scrollWidth} px > ${largura} px)`);
  }

  // 6) Contraste do texto contra o fundo do primeiro antepassado com fundo (com gradientes e transparências).
  textos.forEach((el) => {
    let opac = 1;
    for (let e = el; e; e = e.parentElement) opac *= Number(getComputedStyle(e).opacity);
    if (opac < 1 && el.closest('[aria-disabled="true"]')) return; // botões desativados (WCAG não exige)
    const camadas = [];
    let fundos = null;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage.includes('gradient')) {
        const cores = cs.backgroundImage.match(/rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}|color\([^)]*\)/g) || [];
        if (cores.length) {
          fundos = cores.map(rgba);
          break;
        }
      }
      const b = rgba(cs.backgroundColor);
      if (b[3] > 0) {
        camadas.push(b);
        if (b[3] >= 1) break;
      }
    }
    if (!fundos) fundos = [[255, 255, 255, 1]];
    // compõe as camadas semitransparentes por cima de cada fundo base
    fundos = fundos.map((f) => camadas.reduceRight((acc, c) => sobre(c, acc), sobre(f, [255, 255, 255, 1])));
    const t = rgba(getComputedStyle(el).color);
    t[3] *= opac;
    const min = Math.min(...fundos.map((f) => razao(sobre(t, f), f)));
    if (min < 4.5) out.push(`Contraste ${min.toFixed(2)} < 4,5: ${nome(el)}`);
  });

  return [...new Set(out)];
}

async function main() {
  const rotas = JSON.parse(readFileSync(path.join(RAIZ, 'scripts', 'rotas-visuais.json'), 'utf8'));
  if (!args.has('--sem-export') || !existsSync(path.join(SAIDA_WEB, 'index.html'))) exportar();
  rmSync(SAIDA_SHOTS, { recursive: true, force: true });
  mkdirSync(SAIDA_SHOTS, { recursive: true });

  const srv = await servir(SAIDA_WEB);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch({ executablePath: caminhoChromium() });
  const problemas = [];
  let paginas = 0;

  try {
    for (const rota of rotas) {
      for (const tema of TEMAS) {
        for (const modo of MODOS) {
          for (const tela of TELAS) {
            const ctx = await browser.newContext({ viewport: { width: tela.w, height: tela.h }, deviceScaleFactor: 2 });
            // O tema também vai pelo armazenamento, para as rotas que não leem ?tema=.
            await ctx.addInitScript(
              ([id, m]) => localStorage.setItem('tema.v1', JSON.stringify({ id, modo: m, personalizados: [] })),
              [tema, modo],
            );
            const pagina = await ctx.newPage();
            const erros = [];
            pagina.on('pageerror', (e) => erros.push(e.message));
            const q = new URLSearchParams({ tema, modo });
            if (DEFEITO && rota === '/dev/catalogo') q.set('defeito', '1');
            const local = `${rota} ${tema} ${modo} ${tela.w}×${tela.h}`;
            try {
              await pagina.goto(`${base}${rota}?${q}`, { waitUntil: 'networkidle' });
              await pagina.waitForSelector('[data-testid="ecra"]', { timeout: 20000 });
              await pagina.evaluate(() => document.fonts.ready);
              // Estica a janela até caber o conteúdo todo, para verificar e fotografar tudo.
              const extra = await pagina.evaluate(() => {
                let e = document.querySelector('[data-testid="ecra"]');
                for (; e; e = e.parentElement) {
                  const cs = getComputedStyle(e);
                  if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight) return e.scrollHeight - e.clientHeight;
                }
                return 0;
              });
              if (extra > 0) await pagina.setViewportSize({ width: tela.w, height: tela.h + extra });
              await pagina.waitForTimeout(150);
              const lista = await pagina.evaluate(verificar, { largura: tela.w });
              for (const e of erros) problemas.push(`[${local}] Erro na página: ${e}`);
              for (const p of lista) problemas.push(`[${local}] ${p}`);
              const ficheiro = `${rota.replace(/^\//, '').replace(/\//g, '_') || 'inicio'}-${tema}-${modo}-${tela.w}.png`;
              await pagina.screenshot({ path: path.join(SAIDA_SHOTS, ficheiro), fullPage: true });
              paginas++;
            } catch (e) {
              problemas.push(`[${local}] Não abriu (o ecrã tem de usar <Ecra>): ${e.message.split('\n')[0]}`);
            }
            await ctx.close();
          }
        }
      }
    }
  } finally {
    await browser.close();
    srv.close();
  }

  writeFileSync(path.join(SAIDA_SHOTS, 'problemas.txt'), problemas.join('\n') + '\n');
  console.log(`${paginas} páginas verificadas (${rotas.length} rota(s) × 3 temas × claro/escuro × 2 tamanhos). Screenshots em test-out/visual/.`);
  if (problemas.length) {
    console.log(problemas.join('\n'));
    console.log(`\n${problemas.length} problema(s).`);
    process.exit(1);
  }
  console.log('Sem problemas visuais.');
}

// Só corre quando chamado diretamente (permite importar `verificar` para testar o próprio verificador).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(2);
  });
}
