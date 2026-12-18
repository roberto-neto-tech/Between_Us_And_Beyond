// Verificação visual automática dos ecrãs (versão web), a partir de docs/visual/verificar.cjs.
//
// Uso: npm run visual                 → exporta a web, abre cada rota e lista problemas (sai com 1 se houver)
//      npm run visual -- --defeito    → igual, mas o catálogo mostra um ícone descentrado de propósito (tem de falhar)
//      npm run visual -- --sem-export → reutiliza o último export (mais rápido enquanto se corrige)
//
// Rotas: scripts/rotas-visuais.json. Cada rota é aberta a 375×812 e 430×932, nos 3 temas × claro/escuro.
// Screenshots em test-out/visual/. O Chromium vem de PW_CHROMIUM, /opt/pw-browsers/chromium ou do Playwright.
//
// Problemas detetados (cada um começa por [regra]):
//  1. [centro] ícone (svg ou tinta do desenho) fora do centro da caixa "ic-…" > 0,5 px;
//     [tapado] ícone tapado por outro elemento; [sem-icones] página com svg mas sem caixas "ic-…";
//     [letra-icone] ícones feitos com letras ou emojis ("+", "›", "×", "❤", …), exceto o emoji de conteúdo numa caixa "av-…";
//     [inicial] inicial de um avatar ("av-…") fora do centro > 1 px (tinta da letra)
//  2. [cortado-reticencias] texto com reticências/line-clamp mais largo que a caixa (largura natural;
//     scrollWidth não serve com reticências); [cortado-caixa] texto a sair da própria caixa;
//     [cortado-recorte] texto cortado por um antepassado com overflow hidden
//  3. [sobreposicao] texto/botões visíveis uns por cima dos outros
//  4. [toque] alvo de toque < 44 px (com papel de botão/ligação ou com cursor de toque)
//  5. [margem] conteúdo direto do ecrã (testID "ecra") com margem lateral ≠ 16; [scroll-horizontal]
//  6. [contraste] / [contraste-gradiente] texto < 4,5 contra o que está pintado por baixo dele
//     (pilha de elementsFromPoint: antepassados e irmãos posicionados, transparências, pior ponto do gradiente)
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, createReadStream, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SAIDA_WEB = path.join(RAIZ, 'test-out', 'web');
const SAIDA_SHOTS = path.join(RAIZ, 'test-out', 'visual');
const args = new Set(process.argv.slice(2));
const DEFEITO = args.has('--defeito');

/** Regras que o catálogo com ?defeito=todos tem de fazer falhar (scripts/visual.test.mjs). */
export const REGRAS_DEFEITO = ['centro', 'tapado', 'letra-icone', 'inicial', 'cortado-reticencias', 'cortado-recorte', 'sobreposicao', 'toque', 'margem', 'contraste', 'contraste-gradiente'];

const TEMAS = ['linho', 'lilas', 'salvia'];
const MODOS = ['claro', 'escuro'];
const TELAS = [
  { w: 375, h: 812 },
  { w: 430, h: 932 },
];

