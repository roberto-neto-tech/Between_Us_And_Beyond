// Validação dos objetivos e das contagens (os limites são os das tabelas `goals` e `countdowns`).
// `validar*` serve os editores (erros por campo, em texto); `limpar*` serve a api, que apara sempre
// antes de gravar: a base de dados verifica os limites com o texto aparado, mas guarda-o como chega.
import type { CategoriaObjetivo, Contagem, NovaContagem, NovoObjetivo, Objetivo } from '../api';
import { ErroApp } from '../api/erros';
import { lerData, paraCampoData } from '../lib/datas';
import { t } from '../textos';

export const MAX_TITULO_OBJETIVO = 120;
export const MAX_NOTA_OBJETIVO = 1000;
export const MAX_TITULO_CONTAGEM = 60;
/** Em caracteres como a base de dados os conta (um emoji composto tem vários). */
export const MAX_EMOJI = 16;

export type FormObjetivo = { titulo: string; categoria: CategoriaObjetivo; nota: string; data: string };
export type ErrosObjetivo = { titulo?: string; nota?: string; data?: string };
export type FormContagem = { titulo: string; data: string; emoji: string; anual: boolean };
export type ErrosContagem = { titulo?: string; data?: string; emoji?: string };

/** As categorias pela ordem em que aparecem (filtro e editor). */
export const CATEGORIAS: readonly CategoriaObjetivo[] = ['viagem', 'marcos', 'encontros', 'casa', 'outros'];

/** Formulário de um objetivo novo. */
export const formObjetivoVazio = (): FormObjetivo => ({ titulo: '', categoria: 'outros', nota: '', data: '' });

/** Formulário de um objetivo já guardado. */
export const formDeObjetivo = (o: Objetivo): FormObjetivo => ({
  titulo: o.titulo,
  categoria: o.categoria,
  nota: o.nota ?? '',
  data: o.dataAlvo ? paraCampoData(o.dataAlvo) : '',
});

/** Formulário de uma contagem nova. */
export const formContagemVazia = (): FormContagem => ({ titulo: '', data: '', emoji: '', anual: false });

/** Formulário de uma contagem já guardada. */
export const formDeContagem = (c: Contagem): FormContagem => ({ titulo: c.titulo, data: paraCampoData(c.dia), emoji: c.emoji ?? '', anual: c.anual });

const ouNull = (s: string | null) => s?.trim() || null;
const emojiLongo = (s: string) => [...s].length > MAX_EMOJI;

/** Erro do título, ou nada. */
function erroTitulo(titulo: string, max: number, vazio: string): string | undefined {
  if (!titulo) return vazio;
  if (titulo.length > max) return t('erro_titulo_longo_max', { max });
  return undefined;
}

/** Erro de uma data escrita no campo (DD/MM/AAAA), ou nada: formato incompleto e data que não existe dizem coisas diferentes. */
function erroData(data: string): string | undefined {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(data.trim())) return t('erro_data_invalida');
  if (!lerData(data)) return t('erro_data_inexistente');
  return undefined;
}

/** Tira as chaves sem erro, para `erros` ficar `{}` quando está tudo bem. */
function soErros<T extends Record<string, string | undefined>>(erros: T): T {
  for (const k of Object.keys(erros)) if (erros[k] === undefined) delete erros[k];
  return erros;
}

/** Erros por campo, ou os dados limpos (aparados; nota e data vazias → null). */
export function validarObjetivo(f: FormObjetivo): { erros: ErrosObjetivo; dados: NovoObjetivo | null } {
  const titulo = f.titulo.trim();
  const nota = ouNull(f.nota);
  const erros = soErros<ErrosObjetivo>({
    titulo: erroTitulo(titulo, MAX_TITULO_OBJETIVO, t('objetivos_erro_titulo_vazio')),
    nota: nota && nota.length > MAX_NOTA_OBJETIVO ? t('objetivos_erro_nota_longa', { max: MAX_NOTA_OBJETIVO }) : undefined,
    // A data alvo é opcional.
    data: f.data.trim() ? erroData(f.data) : undefined,
  });
  if (Object.keys(erros).length > 0) return { erros, dados: null };
  return { erros, dados: { titulo, categoria: f.categoria, nota, dataAlvo: lerData(f.data) } };
}

/** Erros por campo, ou os dados limpos (aparados; emoji vazio → null). */
export function validarContagem(f: FormContagem): { erros: ErrosContagem; dados: NovaContagem | null } {
  const titulo = f.titulo.trim();
  const emoji = ouNull(f.emoji);
  const dia = lerData(f.data);
  const erros = soErros<ErrosContagem>({
    titulo: erroTitulo(titulo, MAX_TITULO_CONTAGEM, t('contagens_erro_titulo_vazio')),
    data: f.data.trim() ? erroData(f.data) : t('contagens_erro_data_vazia'),
    emoji: emoji && emojiLongo(emoji) ? t('contagens_erro_emoji') : undefined,
  });
  if (Object.keys(erros).length > 0 || !dia) return { erros, dados: null };
  return { erros, dados: { titulo, dia, emoji, anual: f.anual } };
}

function tituloLimpo(titulo: string, max: number): string {
  const limpo = titulo.trim();
  if (limpo.length === 0) throw new ErroApp('texto_vazio');
  if (limpo.length > max) throw new ErroApp('texto_longo');
  return limpo;
}

/** Um objetivo pronto a gravar: título e nota aparados (nota vazia → null); `texto_vazio`/`texto_longo` fora dos limites. */
export function limparObjetivo(o: NovoObjetivo): NovoObjetivo {
  const nota = ouNull(o.nota);
  if (nota && nota.length > MAX_NOTA_OBJETIVO) throw new ErroApp('texto_longo');
  return { titulo: tituloLimpo(o.titulo, MAX_TITULO_OBJETIVO), categoria: o.categoria, nota, dataAlvo: o.dataAlvo };
}

/** Uma contagem pronta a gravar: título e emoji aparados (emoji vazio → null); `texto_vazio`/`texto_longo` fora dos limites. */
export function limparContagem(c: NovaContagem): NovaContagem {
  const emoji = ouNull(c.emoji);
  if (emoji && emojiLongo(emoji)) throw new ErroApp('texto_longo');
  return { titulo: tituloLimpo(c.titulo, MAX_TITULO_CONTAGEM), dia: c.dia, emoji, anual: c.anual };
}
