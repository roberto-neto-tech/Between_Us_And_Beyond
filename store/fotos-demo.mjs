// Gera as fotos do modo demonstração (mobile/assets/demo/*.jpg): paisagens desenhadas em SVG,
// sem pessoas nem imagens de terceiros. 1600×1200, JPEG, cada uma abaixo de 300 KB.
//
// Uso: npm run store:fotos
import { mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { MOBILE, abrirChromium } from './comum.mjs';

const L = 1600;
const A = 1200;
const DESTINO = path.join(MOBILE, 'assets', 'demo');
const MAX_BYTES = 300 * 1024;

// Números "ao acaso" sempre iguais, para as fotos saírem iguais de cada vez.
function acaso(semente) {
  let s = semente;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const ceu = (id, cores) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${cores.map((c, i) => `<stop offset="${i / (cores.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;

/** Uma linha de montes: pontos ligados por curvas suaves, fechada em baixo. */
function montes(pontos, cor, opacidade = 1) {
  let d = `M0 ${A} L0 ${pontos[0][1]}`;
  for (let i = 0; i < pontos.length - 1; i++) {
    const [x1, y1] = pontos[i];
    const [x2, y2] = pontos[i + 1];
    const m = (x1 + x2) / 2;
    d += ` C${m} ${y1} ${m} ${y2} ${x2} ${y2}`;
  }
  return `<path d="${d} L${L} ${A} Z" fill="${cor}" opacity="${opacidade}"/>`;
}

/** Reflexos na água: traços horizontais curtos à volta de um eixo. */
function reflexos(r, x, y0, y1, cor, n = 26) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const y = y0 + (y1 - y0) * t;
    const larg = 40 + 260 * t * (0.5 + r());
    const cx = x + (r() - 0.5) * 60 * (1 + 2 * t);
    s += `<rect x="${cx - larg / 2}" y="${y}" width="${larg}" height="${5 + 5 * t}" rx="4" fill="${cor}" opacity="${0.75 - 0.5 * t}"/>`;
  }
  return s;
}

const CENAS = {
  'por-do-sol': () => {
    const r = acaso(7);
    return `<defs>${ceu('c', ['#3B2A5C', '#B5466B', '#F08A5D', '#FFD9A0'])}${ceu('m', ['#F2A679', '#7A3E6B', '#2B2348'])}
      <radialGradient id="s"><stop offset="0" stop-color="#FFF6D8"/><stop offset="0.5" stop-color="#FFE2A6" stop-opacity="0.55"/><stop offset="1" stop-color="#FFD9A0" stop-opacity="0"/></radialGradient></defs>
      <rect width="${L}" height="${A}" fill="url(#c)"/>
      <circle cx="800" cy="640" r="420" fill="url(#s)"/><circle cx="800" cy="640" r="120" fill="#FFF3CF"/>
      <rect y="700" width="${L}" height="500" fill="url(#m)"/>
      ${reflexos(r, 800, 715, 1150, '#FFE2A6')}
      <path d="M0 676 C180 650 330 664 470 686 C540 696 600 700 660 702 L0 702 Z" fill="#2B2348"/>`;
  },
  praia: () => {
    const r = acaso(11);
    let espuma = '';
    for (let i = 0; i < 3; i++) {
      const y = 640 + i * 70;
      espuma += `<path d="M0 ${y} C300 ${y - 40 + r() * 30} 500 ${y + 50} 800 ${y + 10} S1300 ${y - 30} 1600 ${y + 20} L1600 ${y + 26} C1300 ${y - 12} 1000 ${y + 40} 800 ${y + 30} S300 ${y - 10} 0 ${y + 22} Z" fill="#FFFFFF" opacity="${0.55 - i * 0.12}"/>`;
    }
    return `<defs>${ceu('c', ['#7CC4E8', '#BFE6F2', '#F4F1E4'])}${ceu('m', ['#2E8FB3', '#54B7C9', '#A8E0D8'])}${ceu('a', ['#F3DDB5', '#E7C48F'])}</defs>
      <rect width="${L}" height="${A}" fill="url(#c)"/>
      <ellipse cx="330" cy="250" rx="190" ry="44" fill="#FFFFFF" opacity="0.75"/><ellipse cx="470" cy="286" rx="150" ry="34" fill="#FFFFFF" opacity="0.6"/>
      <ellipse cx="1220" cy="170" rx="210" ry="40" fill="#FFFFFF" opacity="0.65"/>
      <rect y="470" width="${L}" height="400" fill="url(#m)"/>
      ${espuma}
      <path d="M0 850 C400 770 900 900 1600 800 L1600 1200 L0 1200 Z" fill="url(#a)"/>
      <path d="M0 880 C400 800 900 930 1600 830 L1600 850 C900 950 400 820 0 900 Z" fill="#FFFFFF" opacity="0.5"/>`;
  },
  serra: () =>
    `<defs>${ceu('c', ['#F6C9B0', '#F9E4CF', '#DCE9EE'])}</defs>
      <rect width="${L}" height="${A}" fill="url(#c)"/>
      <circle cx="1180" cy="330" r="84" fill="#FFF4DD"/>
      ${montes([[0, 620], [240, 470], [470, 600], [760, 400], [1040, 590], [1330, 450], [1600, 600]], '#B9C4D6')}
      <path d="M760 400 C820 470 850 500 900 520 C840 520 800 500 760 470 C720 500 690 520 640 524 C690 490 720 450 760 400 Z" fill="#FFFFFF" opacity="0.85"/>
      ${montes([[0, 760], [300, 640], [620, 770], [920, 620], [1250, 760], [1600, 660]], '#8496B4')}
      ${montes([[0, 900], [360, 800], [700, 920], [1100, 790], [1600, 900]], '#566C8F')}
      ${montes([[0, 1040], [420, 960], [900, 1060], [1300, 970], [1600, 1040]], '#33456A')}`,
  lago: () => {
    const r = acaso(23);
    return `<defs>${ceu('c', ['#9BD0E6', '#DDF0EC', '#FCEFD6'])}${ceu('m', ['#CFE9E4', '#7FB7B9', '#3F7F8C'])}</defs>
      <rect width="${L}" height="${A}" fill="url(#c)"/>
      ${montes([[0, 560], [280, 430], [560, 540], [860, 380], [1200, 530], [1600, 420]], '#9DBFB4')}
      ${montes([[0, 640], [330, 560], [700, 650], [1050, 550], [1600, 640]], '#5E9483')}
      ${montes([[0, 700], [400, 660], [800, 705], [1200, 660], [1600, 700]], '#2F6B55')}
      <rect y="700" width="${L}" height="500" fill="url(#m)"/>
      ${reflexos(r, 860, 720, 1160, '#FFFFFF', 18)}
      <path d="M0 700 L1600 700 L1600 716 C1200 730 400 730 0 716 Z" fill="#2F6B55" opacity="0.45"/>`;
  },
  noite: () => {
    const r = acaso(42);
    let estrelas = '';
    for (let i = 0; i < 150; i++) {
      estrelas += `<circle cx="${r() * L}" cy="${r() * 820}" r="${1.2 + r() * 2.6}" fill="#FFFFFF" opacity="${0.35 + r() * 0.65}"/>`;
    }
    return `<defs>${ceu('c', ['#0E1233', '#27245A', '#5B3F86', '#C06C84'])}
      <radialGradient id="l"><stop offset="0" stop-color="#FFF8E1" stop-opacity="0.5"/><stop offset="1" stop-color="#FFF8E1" stop-opacity="0"/></radialGradient>
      <mask id="q"><rect width="${L}" height="${A}" fill="#FFFFFF"/><circle cx="1244" cy="268" r="70" fill="#000000"/></mask></defs>
      <rect width="${L}" height="${A}" fill="url(#c)"/>
      ${estrelas}
      <circle cx="1210" cy="290" r="230" fill="url(#l)"/><circle cx="1210" cy="290" r="78" fill="#FFF8E1" mask="url(#q)"/>
      ${montes([[0, 930], [300, 840], [640, 940], [1000, 830], [1320, 920], [1600, 860]], '#1B1B45')}
      ${montes([[0, 1040], [420, 980], [860, 1060], [1260, 990], [1600, 1050]], '#0E1030')}`;
  },
  trilho: () =>
    `<defs>${ceu('c', ['#A9D8EE', '#E7F3E7', '#FFF1CF'])}${ceu('t', ['#F3E3C0', '#E3C690'])}</defs>
      <rect width="${L}" height="${A}" fill="url(#c)"/>
      <circle cx="380" cy="300" r="90" fill="#FFF6D6"/>
      ${montes([[0, 600], [300, 500], [620, 590], [980, 470], [1300, 580], [1600, 500]], '#B7D3A8')}
      ${montes([[0, 720], [380, 630], [760, 730], [1160, 620], [1600, 720]], '#8DB97F')}
      ${montes([[0, 840], [460, 770], [900, 850], [1300, 770], [1600, 830]], '#5F9A5C')}
      <path d="M700 1200 C760 1050 980 980 900 900 C850 850 760 840 800 790 C815 772 838 764 850 760 L870 760 C860 770 846 780 842 794 C830 840 960 850 1010 905 C1100 1000 980 1080 1020 1200 Z" fill="url(#t)"/>
      <path d="M0 1070 C200 1010 420 1060 640 1200 L0 1200 Z" fill="#3F7A45"/>
      <path d="M1060 1200 C1180 1090 1380 1050 1600 1030 L1600 1200 Z" fill="#3F7A45"/>`,
  campo: () => {
    const r = acaso(5);
    let flores = '';
    for (let i = 0; i < 90; i++) {
      const y = 800 + r() * 380;
      const escala = (y - 760) / 440;
      flores += `<circle cx="${r() * L}" cy="${y}" r="${4 + 9 * escala}" fill="${r() > 0.5 ? '#E8634F' : '#F7C9A9'}" opacity="${0.6 + 0.4 * escala}"/>`;
    }
    return `<defs>${ceu('c', ['#F7B58E', '#FBD9B5', '#FFF3DC'])}${ceu('g', ['#C8C078', '#7F9A52'])}</defs>
      <rect width="${L}" height="${A}" fill="url(#c)"/>
      <circle cx="1120" cy="470" r="130" fill="#FFF1C9"/>
      ${montes([[0, 660], [400, 560], [820, 650], [1240, 560], [1600, 640]], '#D9B48A')}
      <path d="M0 760 C400 690 1000 790 1600 720 L1600 1200 L0 1200 Z" fill="url(#g)"/>
      ${flores}`;
  },
};

const browser = await abrirChromium();
try {
  mkdirSync(DESTINO, { recursive: true });
  const page = await browser.newPage({ viewport: { width: L, height: A }, deviceScaleFactor: 1 });
  for (const [nome, cena] of Object.entries(CENAS)) {
    await page.setContent(
      `<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" style="display:block">${cena()}</svg></body>`,
    );
    const ficheiro = path.join(DESTINO, `${nome}.jpg`);
    await page.screenshot({ path: ficheiro, type: 'jpeg', quality: 82 });
    const bytes = statSync(ficheiro).size;
    console.log(`${nome}.jpg  ${Math.round(bytes / 1024)} KB`);
    if (bytes > MAX_BYTES) throw new Error(`${nome}.jpg passa dos 300 KB: simplifica a cena ou baixa a qualidade.`);
  }
} finally {
  await browser.close();
}
