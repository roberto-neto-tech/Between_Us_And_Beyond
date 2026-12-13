// Screenshots para as lojas, tirados à app em modo demonstração (casal fictício, sem rede).
//
// Uso: npm run store:shots                 → exporta a web com EXPO_PUBLIC_DEMO=1 e tira os 10 PNGs
//      npm run store:shots -- --sem-export → reutiliza o último export (mobile/dist)
//
// Sai em store/out/ (fora do git): 5 ecrãs × 2 aparelhos, tema por defeito (Linho & Coral), claro.
//   iphone-69-…  1320×2868 (iPhone de 6,9"; 440×956 a 3×)
//   android-…    1080×1920 (360×640 a 3×)
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { servir } from '../mobile/scripts/visual.mjs';
import { MOBILE, SAIDA, abrirChromium } from './comum.mjs';

const WEB = path.join(MOBILE, 'dist');
const ESCALA = 3;
const APARELHOS = [
  { nome: 'iphone-69', w: 440, h: 956 },
  { nome: 'android', w: 360, h: 640 },
];
/** O que a Rita está a escrever no ecrã "Escrever". */
const TEXTO_ESCREVER = 'Esperaste por mim à porta do trabalho, com o guarda-chuva aberto.';

function exportar() {
  console.log('A exportar a versão web (EXPO_PUBLIC_DEMO=1)…');
  rmSync(WEB, { recursive: true, force: true });
  const r = spawnSync('npx', ['expo', 'export', '-p', 'web'], {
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
      await page.getByText('Rita', { exact: false }).first().waitFor();
    },
  },
];

async function main() {
  if (!process.argv.includes('--sem-export') || !existsSync(path.join(WEB, 'index.html'))) exportar();
  mkdirSync(SAIDA, { recursive: true });
  // Só os screenshots anteriores: a folha do ícone (store/icones.mjs) fica.
  for (const f of readdirSync(SAIDA)) if (APARELHOS.some((ap) => f.startsWith(`${ap.nome}-`))) rmSync(path.join(SAIDA, f));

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
      const erros = [];
      page.on('pageerror', (e) => erros.push(String(e)));
      for (const ecra of ECRAS) {
        await ecra.abrir(page, base);
        await pronto(page);
        const ficheiro = path.join(SAIDA, `${ap.nome}-${ecra.nome}.png`);
        await page.screenshot({ path: ficheiro });
        console.log(`${path.relative(process.cwd(), ficheiro)}  ${ap.w * ESCALA}×${ap.h * ESCALA}`);
      }
      await ctx.close();
      if (erros.length) throw new Error(`Erros na página (${ap.nome}):\n${erros.join('\n')}`);
    }
  } finally {
    await browser.close();
    srv.close();
  }
  const n = readdirSync(SAIDA).filter((f) => APARELHOS.some((ap) => f.startsWith(`${ap.nome}-`))).length;
  console.log(`${n} screenshots em store/out/.`);
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
