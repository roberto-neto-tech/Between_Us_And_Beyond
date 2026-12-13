// Screenshots para as lojas, tirados à app em modo demonstração (casal fictício, sem rede).
//
// Uso: npm run store:shots                 → exporta a web com EXPO_PUBLIC_DEMO=1 e tira os 10 PNGs
//      npm run store:shots -- --sem-export → reutiliza o último export de demonstração (store/out/web)
//
// Sai em store/out/ (fora do git): 5 ecrãs × 2 aparelhos, tema por defeito (Linho & Coral), claro.
//   iphone-69-…  1320×2868 (iPhone de 6,9"; 440×956 a 3×; área segura 62 em cima, 34 em baixo)
//   android-…    1080×1920 (360×640 a 3×; barra de estado de 24)
//
// Para ficarem como num telemóvel: a área segura é dada ao navegador (env(safe-area-inset-*), que a
// app lê na demonstração) e por cima desenha-se uma barra de estado neutra (9:41, rede, bateria).
// Um cartão que ficasse cortado pela barra de separadores é escondido (o screenshot acaba num cartão
// inteiro); se mesmo assim algum bloco ficar cortado, o programa falha em vez de gravar o PNG.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { servir } from '../mobile/scripts/visual.mjs';
import { MOBILE, SAIDA, abrirChromium } from './comum.mjs';

// Pasta só deste programa: `--sem-export` nunca apanha um export sem demonstração (ex.: mobile/dist).
const WEB = path.join(SAIDA, 'web');
const ESCALA = 3;
const APARELHOS = [
  { nome: 'iphone-69', w: 440, h: 956, cima: 62, baixo: 34, barra: 'iphone' },
  { nome: 'android', w: 360, h: 640, cima: 24, baixo: 0, barra: 'android' },
];
/** Cores do tema por defeito, claro (mobile/src/temas/predefinidos.ts): só para a barra de estado. */
const TINTA = '#1D1B19';
/** O que a Rita está a escrever no ecrã "Escrever". */
const TEXTO_ESCREVER = 'Esperaste por mim à porta do trabalho, com o guarda-chuva aberto.';

function exportar() {
  console.log('A exportar a versão web (EXPO_PUBLIC_DEMO=1)…');
  rmSync(WEB, { recursive: true, force: true });
  const r = spawnSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', WEB], {
    cwd: MOBILE,
    // Sem EXPO_PUBLIC_CATALOGO: é a app como vai para as lojas, só com os dados da demonstração.
    env: { ...process.env, EXPO_PUBLIC_DEMO: '1', EXPO_PUBLIC_CATALOGO: '', CI: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });
  if (r.status !== 0) {
    console.error(r.stdout, r.stderr);
    console.error('O export da web falhou. Corrige o erro acima e volta a correr.');
    process.exit(2);
  }
}

/** Espera pelas letras, pelas fotos e pelo fim das animações antes de fotografar. */
async function pronto(page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => (img.complete ? null : img.decode().catch(() => null))));
  });
  const partidas = await page.evaluate(() => [...document.images].filter((img) => img.naturalWidth === 0).map((img) => img.src));
  if (partidas.length) throw new Error(`Fotos que não carregaram: ${partidas.join(', ')}`);
  // As letras carregam quando são precisas: nenhuma pode ter falhado nem estar a meio.
  const letras = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'error' || f.status === 'loading').map((f) => f.family));
  if (letras.length) throw new Error(`Letras que não carregaram: ${letras.join(', ')}`);
  // Folhas a subir, desfoque e transições entre ecrãs.
  await page.waitForTimeout(700);
}

// --- Corre dentro da página ---

/**
 * Blocos do ecrã que está à frente: os filhos diretos de cada `testID="ecra"` (cabeçalho, cartões,
 * títulos de mês…) e o limite de baixo (o cimo da barra de separadores, ou o fundo do ecrã).
 * `acao`: 'aparar' esconde os blocos que passam do limite (e um título de mês que fique sem cartão);
 * 'verificar' devolve os que ainda estão cortados; 'repor' volta a mostrar tudo.
 */