export function exportar() {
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
export function servir(dir) {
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

export function caminhoChromium() {
  if (process.env.PW_CHROMIUM) return process.env.PW_CHROMIUM;
  if (existsSync('/opt/pw-browsers/chromium')) return '/opt/pw-browsers/chromium';
  return undefined; // o do Playwright
}

// Corre dentro da página: devolve a lista de problemas.
export function verificar({ largura }) {
  const out = [];
  const add = (regra, msg) => out.push(`[${regra}] ${msg}`);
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
  const nosTexto = (el) => [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
  // Com uma folha aberta (modal) que cobre o ecrã todo, o que está por trás fica sob o véu e não se
  // toca: verifica-se só a folha (no web, o Modal vive fora de #root). Um "modal" mais pequeno do
  // que o ecrã não cala nada.
  const cobre = (el) => {
    const R = r(el);
    return R.left <= 0.5 && R.top <= 0.5 && R.right >= innerWidth - 0.5 && R.bottom >= innerHeight - 0.5;
  };
  const modais = [...document.querySelectorAll('[aria-modal="true"]')].filter((el) => visivel(el) && cobre(el));
  const raiz = modais.length ? modais[modais.length - 1] : document.querySelector('#root');
  const todos = [...raiz.querySelectorAll('*')].filter((el) => !(el instanceof SVGElement));
  const textos = todos.filter((el) => nosTexto(el).length && visivel(el));
  const caixaTexto = (el) => {
    const ns = nosTexto(el);
    const rg = document.createRange();
    rg.setStartBefore(ns[0]);
    rg.setEndAfter(ns[ns.length - 1]);
    return rg.getBoundingClientRect();
  };
  const recorta = (cs) => /(hidden|clip)/.test(cs.overflowX) || /(hidden|clip)/.test(cs.overflowY);
  // Parte visível de uma caixa depois dos recortes (overflow hidden) dos antepassados.
  const visivelDe = (el, R) => {
    let V = { left: R.left, right: R.right, top: R.top, bottom: R.bottom };
    for (let e = el.parentElement; e; e = e.parentElement) {
      if (!recorta(getComputedStyle(e))) continue;
      const A = r(e);
      V = { left: Math.max(V.left, A.left), right: Math.min(V.right, A.right), top: Math.max(V.top, A.top), bottom: Math.min(V.bottom, A.bottom) };
    }
    return V;
  };

  // Durante a verificação tudo é "tocável", para elementsFromPoint devolver a pilha pintada inteira.
  const est = document.createElement('style');
  est.textContent = 'html body *, html body svg * { pointer-events: auto !important; }';
  document.head.appendChild(est);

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

  // 1) Ícones centrados na caixa (svg e tinta do desenho, 0,5 px) e à vista.
  let icones = 0;
  raiz.querySelectorAll('[data-testid^="ic-"]').forEach((caixa) => {
    if (caixa instanceof SVGElement || !visivel(caixa)) return;
    const id = caixa.getAttribute('data-testid');
    const svg = caixa.querySelector('svg');
    if (!svg) return add('centro', `Caixa de ícone sem svg: ${id}`);
    icones++;
    const C = r(caixa);
    const cxC = C.left + C.width / 2;
    const cyC = C.top + C.height / 2;
    const S = r(svg);
    const dx = S.left + S.width / 2 - cxC;
    const dy = S.top + S.height / 2 - cyC;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) add('centro', `Ícone fora do centro (dx=${dx.toFixed(2)}, dy=${dy.toFixed(2)}): ${id}`);
    else {
      const formas = [...svg.querySelectorAll('path, circle, rect, line, polyline, polygon, ellipse')].map(r);
      if (formas.length) {
        const tx = (Math.min(...formas.map((f) => f.left)) + Math.max(...formas.map((f) => f.right))) / 2 - cxC;
        const ty = (Math.min(...formas.map((f) => f.top)) + Math.max(...formas.map((f) => f.bottom))) / 2 - cyC;
        if (Math.abs(tx) > 0.5 || Math.abs(ty) > 0.5) add('centro', `Desenho do ícone fora do centro (dx=${tx.toFixed(2)}, dy=${ty.toFixed(2)}): ${id}`);
      }
    }
    // Tapado: em 5 pontos da caixa do svg, o primeiro elemento que não é antepassado do svg tem de ser
    // o próprio svg (um retângulo transparente temporário torna toda a caixa do svg "acertável").
    const ns = 'http://www.w3.org/2000/svg';
    const alvo = document.createElementNS(ns, 'rect');
    const vb = svg.viewBox?.baseVal;
    alvo.setAttribute('x', String(vb?.x ?? 0));
    alvo.setAttribute('y', String(vb?.y ?? 0));
    alvo.setAttribute('width', String(vb?.width || S.width));
    alvo.setAttribute('height', String(vb?.height || S.height));
    alvo.setAttribute('fill', 'transparent');
    svg.appendChild(alvo);
    const pontos = [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
    const tapado = pontos.some(([fx, fy]) => {
      const pilha = document.elementsFromPoint(S.left + S.width * fx, S.top + S.height * fy);
      const topo = pilha.find((e) => !e.contains(svg));
      return topo && !svg.contains(topo);
    });
    alvo.remove();
    if (tapado) add('tapado', `Ícone tapado por outro elemento: ${id}`);
  });
  if (icones === 0 && raiz.querySelector('svg')) {
    add('sem-icones', '0 ícones verificados: há svg na página mas nenhuma caixa "ic-…" (usar BotaoIcone/Cabecalho ou testID ic-…)');
  }

  // 1b) Ícones feitos com letras ou emojis (proibido). Um emoji dentro de uma caixa "av-…" é conteúdo
  //     escolhido pelo casal (o ícone do espaço), não um ícone da interface: conta como "inicial" (1c).
  textos.forEach((el) => {
    const t = el.textContent.trim();
    if (el.closest('[data-testid^="av-"]')) return;
    if (el.children.length === 0 && (/^[+›‹×❤●▮✓✔←→<>]+$/.test(t) || /\p{Extended_Pictographic}/u.test(t))) {
      add('letra-icone', `Ícone feito com texto "${t}": ${nome(el)}`);
    }
  });

  // 1c) Iniciais dos avatares centradas pela tinta da letra (tolerância 1 px).
  raiz.querySelectorAll('[data-testid^="av-"]').forEach((caixa) => {
    if (!visivel(caixa)) return;
    const el = [...caixa.querySelectorAll('*')].concat(caixa).find((e) => nosTexto(e).length);
    if (!el) return;
    const cs = getComputedStyle(el);
    const txt = nosTexto(el).map((n) => n.textContent).join('').trim();
    cx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = cx.measureText(txt);
    const L = caixaTexto(el);
    const base = L.top + m.fontBoundingBoxAscent; // a caixa do texto é a área de conteúdo da letra
    const tinta = {
      left: L.left - m.actualBoundingBoxLeft,
      right: L.left + m.actualBoundingBoxRight,
      top: base - m.actualBoundingBoxAscent,
      bottom: base + m.actualBoundingBoxDescent,
    };
    const C = r(caixa);
    const dx = (tinta.left + tinta.right) / 2 - (C.left + C.width / 2);
    const dy = (tinta.top + tinta.bottom) / 2 - (C.top + C.height / 2);
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      add('inicial', `Inicial fora do centro (dx=${dx.toFixed(2)}, dy=${dy.toFixed(2)}): ${caixa.getAttribute('data-testid')}`);
    }
  });

  // 2) Texto cortado.
  textos.forEach((el) => {
    const cs = getComputedStyle(el);
    const R = r(el);
    const T = caixaTexto(el);
    const clamp = cs.webkitLineClamp && cs.webkitLineClamp !== 'none';
    const nowrap = cs.whiteSpace === 'nowrap' || cs.whiteSpace === 'pre';
    if (recorta(cs) || cs.textOverflow === 'ellipsis' || clamp) {
      // Reticências: largura natural (clone) vs caixa; várias linhas: altura.
      if (clamp || !nowrap) {
        if (el.scrollHeight > el.clientHeight + 1) add('cortado-reticencias', `Texto cortado (linhas a mais): ${nome(el)}`);
      } else {
        const c = el.cloneNode(true);
        Object.assign(c.style, { position: 'absolute', visibility: 'hidden', width: 'max-content', maxWidth: 'none', overflow: 'visible', textOverflow: 'clip', whiteSpace: 'nowrap' });
        el.parentElement.appendChild(c);
        const natural = r(c).width;
        c.remove();
        if (natural > R.width + 0.5) add('cortado-reticencias', `Texto cortado (faltam ${(natural - R.width).toFixed(0)} px): ${nome(el)}`);
      }
    } else {
      // Sem reticências: o texto não pode sair da própria caixa. Na vertical tolera-se só a área de
      // conteúdo da letra que passa da altura de linha (normal quando lineHeight < letra).
      cx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const m = cx.measureText('Hg');
      const areaLetra = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
      const linha = parseFloat(cs.lineHeight) || areaLetra;
      const folga = Math.max(0, (areaLetra - linha) / 2) + 1;
      const largo = nowrap ? T.right > R.right + 0.5 || T.left < R.left - 0.5 : el.scrollWidth > el.clientWidth + 1;
      // Um campo de várias linhas com texto comprido faz scroll por dentro: não está cortado.
      // Só conta se mostrar pelo menos 3 linhas (um campo de uma linha a rolar é texto cortado).
      const rolaPorDentro = el.tagName === 'TEXTAREA' && /(auto|scroll)/.test(cs.overflowY) && !largo && el.clientHeight >= 3 * linha;
      if (!rolaPorDentro && (largo || el.scrollHeight > el.clientHeight + folga)) add('cortado-caixa', `Texto a sair da própria caixa: ${nome(el)}`);
    }
    // Recorte por um antepassado: a caixa do texto (linhas) tem de caber na parte visível.
    const V = visivelDe(el, { left: Math.max(T.left, R.left), right: Math.min(T.right, R.right), top: R.top, bottom: R.bottom });
    const lin = { left: Math.max(T.left, R.left), right: Math.min(T.right, R.right), top: R.top, bottom: R.bottom };
    if (V.left > lin.left + 0.5 || V.right < lin.right - 0.5 || V.top > lin.top + 0.5 || V.bottom < lin.bottom - 0.5) {
      add('cortado-recorte', `Texto cortado por um antepassado com overflow hidden: ${nome(el)}`);
    }
  });

  // 4) Alvos de toque: com papel de botão/ligação, ou com cursor de toque (o mais exterior).
  const SEL_TOQUE = '[role="button"], [role="link"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], a[href], button, input, textarea';
  const tocaveis = new Set([...raiz.querySelectorAll(SEL_TOQUE)].filter(visivel));
  todos.forEach((el) => {
    if (!visivel(el) || getComputedStyle(el).cursor !== 'pointer') return;
    if (el.parentElement && getComputedStyle(el.parentElement).cursor === 'pointer') return;
    if ([...tocaveis].some((t) => t.contains(el) || el.contains(t))) return;
    tocaveis.add(el);
  });
  tocaveis.forEach((el) => {
    const R = r(el);
    if (R.width < 44 - 0.5 || R.height < 44 - 0.5) {
      add('toque', `Alvo de toque pequeno (${R.width.toFixed(0)}×${R.height.toFixed(0)} px${el.getAttribute('role') ? '' : ', sem papel de botão'}): ${nome(el)}`);
    }
  });

  // 3) Sobreposição de texto (parte visível da caixa do texto) e de botões.
  const alvos = [
    ...textos.map((el) => ({ el, R: visivelDe(el, caixaTexto(el)) })),
    ...[...tocaveis].map((el) => ({ el, R: visivelDe(el, r(el)) })),
  ];
  for (let i = 0; i < alvos.length; i++) {
    for (let j = i + 1; j < alvos.length; j++) {
      const a = alvos[i];
      const b = alvos[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.R.right, b.R.right) - Math.max(a.R.left, b.R.left);
      const h = Math.min(a.R.bottom, b.R.bottom) - Math.max(a.R.top, b.R.top);
      if (w > 1 && h > 1) add('sobreposicao', `Sobreposição: ${nome(a.el)} × ${nome(b.el)}`);
    }
  }

  // 5) Margens: o conteúdo direto do ecrã fica a 16 px de cada borda.
  document.querySelectorAll('[data-testid="ecra"]').forEach((ecra) => {
    [...ecra.children].forEach((ch) => {
      if (!visivel(ch) || ch.getAttribute('data-testid')?.startsWith('sangra')) return;
      const R = r(ch);
      if (Math.abs(R.left - 16) > 0.5) add('margem', `Margem esquerda ${R.left.toFixed(1)} px (devia ser 16): ${nome(ch)}`);
      if (Math.abs(largura - R.right - 16) > 0.5) add('margem', `Margem direita ${(largura - R.right).toFixed(1)} px (devia ser 16): ${nome(ch)}`);
    });
  });
  if (document.documentElement.scrollWidth > largura + 0.5) {
    add('scroll-horizontal', `Scroll horizontal (${document.documentElement.scrollWidth} px > ${largura} px)`);
  }

  // 6) Contraste: o que está pintado por baixo do texto (elementsFromPoint, de cima para baixo).
  textos.forEach((el) => {
    let opac = 1;
    for (let e = el; e; e = e.parentElement) opac *= Number(getComputedStyle(e).opacity);
    if (opac < 1 && el.closest('[aria-disabled="true"]')) return; // botões desativados (WCAG não exige)
    const T = caixaTexto(el);
    const pilha = document.elementsFromPoint(T.left + T.width / 2, T.top + T.height / 2);
    const i = pilha.findIndex((e) => e === el || el.contains(e));
    const abaixo = i >= 0 ? pilha.slice(i + 1).filter((e) => !el.contains(e)) : [];
    if (i < 0) for (let e = el.parentElement; e; e = e.parentElement) abaixo.push(e);
    const camadas = [];
    let fundos = null;
    let gradiente = false;
    for (const e of abaixo) {
      if (e instanceof SVGElement) continue;
      const cs = getComputedStyle(e);
      // A imagem de fundo (gradiente) fica por cima da cor de fundo do mesmo elemento.
      if (cs.backgroundImage && cs.backgroundImage.includes('gradient')) {
        const cores = cs.backgroundImage.match(/rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}|color\([^)]*\)/g) || [];
        if (cores.length) {
          fundos = cores.map(rgba);
          gradiente = true;
          break;
        }
      }
      const b = rgba(cs.backgroundColor);
      if (b[3] > 0) camadas.push(b);
      if (b[3] >= 1) break;
    }
    if (!fundos) fundos = [[255, 255, 255, 1]];
    // Compõe as camadas semitransparentes (de baixo para cima) por cima de cada fundo base.
    fundos = fundos.map((f) => camadas.reduceRight((acc, c) => sobre(c, acc), sobre(f, [255, 255, 255, 1])));
    const t = rgba(getComputedStyle(el).color);
    t[3] *= opac;
    const min = Math.min(...fundos.map((f) => razao(sobre(t, f), f)));
    if (min < 4.5) add(gradiente ? 'contraste-gradiente' : 'contraste', `Contraste ${min.toFixed(2)} < 4,5${gradiente ? ' (pior ponto do gradiente)' : ''}: ${nome(el)}`);
  });

  est.remove();
  return [...new Set(out)];
}

