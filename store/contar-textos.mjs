// Conta os caracteres dos textos das lojas e falha se algum passar do limite.
//
// Uso: node store/contar-textos.mjs [ficheiro]   (por defeito store/textos-pt.md)
//
// Lê os blocos ```nome max=N … ``` e conta como as lojas contam: caracteres visíveis (grafemas),
// com as quebras de linha a valer 1 e sem a quebra final.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ficheiro = process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), 'textos-pt.md');
const md = readFileSync(ficheiro, 'utf8').replace(/\r\n/g, '\n');
const grafemas = new Intl.Segmenter('pt', { granularity: 'grapheme' });
let falhou = false;
let blocos = 0;
for (const [, nome, max, texto] of md.matchAll(/^```([\w-]+) max=(\d+)\n([\s\S]*?)\n```$/gm)) {
  blocos++;
  const n = [...grafemas.segment(texto)].length;
  const ok = n <= Number(max);
  if (!ok) falhou = true;
  console.log(`${ok ? 'ok  ' : 'PASSA'} ${nome.padEnd(12)} ${String(n).padStart(4)} / ${max}`);
  if (nome === 'palavras' && /, | ,/.test(texto)) {
    falhou = true;
    console.log('PASSA palavras: tirar os espaços a seguir às vírgulas');
  }
}
if (!blocos) {
  console.error('Nenhum bloco com limite encontrado em ' + ficheiro);
  process.exit(1);
}
process.exit(falhou ? 1 : 0);