function blocos({ acao, areaCima }) {
  const MARCA = 'data-escondido-para-screenshot';
  if (acao === 'repor') {
    for (const el of document.querySelectorAll(`[${MARCA}]`)) {
      el.style.visibility = '';
      el.removeAttribute(MARCA);
    }
    return [];
  }
  const visivel = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    }
    return true;
  };
  const nome = (el) => `${el.getAttribute('data-testid') ?? el.tagName.toLowerCase()} "${(el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)}"`;
  const cortados = [];

  // Com uma folha aberta, o que conta é a folha: tem de caber inteira no ecrã.
  const folhas = [...document.querySelectorAll('[aria-modal="true"]')].filter(visivel);
  if (folhas.length) {
    if (acao === 'verificar') {
      const folha = folhas[folhas.length - 1];
      for (const el of folha.querySelectorAll('[data-testid], [role="button"], textarea, input')) {
        if (!visivel(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.bottom > innerHeight + 0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.left < -0.5) cortados.push(nome(el));
      }
    }
    return cortados;
  }

  // O ecrã da frente é o último no documento (os de trás ficam escondidos ou fora do ecrã).
  const barras = [...document.querySelectorAll('[data-testid="barra-tabs"]')].filter(visivel);
  const limite = barras.length ? barras[barras.length - 1].getBoundingClientRect().top : innerHeight;
  const lista = [...document.querySelectorAll('[data-testid="ecra"]')]
    .filter(visivel)
    .flatMap((ecra) => [...ecra.children].map((el) => ({ el, ecra })))
    .filter(({ el }) => visivel(el))
    .map((b) => ({ ...b, r: b.el.getBoundingClientRect() }))
    .filter(({ r }) => r.right > 0 && r.left < innerWidth)
    .sort((a, b) => a.r.top - b.r.top);

  if (acao === 'aparar') {
    const esconder = (el) => {
      el.style.visibility = 'hidden';
      el.setAttribute(MARCA, '');
    };
    const titulo = ({ el, ecra }) => ecra.children.length === 1 && el.getAttribute('role') === 'heading';
    let ultimo = null;
    for (const b of lista) {
      if (b.r.bottom > limite + 0.5) esconder(b.el);
      else ultimo = b;
    }
    // Um título de mês sem nenhum cartão por baixo não fica sozinho no fim.
    if (ultimo && titulo(ultimo) && lista.indexOf(ultimo) < lista.length - 1) esconder(ultimo.el);
    return [];
  }

  for (const { el, r } of lista) {
    if (r.top < limite - 0.5 && r.bottom > limite + 0.5) cortados.push(`${nome(el)} (acaba em ${Math.round(r.bottom)}, o limite é ${Math.round(limite)})`);
    if (r.bottom > areaCima && r.top < areaCima - 0.5) cortados.push(`${nome(el)} (começa por baixo da barra de estado)`);
  }
  return cortados;
}

/** Barra de estado neutra por cima da área segura de cima: sem fundo (vê-se o do ecrã), tinta do texto. */
function barraDeEstado({ tipo, altura, tinta }) {
  document.getElementById('barra-de-estado')?.remove();
  const iphone = tipo === 'iphone';
  const b = document.createElement('div');
  b.id = 'barra-de-estado';
  // No iPhone a hora e os ícones ficam centrados em cada lado da "ilha"; no Android, encostados às margens.
  const lado = iphone ? 'width:38%;justify-content:center' : '';
  b.style.cssText = `position:fixed;left:0;top:0;width:100%;height:${altura}px;z-index:2147483647;pointer-events:none;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;padding:${iphone ? '6px 0 0' : '0 16px'};color:${tinta};font-family:PlusJakartaSans_700Bold,system-ui,sans-serif;font-weight:700;font-size:${iphone ? 17 : 13}px;line-height:1;letter-spacing:${iphone ? '-0.2px' : '0'}`;
  const h = iphone ? 13 : 11;
  const rede = `<svg width="${h * 1.4}" height="${h}" viewBox="0 0 18 13" fill="${tinta}"><rect x="0" y="9" width="3" height="4" rx="1"/><rect x="5" y="6" width="3" height="7" rx="1"/><rect x="10" y="3" width="3" height="10" rx="1"/><rect x="15" y="0" width="3" height="13" rx="1"/></svg>`;
  const wifi = `<svg width="${h * 1.3}" height="${h}" viewBox="0 0 17 13" fill="none" stroke="${tinta}" stroke-width="2" stroke-linecap="round"><path d="M1.5 4.6a10 10 0 0 1 14 0"/><path d="M4.3 7.6a6 6 0 0 1 8.4 0"/><circle cx="8.5" cy="11" r="1.2" fill="${tinta}" stroke="none"/></svg>`;
  const bateria = `<svg width="${h * 2.1}" height="${h}" viewBox="0 0 27 13" fill="none"><rect x="0.5" y="0.5" width="23" height="12" rx="3.5" stroke="${tinta}" opacity="0.45"/><rect x="2" y="2" width="20" height="9" rx="2" fill="${tinta}"/><rect x="25" y="4" width="2" height="5" rx="1" fill="${tinta}" opacity="0.45"/></svg>`;
  b.innerHTML = `<div style="display:flex;align-items:center;${lado}">9:41</div><div style="display:flex;align-items:center;gap:${iphone ? 6 : 5}px;${lado}">${rede}${wifi}${bateria}</div>`;
  document.body.appendChild(b);
}

