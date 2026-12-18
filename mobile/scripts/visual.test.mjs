// Testa o próprio verificador visual: `npm run visual:teste` (node --test).
// 1) Páginas HTML mínimas: casos que o catálogo não consegue mostrar (sem caixas ic-, toque sem papel).
// 2) Catálogo exportado com ?defeito=todos: tem de dar exatamente as regras de REGRAS_DEFEITO;
//    sem defeitos, nenhuma.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { chromium } from 'playwright-core';
import { REGRAS_DEFEITO, SAIDA_WEB, caminhoChromium, exportar, nomeDaRota, servir, verificar, verificarRota } from './visual.mjs';

const regras = (lista) => [...new Set(lista.map((p) => p.match(/^\[([a-z-]+)\]/)?.[1] ?? p))].sort();

let browser;
before(async () => {
  browser = await chromium.launch({ executablePath: caminhoChromium() });
});
after(async () => {
  await browser?.close();
});

async function emHtml(corpo) {
  const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
  await p.setContent(`<body style="margin:0;background:#fff;font:15px sans-serif"><div id="root"><div data-testid="ecra" style="padding:0 16px"><div>${corpo}</div></div></div></body>`);
  const r = await p.evaluate(verificar, { largura: 375 });
  await p.close();
  return r;
}

describe('nomeDaRota', () => {
  it('rotas com e sem parâmetros', () => {
    assert.equal(nomeDaRota('/dev/catalogo'), 'dev_catalogo');
    assert.equal(nomeDaRota('/dev/ecra?nome=entrar&estado=erro'), 'dev_ecra_entrar-erro');
    assert.equal(nomeDaRota('/'), 'inicio');
  });
});

describe('verificador em HTML mínimo', () => {
  it('svg em caixas sem testID ic- → sem-icones', async () => {
    const r = await emHtml('<div style="width:40px;height:40px;display:flex;align-items:center;justify-content:center;background:#eee"><svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="#000"/></svg></div>');
    assert.deepEqual(regras(r), ['sem-icones']);
  });

  it('elemento com cursor de toque e sem papel → toque', async () => {
    const r = await emHtml('<div><div onclick="1" style="cursor:pointer;width:30px;height:30px;background:#333"></div></div>');
    assert.deepEqual(regras(r), ['toque']);
  });

  it('título de 3 linhas num botão de 48 → cortado-recorte', async () => {
    const r = await emHtml('<div role="button" style="height:48px;width:200px;overflow:hidden;background:#000;display:flex;align-items:center"><div style="color:#fff">Um título muito comprido que ocupa três linhas neste botão estreito</div></div>');
    assert.deepEqual(regras(r), ['cortado-recorte']);
  });

  it('campo de várias linhas com texto comprido faz scroll por dentro → nada; um div cortado → cortado-caixa', async () => {
    const longo = 'texto comprido '.repeat(60);
    const campo = await emHtml(`<textarea style="width:300px;height:80px;overflow:auto;font:15px sans-serif;border:1px solid #888">${longo}</textarea>`);
    assert.deepEqual(regras(campo), []);
    const div = await emHtml(`<div style="width:300px;height:80px;font:15px sans-serif">${longo}</div>`);
    assert.deepEqual(regras(div), ['cortado-caixa']);
    // Um textarea de 20 px (menos de 3 linhas) a rolar continua a ser texto cortado.
    const baixo = await emHtml(`<textarea style="width:300px;height:20px;overflow:auto;font:15px sans-serif;line-height:20px;border:1px solid #888;padding:0">${longo}</textarea>`);
    // (também é um alvo de toque pequeno; aqui interessa o corte)
    assert.ok(regras(baixo).includes('cortado-caixa'));
  });

  it('ícone sem tinta no centro, por cima de um gradiente posicionado → nada', async () => {
    const r = await emHtml(`<div data-testid="ic-x" style="position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center">
      <div style="position:absolute;inset:0;background-image:linear-gradient(135deg,#8655F6,#E2177B)"></div>
      <svg style="position:relative" width="22" height="22" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="#fff"/><path d="M8 11V7a4 4 0 0 1 8 0v4" fill="none" stroke="#fff"/></svg></div>`);
    assert.deepEqual(regras(r), []);
  });
});

describe('emojis', () => {
  it('emoji solto → letra-icone; emoji de conteúdo centrado numa caixa av- → nada', async () => {
    const solto = await emHtml('<div style="font:24px sans-serif">🍷</div>');
    assert.deepEqual(regras(solto), ['letra-icone']);
    const conteudo = await emHtml('<div data-testid="av-espaco" style="width:72px;height:72px;display:flex;align-items:center;justify-content:center;background:#F6C453"><div style="font-size:40px;line-height:50px">🍷</div></div>');
    assert.deepEqual(regras(conteudo), []);
  });
});

describe('folha aberta (aria-modal)', () => {
  it('só a folha é verificada: o que está sob o véu não conta (ícone tapado, toque pequeno)', async () => {
    const r = await emHtml(`<div data-testid="ic-atras" style="width:40px;height:40px;display:flex;align-items:center;justify-content:center"><svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="#000"/></svg></div>
      <div role="button" style="width:30px;height:30px;background:#333"></div>
      <div aria-modal="true" style="position:fixed;inset:0;display:flex;flex-direction:column;justify-content:flex-end">
        <div style="position:absolute;inset:0;background:rgba(0,0,0,.4)"></div>
        <div style="position:relative;background:#fff;padding:16px"><div role="button" aria-label="Sim" style="width:30px;height:30px;background:#333"></div></div>
      </div>`);
    assert.deepEqual(regras(r), ['toque']);
    assert.equal(r.length, 1, r.join('\n'));
    assert.match(r[0], /"Sim"/);
  });

  it('um aria-modal que não cobre o ecrã não cala o resto da página', async () => {
    const r = await emHtml(`<div role="button" aria-label="Atrás" style="width:30px;height:30px;background:#333"></div>
      <div aria-modal="true" style="position:fixed;left:0;right:0;bottom:0;height:200px;background:#fff">
        <div role="button" aria-label="Sim" style="width:30px;height:30px;background:#333"></div>
      </div>`);
    assert.deepEqual(regras(r), ['toque']);
    assert.equal(r.length, 2, r.join('\n'));
  });
});

describe('catálogo exportado', () => {
  let srv;
  let base;
  before(async () => {
    if (!existsSync(path.join(SAIDA_WEB, 'index.html')) || process.env.VISUAL_EXPORTAR === '1') exportar();
    srv = await servir(SAIDA_WEB);
    base = `http://127.0.0.1:${srv.address().port}`;
  });
  after(() => srv?.close());

  const tela = { w: 375, h: 812 };
  for (const tema of ['linho', 'lilas']) {
    it(`${tema}: ?defeito=todos dá exatamente uma regra por defeito`, async () => {
      const r = await verificarRota(browser, base, { rota: '/dev/catalogo', tema, modo: 'claro', tela, defeito: true });
      assert.deepEqual(regras(r), [...REGRAS_DEFEITO].sort(), r.join('\n'));
      // toque: com e sem papel de botão; margem: dos dois lados
      assert.equal(r.filter((p) => p.startsWith('[toque]')).length, 2, r.join('\n'));
      assert.equal(r.filter((p) => p.startsWith('[margem]')).length, 2, r.join('\n'));
    });
    it(`${tema}: sem defeitos não há problemas`, async () => {
      const r = await verificarRota(browser, base, { rota: '/dev/catalogo', tema, modo: 'escuro', tela });
      assert.deepEqual(r, []);
    });
  }
});
