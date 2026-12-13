import { t, type ChaveTexto } from '../textos';

/** Erro da camada de dados; `codigo` é o código levantado pelo backend (ex. `texto_vazio`). */
export class ErroApp extends Error {
  codigo: string;
  constructor(codigo: string) {
    super(codigo);
    this.name = 'ErroApp';
    this.codigo = codigo;
  }
}

const REDE = /network request failed|fetch failed|failed to fetch|network error|load failed/i;

function mensagemDe(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return '';
}

/** Código do erro: `ErroApp.codigo`, ou `message` (o PostgREST devolve o `raise exception` aí). */
export function codigoDe(e: unknown): string {
  if (e instanceof ErroApp) return e.codigo;
  return mensagemDe(e).trim() || 'desconhecido';
}

export function eErroDeRede(e: unknown): boolean {
  return REDE.test(mensagemDe(e));
}

/** Converte qualquer erro num texto PT-PT para mostrar ao utilizador. */
export function traduzirErro(e: unknown): string {
  if (eErroDeRede(e)) return t('erro_rede');
  const chave = `erro_${codigoDe(e)}`;
  return chave in TEXTOS_ERRO ? t(chave as ChaveTexto) : t('erro_generico');
}

const TEXTOS_ERRO: Record<string, true> = {
  erro_codigo_invalido: true,
  erro_codigo_errado: true,
  erro_muitos_pedidos: true,
  erro_espaco_cheio: true,
  erro_demasiadas_tentativas: true,
  erro_proprio_espaco: true,
  erro_ja_tem_par: true,
  erro_dia_fora_do_limite: true,
  erro_texto_vazio: true,
  erro_texto_longo: true,
  erro_espaco_fechado: true,
  erro_rede: true,
  erro_fuso_invalido: true,
  erro_oauth_falhou: true,
  erro_falhou: true,
  erro_nao_autorizado: true,
  erro_sem_sessao: true,
  erro_sem_perfil: true,
  erro_sem_espaco: true,
  erro_foto_invalida: true,
  erro_demo_indisponivel: true,
  erro_copia_indisponivel: true,
};