// Cada ecrã: prepara a página e devolve quando estiver pronta a fotografar.
const ECRAS = [
  {
    nome: '01-diario',
    async abrir(page, base) {
      await page.goto(`${base}/diario`);
      await page.getByTestId('bloco-desfocado').first().waitFor();
    },
  },
  {
    nome: '02-escrever',
    async abrir(page) {
      await page.locator('[data-testid^="acao-"]').first().click();
      const campo = page.locator('textarea').first();
      await campo.waitFor();
      await campo.fill(TEXTO_ESCREVER);
    },
  },
  {
    nome: '03-momentos',
    async abrir(page, base) {
      await page.goto(`${base}/momentos`);
      await page.getByTestId('momento-demo-1').waitFor();
    },
  },
  {
    // O primeiro momento é do Tiago: o detalhe mostra a história, sem "Apagar momento".
    nome: '04-momento',
    async abrir(page) {
      await page.getByTestId('momento-demo-1').click();
      await page.getByTestId('galeria').waitFor();
    },
  },
  {
    nome: '05-nos',
    async abrir(page, base) {
      await page.goto(`${base}/nos`);
      await page.getByTestId('nos-dias').waitFor();
    },
  },
];

async function main() {
  if (!process.argv.includes('--sem-export') || !existsSync(path.join(WEB, 'index.html'))) exportar();
  mkdirSync(SAIDA, { recursive: true });
  // Só os screenshots anteriores: a folha do ícone (store/icones.mjs) fica.
  const meu = (f) => f.endsWith('.png') && APARELHOS.some((ap) => f.startsWith(`${ap.nome}-`));
  for (const f of readdirSync(SAIDA)) if (meu(f)) rmSync(path.join(SAIDA, f));

  const srv = await servir(WEB);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await abrirChromium();
  try {
    for (const ap of APARELHOS) {
      const ctx = await browser.newContext({
        viewport: { width: ap.w, height: ap.h },
        deviceScaleFactor: ESCALA,
        colorScheme: 'light',
        locale: 'pt-PT',
        timezoneId: 'Europe/Lisbon',
      });
      const page = await ctx.newPage();
      // A área segura do aparelho, pelo próprio navegador: a app lê-a com env(safe-area-inset-*).
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: ap.cima, topMax: ap.cima, bottom: ap.baixo, bottomMax: ap.baixo } });
      const erros = [];
      page.on('pageerror', (e) => erros.push(`erro: ${e}`));
      page.on('console', (m) => {
        if (m.type() === 'error') erros.push(`consola: ${m.text()}`);
      });
      page.on('requestfailed', (r) => erros.push(`pedido falhado: ${r.url()} (${r.failure()?.errorText ?? '?'})`));
      page.on('response', (r) => {
        if (r.status() >= 400) erros.push(`pedido falhado: ${r.url()} (${r.status()})`);
      });

      for (const ecra of ECRAS) {
        const quem = `${ap.nome}-${ecra.nome}`;
        await ecra.abrir(page, base);
        await pronto(page);
        const area = await page.evaluate(() => {
          const d = document.createElement('div');
          d.style.cssText = 'position:fixed;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
          document.body.appendChild(d);
          const cs = getComputedStyle(d);
          const r = [parseInt(cs.paddingTop, 10), parseInt(cs.paddingBottom, 10)];
          d.remove();
          return r;
        });
        if (area[0] !== ap.cima || area[1] !== ap.baixo) throw new Error(`${quem}: a área segura não ficou aplicada (${area.join('/')}, esperava ${ap.cima}/${ap.baixo}).`);

        await page.evaluate(blocos, { acao: 'aparar', areaCima: ap.cima });
        await page.evaluate(barraDeEstado, { tipo: ap.barra, altura: ap.cima, tinta: TINTA });
        // Tudo verificado antes de gravar: com um problema, não fica nenhum PNG mau em store/out/.
        const cortados = await page.evaluate(blocos, { acao: 'verificar', areaCima: ap.cima });
        if (cortados.length) throw new Error(`${quem}: há blocos cortados:\n  ${cortados.join('\n  ')}`);
        if (erros.length) throw new Error(`${quem}: erros na página:\n  ${erros.join('\n  ')}`);

        const ficheiro = path.join(SAIDA, `${quem}.png`);
        await page.screenshot({ path: ficheiro });
        await page.evaluate(blocos, { acao: 'repor', areaCima: ap.cima });
        console.log(`${path.relative(process.cwd(), ficheiro)}  ${ap.w * ESCALA}×${ap.h * ESCALA}`);
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
    srv.close();
  }
  console.log(`${readdirSync(SAIDA).filter(meu).length} screenshots em store/out/.`);
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
