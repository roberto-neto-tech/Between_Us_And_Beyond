// node --test store/verificar.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { camposPorPreencher, urlPrivacidadeValido } from './verificar.mjs';

test('o endereço provisório, vazio ou sem https não serve', () => {
  for (const u of ['', undefined, null, 'https://example.com/privacidade', 'https://www.example.com', 'https://EXAMPLE.org/x', 'http://entrenos.pt/privacidade', 'privacidade', 'https://semponto']) {
    assert.equal(urlPrivacidadeValido(u), false, String(u));
  }
});

test('um endereço https a sério serve', () => {
  assert.equal(urlPrivacidadeValido('https://entrenos.pt/privacidade'), true);
  assert.equal(urlPrivacidadeValido('https://notexample.com/p'), true);
});

test('campos por preencher: fora de comentários e de ligações, sem repetir', () => {
  const md = '<!-- [nome do responsável] -->\nOlá [email de contacto] e [email de contacto], ver [a página](https://x.pt) e - [ ] caixa.';
  assert.deepEqual(camposPorPreencher(md), ['[email de contacto]']);
});
