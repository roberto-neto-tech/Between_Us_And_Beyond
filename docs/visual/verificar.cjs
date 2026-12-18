// Verificação automática de alinhamentos das maquetas (e modelo para os ecrãs da app).
// Uso: node docs/visual/verificar.cjs  → lista problemas; sai com código 1 se houver algum.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1560, height: 900 } });
  await p.goto('file://' + path.resolve(__dirname, 'direcoes.html'));
  await p.evaluate(() => document.fonts.ready);
  const problemas = await p.evaluate(() => {
    const out = [];
    const nome = (el) => {
      const ph = el.closest('.phone'); const sec = el.closest('section');
      const cap = ph ? ph.parentElement.querySelector('.cap')?.textContent : '';
      return `${sec?.querySelector('h2')?.textContent || ''} · ${cap} · ${el.className?.baseVal ?? el.className}`;
    };
    const r = (el) => el.getBoundingClientRect();
    // Caixa visível: recortada pelo contentor com scroll (.scr); null se estiver toda escondida.
    const vis = (el) => {
      const R = r(el); const s = el.closest('.scr');
      if (!s) return R;
      const S = r(s);
      const top = Math.max(R.top, S.top), bottom = Math.min(R.bottom, S.bottom);
      if (bottom - top <= 1) return null;
      return { left: R.left, right: R.right, top, bottom };
    };
    // 1) Ícones centrados no seu contentor (tolerância 0,5 px)
    document.querySelectorAll('.ic-btn > svg, .space-ic > svg, .tab > svg').forEach((svg) => {
      const c = r(svg.parentElement), i = r(svg);
      if (svg.parentElement.classList.contains('tab')) {
        const dx = (i.left + i.width / 2) - (c.left + c.width / 2);
        if (Math.abs(dx) > 0.5) out.push(`Ícone fora do centro (dx=${dx.toFixed(2)}): ${nome(svg.parentElement)}`);
        return;
      }
      const dx = (i.left + i.width / 2) - (c.left + c.width / 2);
      const dy = (i.top + i.height / 2) - (c.top + c.height / 2);
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) out.push(`Ícone fora do centro (dx=${dx.toFixed(2)}, dy=${dy.toFixed(2)}): ${nome(svg.parentElement)}`);
    });
    // 2) Ícones feitos com letras (proibido)
    document.querySelectorAll('.phone *').forEach((el) => {
      if (el.children.length === 0 && /^[+›‹×❤●▮]+$/.test(el.textContent.trim())) out.push(`Ícone feito com texto "${el.textContent.trim()}": ${nome(el)}`);
    });
    // 3) Margens: tudo o que está dentro do ecrã começa à mesma distância da borda
    document.querySelectorAll('.phone .scr').forEach((scr) => {
      const esq = r(scr).left + 16;
      [...scr.children].forEach((ch) => {
        if (ch.classList.contains('hero')) return;
        const d = r(ch).left - esq;
        if (Math.abs(d) > 0.5) out.push(`Margem esquerda desalinhada (${d.toFixed(1)} px): ${nome(ch)}`);
      });
    });
    // 4) Texto por cima de texto ou de botões
    document.querySelectorAll('.phone').forEach((ph) => {
      const alvos = [...ph.querySelectorAll('*')].filter((el) => {
        const t = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        return t || el.classList.contains('ic-btn') || el.classList.contains('fab');
      });
      for (let i = 0; i < alvos.length; i++) for (let j = i + 1; j < alvos.length; j++) {
        const a = alvos[i], c = alvos[j];
        if (a.contains(c) || c.contains(a)) continue;
        const A = vis(a), C = vis(c);
        if (!A || !C) continue;
        const w = Math.min(A.right, C.right) - Math.max(A.left, C.left);
        const h = Math.min(A.bottom, C.bottom) - Math.max(A.top, C.top);
        if (w > 1 && h > 1) out.push(`Sobreposição: "${a.textContent.trim().slice(0, 24)}" × "${c.textContent.trim().slice(0, 24)}" em ${nome(ph)}`);
      }
    });
    // 5) Texto cortado (reticências ou overflow escondido): compara a largura natural do texto
    //    com a caixa. scrollWidth não serve: com reticências o navegador encolhe-o.
    document.querySelectorAll('.phone *').forEach((el) => {
      if (el.classList.contains('scr') || el.classList.contains('phone')) return;
      const cs = getComputedStyle(el);
      if (cs.overflow === 'visible' && cs.textOverflow !== 'ellipsis') return;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
      const c = el.cloneNode(true);
      Object.assign(c.style, { position: 'absolute', visibility: 'hidden', width: 'max-content', maxWidth: 'none', overflow: 'visible', textOverflow: 'clip' });
      el.parentElement.appendChild(c);
      const natural = c.getBoundingClientRect().width; c.remove();
      if (natural > el.getBoundingClientRect().width + 0.5) out.push(`Texto cortado ("${el.textContent.trim().slice(0, 30)}", faltam ${(natural - el.getBoundingClientRect().width).toFixed(0)} px): ${nome(el)}`);
    });
    // 6) Alvos de toque com pelo menos 40 px
    document.querySelectorAll('.ic-btn, .btn, .row, .tab').forEach((el) => {
      const R = r(el); if (R.height < 40 - 0.5) out.push(`Alvo de toque pequeno (${R.height.toFixed(0)} px): ${nome(el)}`);
    });
    return [...new Set(out)];
  });
  await b.close();
  if (problemas.length) { console.log(problemas.join('\n')); console.log(`\n${problemas.length} problema(s).`); process.exit(1); }
  console.log('Sem problemas de alinhamento.');
})();
