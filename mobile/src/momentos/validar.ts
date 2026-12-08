// Validação do editor de momentos (os limites são os da tabela `momentos`).
import { lerData, paraCampoData } from '../lib/datas';
import { t } from '../textos';
import type { Momento } from '../api';
import type { DadosMomento, ErrosMomento, FormMomento } from './tipos';

export const MAX_TITULO = 120;
export const MAX_CATEGORIA = 40;
export const MAX_LOCAL = 120;
export const MAX_TEXTO_MOMENTO = 5000;

const ouNull = (s: string) => s.trim() || null;

/** Erros por campo, ou os dados limpos (aparados; vazios → null). */
export function validarMomento(f: FormMomento): { erros: ErrosMomento; dados: DadosMomento | null } {
  const erros: ErrosMomento = {};
  const titulo = f.titulo.trim();
  if (!titulo) erros.titulo = t('erro_titulo_vazio');
  const dia = lerData(f.data);
  if (!f.data.trim()) erros.data = t('erro_data_vazia');
  // Formato incompleto e data que não existe (ex.: 31/02) têm mensagens diferentes.
  else if (!/^\d{2}\/\d{2}\/\d{4}$/.test(f.data.trim())) erros.data = t('erro_data_invalida');
  else if (!dia) erros.data = t('erro_data_inexistente');
  if (erros.titulo || erros.data || !dia) return { erros, dados: null };
  return { erros, dados: { titulo, dia, categoria: ouNull(f.categoria), local: ouNull(f.local), texto: ouNull(f.texto) } };
}

/** Formulário vazio de um momento novo (data de hoje). */
export function formVazio(hoje: string): FormMomento {
  return { titulo: '', data: paraCampoData(hoje), categoria: '', local: '', texto: '', fotos: [] };
}

/** Formulário de um momento já guardado. */
export function formDe(m: Momento): FormMomento {
  return {
    titulo: m.titulo,
    data: paraCampoData(m.dia),
    categoria: m.categoria ?? '',
    local: m.local ?? '',
    texto: m.texto ?? '',
    fotos: m.fotos.map((caminho) => ({ chave: caminho, tipo: 'guardada', caminho })),
  };
}