/** Nome dos ficheiros de uma rota: /dev/ecra?nome=entrar&estado=erro → dev_ecra_entrar-erro. */
export function nomeDaRota(rota) {
  const [caminho, query] = rota.split('?');
  const nome = caminho.replace(/^\//, '').replace(/\//g, '_') || 'inicio';
  return query ? `${nome}_${[...new URLSearchParams(query).values()].join('-')}` : nome;
}

/** Abre uma rota e devolve os problemas (e tira screenshot se `ficheiro` vier). */
export async function verificarRota(browser, base, { rota, tema, modo, tela, defeito = false, ficheiro }) {
  // "Reduzir movimento": as folhas aparecem já no sítio, sem esperar pela animação.
  const ctx = await browser.newContext({ viewport: { width: tela.w, height: tela.h }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  // O tema também vai pelo armazenamento, para as rotas que não leem ?tema=.
  await ctx.addInitScript(([id, m]) => localStorage.setItem('tema.v1', JSON.stringify({ id, modo: m, personalizados: [] })), [tema, modo]);
  const pagina = await ctx.newPage();
  const erros = [];
  pagina.on('pageerror', (e) => erros.push(e.message));
  const q = new URLSearchParams({ tema, modo });
  if (defeito) q.set('defeito', 'todos');
  const problemas = [];
  try {
    // A rota pode já trazer parâmetros (/dev/ecra?nome=…&estado=…).
    await pagina.goto(`${base}${rota}${rota.includes('?') ? '&' : '?'}${q}`, { waitUntil: 'networkidle' });
    await pagina.waitForSelector('[data-testid="ecra"]', { timeout: 20000 });
    await pagina.evaluate(() => document.fonts.ready);
    // Estica a janela até caber o conteúdo todo, para verificar e fotografar tudo.
    const extra = await pagina.evaluate(() => {
      for (let e = document.querySelector('[data-testid="ecra"]'); e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight) return e.scrollHeight - e.clientHeight;
      }
      return 0;
    });
    if (extra > 0) await pagina.setViewportSize({ width: tela.w, height: tela.h + extra });
    await pagina.waitForTimeout(150);
    problemas.push(...(await pagina.evaluate(verificar, { largura: tela.w })));
    for (const e of erros) problemas.push(`[erro-pagina] ${e}`);
    if (ficheiro) await pagina.screenshot({ path: ficheiro, fullPage: true });
  } catch (e) {
    problemas.push(`[nao-abriu] Não abriu (o ecrã tem de usar <Ecra>): ${e.message.split('\n')[0]}`);
  }
  await ctx.close();
  return problemas;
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
            const nomeRota = nomeDaRota(rota);
            const lista = await verificarRota(browser, base, {
              rota,
              tema,
              modo,
              tela,
              defeito: DEFEITO && rota === '/dev/catalogo',
              ficheiro: path.join(SAIDA_SHOTS, `${nomeRota}-${tema}-${modo}-${tela.w}.png`),
            });
            for (const p of lista) problemas.push(`[${rota} ${tema} ${modo} ${tela.w}×${tela.h}] ${p}`);
            paginas++;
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

// Só corre quando chamado diretamente (scripts/visual.test.mjs importa as funções).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(2);
  });
}
