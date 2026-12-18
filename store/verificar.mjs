// Verificação antes de um build de produção que vá para as lojas. Falha (código 1) se:
//   - mobile/app.json → extra.privacidadeUrl não for um https a sério (vazio ou o provisório example.com);
//   - faltar extra.eas.projectId (sem ele a app não pede os avisos);
//   - houver campos [por preencher] em store/privacidade.md ou store/textos-pt.md;
//   - algum texto das lojas passar do limite (store/contar-textos.mjs).
//
// Uso: npm run store:verificar
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.join(aqui, '..');

/** O endereço da política serve para publicar? */
export function urlPrivacidadeValido(u) {
  return typeof u === 'string' && /^https:\/\/[^/\s]+\.[^/\s]+/.test(u) && !/^https:\/\/([^/]+\.)?example\.(com|org|net)(\/|$)/i.test(u);
}

/** Os campos entre parênteses retos ainda por preencher, fora dos comentários e das ligações. */
export function camposPorPreencher(md) {
  const texto = md.replace(/<!--[\s\S]*?-->/g, '');
  return [...new Set([...texto.matchAll(/\[([^\]\n]{3,60})\](?!\()/g)].map((m) => m[0]))];
}

function main() {
  const problemas = [];
  const expo = JSON.parse(readFileSync(path.join(raiz, 'mobile', 'app.json'), 'utf8')).expo ?? {};
  const url = expo.extra?.privacidadeUrl;
  if (!urlPrivacidadeValido(url)) {
    problemas.push(`mobile/app.json: extra.privacidadeUrl ainda é provisório ou não é https ("${url ?? ''}"). Pôr o endereço público da política.`);
  }
  if (!expo.extra?.eas?.projectId) problemas.push('mobile/app.json: falta extra.eas.projectId (correr "eas init").');
  for (const f of ['store/privacidade.md', 'store/textos-pt.md']) {
    const md = readFileSync(path.join(raiz, f), 'utf8');
    if (/<!--[\s\S]*?POR PREENCHER[\s\S]*?-->/.test(md)) problemas.push(`${f}: apagar o bloco "POR PREENCHER" do topo depois de preencher.`);
    const campos = camposPorPreencher(md);
    if (campos.length) problemas.push(`${f}: por preencher: ${campos.join(', ')}`);
  }
  const r = spawnSync(process.execPath, [path.join(aqui, 'contar-textos.mjs')], { encoding: 'utf8' });
  if (r.status !== 0) problemas.push('store/textos-pt.md: há textos acima do limite:\n' + r.stdout.trim());

  if (problemas.length) {
    console.error('Ainda não está pronto para as lojas:\n- ' + problemas.join('\n- '));
    process.exit(1);
  }
  console.log('Pronto para as lojas: política, projeto EAS, campos e limites dos textos.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
