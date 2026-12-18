// Gera os ícones da app a partir de store/icone/icone.svg e a folha para escolher (store/out/icone-proposta.png).
//
// Uso: npm run store:icones
//
// Escreve em mobile/assets/ (os nomes que mobile/app.json usa):
//   icon.png                     1024×1024, fundo linho + marca coral (iOS e lojas)
//   android-icon-foreground.png  1024×1024, só a marca, reduzida para caber na zona segura (66%)
//   android-icon-background.png  1024×1024, só o fundo
//   android-icon-monochrome.png  1024×1024, a marca numa só cor (ícones temáticos do Android)
//   splash-icon.png              1024×1024, só a marca (ecrã de arranque)
//   notification-icon.png        96×96, a marca a branco em fundo transparente (avisos no Android)
//   favicon.png                  48×48
// Para mudar o ícone: editar icone.svg (ou copiar uma alternativa para cima dele) e correr outra vez.
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { MOBILE, RAIZ, SAIDA, abrirChromium } from './comum.mjs';

const FONTE = path.join(RAIZ, 'store', 'icone');
const ASSETS = path.join(MOBILE, 'assets');
const ler = (nome) => readFileSync(path.join(FONTE, nome), 'utf8').replace(/<!--[\s\S]*?-->/g, '');

/** A marca no primeiro plano do Android, em relação ao ícone normal: fica a 26% do centro, dentro dos 33% da zona segura. */
const ESCALA_ANDROID = 0.85;

const browser = await abrirChromium();
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });

  /** Desenha o SVG a `lado` px. modo: inteiro | fundo | marca (sem fundo) | mono (marca numa cor só, `cor`). */
  async function desenhar(svg, ficheiro, { lado = 1024, modo = 'inteiro', escala = 1, cor = '#000000' } = {}) {
    await page.setViewportSize({ width: lado, height: lado });
    await page.setContent(`<body style="margin:0;background:transparent">${svg}</body>`);
    await page.evaluate(
      ({ lado, modo, escala, cor }) => {
        const el = document.querySelector('svg');
        el.setAttribute('width', lado);
        el.setAttribute('height', lado);
        el.style.display = 'block';
        if (modo === 'fundo') el.querySelector('#palco').remove();
        if (modo === 'marca' || modo === 'mono') el.querySelector('#fundo').remove();
        if (modo === 'mono') {
          for (const x of el.querySelectorAll('#marca, #marca *')) {
            for (const a of ['stroke', 'fill']) if (x.hasAttribute(a) && x.getAttribute(a) !== 'none') x.setAttribute(a, cor);
          }
        }
        el.querySelector('#palco')?.setAttribute('transform', `translate(512 512) scale(${escala}) translate(-512 -512)`);
      },
      { lado, modo, escala, cor },
    );
    await page.screenshot({ path: ficheiro, omitBackground: true });
    console.log(path.relative(RAIZ, ficheiro));
  }

  const icone = ler('icone.svg');
  await desenhar(icone, path.join(ASSETS, 'icon.png'));
  await desenhar(icone, path.join(ASSETS, 'android-icon-foreground.png'), { modo: 'marca', escala: ESCALA_ANDROID });
  await desenhar(icone, path.join(ASSETS, 'android-icon-background.png'), { modo: 'fundo' });
  await desenhar(icone, path.join(ASSETS, 'android-icon-monochrome.png'), { modo: 'mono', escala: ESCALA_ANDROID });
  await desenhar(icone, path.join(ASSETS, 'splash-icon.png'), { modo: 'marca' });
  await desenhar(icone, path.join(ASSETS, 'notification-icon.png'), { lado: 96, modo: 'mono', cor: '#FFFFFF', escala: 1.6 });
  await desenhar(icone, path.join(ASSETS, 'favicon.png'), { lado: 48 });

  // --- Folha para o Roberto e a Marina escolherem ---
  const variantes = [
    { nome: 'Proposta', nota: 'Dois caminhos que se encontram em baixo e desenham um coração.', svg: icone, tamanhos: [1024, 180, 96, 48] },
    { nome: 'Alternativa B', nota: 'O mesmo desenho a duas cores: um caminho de cada um.', svg: ler('alternativa-b.svg'), tamanhos: [512, 180, 96, 48] },
    { nome: 'Alternativa C', nota: 'Os dois caminhos vêm de baixo, cruzam-se e fecham o coração.', svg: ler('alternativa-c.svg'), tamanhos: [512, 180, 96, 48] },
  ];
  // Cantos como os do iPhone (o sistema é que os corta; aqui é só para ver como fica).
  const um = (svg, lado) =>
    `<div class="i"><div style="width:${lado}px;height:${lado}px;border-radius:${lado * 0.2237}px;overflow:hidden">${svg.replace('<svg ', `<svg width="${lado}" height="${lado}" style="display:block" `)}</div><span>${lado} px</span></div>`;
  const faixa = (v, escuro) => `<div class="faixa ${escuro ? 'escuro' : 'claro'}">${v.tamanhos.map((t) => um(v.svg, t)).join('')}</div>`;
  const html = `<style>
      body { margin: 0; padding: 48px; width: 1640px; background: #EDEAE6; font: 16px system-ui, sans-serif; color: #1D1B19; }
      h1 { font-size: 34px; margin: 0 0 8px; } h2 { font-size: 26px; margin: 56px 0 4px; } p { margin: 0 0 20px; color: #5B544E; font-size: 18px; }
      .faixa { display: flex; align-items: flex-end; gap: 56px; padding: 48px; border-radius: 24px; margin-bottom: 16px; }
      .claro { background: #FFFFFF; } .escuro { background: #1D1B19; color: #FFFFFF; }
      .i { display: flex; flex-direction: column; align-items: center; gap: 12px; } .i span { font-size: 14px; opacity: 0.7; }
    </style>
    <h1>Ícone da app: proposta para escolherem</h1>
    <p>Fundo linho, marca coral (tema Linho &amp; Coral). Cada faixa mostra o ícone em fundo claro e em fundo escuro, do maior ao mais pequeno (48 px).</p>
    ${variantes.map((v) => `<h2>${v.nome}</h2><p>${v.nota}</p>${faixa(v, false)}${faixa(v, true)}`).join('')}`;
  mkdirSync(SAIDA, { recursive: true });
  await page.setViewportSize({ width: 1736, height: 1000 });
  await page.setContent(html);
  const folha = path.join(SAIDA, 'icone-proposta.png');
  await page.screenshot({ path: folha, fullPage: true });
  console.log(path.relative(RAIZ, folha));
} finally {
  await browser.close();
}
