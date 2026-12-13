// Comum aos programas de store/: caminhos e o Chromium (playwright-core da raiz ou de mobile/).
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { caminhoChromium } from '../mobile/scripts/visual.mjs';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MOBILE = path.join(RAIZ, 'mobile');
export const SAIDA = path.join(RAIZ, 'store', 'out');

/** `playwright-core` da raiz, se lá estiver; senão o de mobile/node_modules. */
function playwright() {
  for (const base of [RAIZ, MOBILE]) {
    try {
      return createRequire(path.join(base, 'package.json'))('playwright-core');
    } catch {
      // tenta o seguinte
    }
  }
  throw new Error('Falta o playwright-core. Corre "npm install" em mobile/ e tenta outra vez.');
}

/** O mesmo Chromium de `npm run visual` (PW_CHROMIUM, /opt/pw-browsers/chromium ou o do Playwright). */
export function abrirChromium() {
  return playwright().chromium.launch({ executablePath: caminhoChromium() });
}
