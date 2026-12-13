// Conversão pura dos documentos da app antiga (claude.ai) para as linhas da app nativa (Supabase).
// Não lê ficheiros nem fala com a rede: recebe documentos, devolve linhas. Ver scripts/README.md.

/**
 * @typedef {{roberto: string, marina: string}} Ids  user_id (uuid) de cada um na app nova
 * @typedef {{espaco_id: string, autor_id: string, dia: string, texto: string, sempre_visivel: true}} LinhaDiario
 * @typedef {{espaco_id: string, autor_id: string, legado_id: string, titulo: string, dia: string,
 *   categoria: string|null, local: string|null, texto: string|null, fotos: string[],
 *   extra: Record<string, string>}} LinhaMomento
 */

const PESSOAS = ["roberto", "marina"];
const EXTRAS = ["pais", "companhia", "mapa"];

const limpo = (v) => (typeof v === "string" ? v.trim() : "");
const ouNulo = (v) => limpo(v) || null;

/**
 * Uma linha por metade não vazia. O dia fica tal como está (AAAA-MM-DD), sem contas de fuso.
 * As metades antigas ficam `sempre_visivel`: os dois já as viam na app antiga.
 * @param {{date: string, roberto?: string, marina?: string}[]} docs
 * @param {Ids} ids
 * @param {string} espacoId
 * @returns {LinhaDiario[]}
 */
export function converterDiario(docs, ids, espacoId) {
  const linhas = [];
  for (const doc of docs) {
    for (const quem of PESSOAS) {
      const texto = limpo(doc[quem]);
      if (!texto) continue;
      linhas.push({ espaco_id: espacoId, autor_id: ids[quem], dia: doc.date, texto, sempre_visivel: true });
    }
  }
  return linhas;
}

/**
 * @param {(Record<string, any> & {id: string})[]} docs
 * @param {Ids} ids
 * @param {string} espacoId
 * @returns {{linha: LinhaMomento, imagens: string[]}[]}  `imagens` = ids dos ficheiros em backup/imagens
 */
export function converterMomentos(docs, ids, espacoId) {
  return docs.map((doc) => {
    const autor = ids[doc.autor] ?? ids.roberto;
    const imagens = Array.isArray(doc.fotos) ? doc.fotos.filter((f) => typeof f === "string" && f) : [];
    const extra = {};
    for (const chave of EXTRAS) {
      const valor = limpo(doc[chave]);
      if (valor) extra[chave] = valor;
    }
    return {
      linha: {
        espaco_id: espacoId,
        autor_id: autor,
        legado_id: doc.id,
        titulo: limpo(doc.titulo),
        dia: doc.data,
        categoria: ouNulo(doc.categoria),
        local: ouNulo(doc.local),
        texto: ouNulo(doc.texto),
        fotos: imagens.map((id) => `${espacoId}/${autor}/${id}.jpg`),
        extra,
      },
      imagens,
    };
  });
}

const tipo = (v) => (Array.isArray(v) ? "lista" : typeof v);
const temValor = (v) => v !== undefined && v !== null;

/**
 * Valores que não são texto onde se espera texto (o conversor ignorá-los-ia sem avisar).
 * Só diz o campo e o tipo, nunca o valor.
 * @param {(Record<string, any> & {id: string})[]} diario
 * @param {(Record<string, any> & {id: string})[]} momentos
 * @returns {string[]}
 */
export function problemasDocumentos(diario, momentos) {
  const problemas = [];
  for (const d of diario)
    for (const campo of ["date", ...PESSOAS])
      if (temValor(d[campo]) && typeof d[campo] !== "string")
        problemas.push(`Diário ${d.id}: "${campo}" devia ser texto e é ${tipo(d[campo])}.`);
  for (const m of momentos) {
    for (const campo of ["titulo", "categoria", "data", "local", "texto", "autor", ...EXTRAS])
      if (temValor(m[campo]) && typeof m[campo] !== "string")
        problemas.push(`Momento "${m.id}": "${campo}" devia ser texto e é ${tipo(m[campo])}.`);
    if (temValor(m.fotos) && !Array.isArray(m.fotos))
      problemas.push(`Momento "${m.id}": "fotos" devia ser uma lista e é ${tipo(m.fotos)}.`);
    else if ((m.fotos ?? []).some((f) => typeof f !== "string" || !f))
      problemas.push(`Momento "${m.id}": "fotos" tem uma entrada que não é o id de uma imagem.`);
  }
  return problemas;
}

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const diaValido = (d) => typeof d === "string" && DIA.test(d) && !Number.isNaN(Date.parse(d + "T00:00:00Z"))
  && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;
const comprimento = (s) => [...(s ?? "")].length; // como o char_length do Postgres

/**
 * O que a base de dados nova recusaria (limites das tabelas `diario` e `momentos`).
 * Devolve frases prontas a mostrar; lista vazia = tudo bem. Nunca inclui o texto escrito.
 * @param {LinhaDiario[]} linhas
 * @returns {string[]}
 */
export function problemasDiario(linhas) {
  const problemas = [];
  for (const l of linhas) {
    if (!diaValido(l.dia)) problemas.push(`Diário: o dia "${l.dia}" não é uma data AAAA-MM-DD.`);
    else if (comprimento(l.texto) > 2000)
      problemas.push(`Diário ${l.dia}: um dos textos tem mais de 2000 caracteres (${comprimento(l.texto)}).`);
  }
  return problemas;
}

/**
 * @param {{linha: LinhaMomento, imagens: string[]}[]} itens
 * @returns {string[]}
 */
export function problemasMomentos(itens) {
  const problemas = [];
  const vistos = new Set();
  for (const { linha: m, imagens } of itens) {
    const p = (frase) => problemas.push(`Momento "${m.legado_id}": ${frase}`);
    if (vistos.has(m.legado_id)) p("o id aparece mais de uma vez.");
    vistos.add(m.legado_id);
    if (!diaValido(m.dia)) p(`a data "${m.dia}" não é AAAA-MM-DD.`);
    if (comprimento(m.titulo) < 1) p("não tem título.");
    if (comprimento(m.titulo) > 120) p("o título tem mais de 120 caracteres.");
    if (comprimento(m.categoria) > 40) p("a categoria tem mais de 40 caracteres.");
    if (comprimento(m.local) > 120) p("o local tem mais de 120 caracteres.");
    if (comprimento(m.texto) > 5000) p("o texto tem mais de 5000 caracteres.");
    if (imagens.length > 10) p(`tem ${imagens.length} fotos e a app nova aceita 10 por momento.`);
    for (const id of imagens) if (!/^[0-9a-zA-Z_-]+$/.test(id)) p("tem uma foto com um id que não serve para nome de ficheiro.");
  }
  return problemas;
}
