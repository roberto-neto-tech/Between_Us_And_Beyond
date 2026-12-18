import { t, type ChaveTexto } from '../textos';

/**
 * Erro da camada de dados; `codigo` é o código da app (ex. `texto_vazio`), o mesmo das chaves `erro_*`
 * dos textos. Os códigos que o backend levanta vêm em inglês e passam por `codigoDaBd`.
 */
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

/**
 * Códigos levantados na base de dados e devolvidos pelas RPC / Edge Functions (em inglês: ver
 * docs/base-de-dados-nomes.md) → código da app, que dá a chave `erro_<código>` dos textos.
 */
const CODIGOS_DA_BD: Record<string, string> = {
  no_session: 'sem_sessao',
  no_profile: 'sem_perfil',
  no_space: 'sem_espaco',
  invalid_timezone: 'fuso_invalido',
  already_paired: 'ja_tem_par',
  invalid_code: 'codigo_invalido',
  own_space: 'proprio_espaco',
  space_full: 'espaco_cheio',
  space_closed: 'espaco_fechado',
  too_many_attempts: 'demasiadas_tentativas',
  day_out_of_range: 'dia_fora_do_limite',
  empty_text: 'texto_vazio',
  text_too_long: 'texto_longo',
  invalid_photo: 'foto_invalida',
  question_not_found: 'pergunta_inexistente',
  no_partner: 'sem_par',
  empty_title: 'titulo_vazio',
  title_too_long: 'titulo_longo',
  open_date_out_of_range: 'data_fora_do_limite',
  capsule_locked: 'capsula_bloqueada',
  capsule_not_ready: 'capsula_por_abrir',
  not_found: 'nao_encontrado',
  invalid_token: 'token_invalido',
  invalid_platform: 'plataforma_invalida',
  failed: 'falhou',
  unknown: 'desconhecido',
};

/** Código vindo do backend → código da app; o que não for conhecido passa como está. */
export function codigoDaBd(codigo: string): string {
  return Object.prototype.hasOwnProperty.call(CODIGOS_DA_BD, codigo) ? CODIGOS_DA_BD[codigo] : codigo;
}

/** Código do erro: `ErroApp.codigo`, ou `message` (o PostgREST devolve o `raise exception` aí). */
export function codigoDe(e: unknown): string {
  if (e instanceof ErroApp) return e.codigo;
  return codigoDaBd(mensagemDe(e).trim()) || 'desconhecido';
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
  erro_pergunta_inexistente: true,
  erro_pergunta_com_respostas: true,
  erro_sem_par: true,
  erro_titulo_vazio: true,
  erro_titulo_longo: true,
  erro_data_fora_do_limite: true,
  erro_capsula_bloqueada: true,
  erro_capsula_por_abrir: true,
  erro_nao_encontrado: true,
  erro_demo_indisponivel: true,
  erro_copia_indisponivel: true,
};
