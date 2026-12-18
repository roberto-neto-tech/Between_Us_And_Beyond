import AsyncStorage from '@react-native-async-storage/async-storage';
import { FunctionRegion, type FunctionsHttpError } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator } from 'expo-image-manipulator';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { supabase } from '../lib/supabase';
import { LARGURA_ICONE, LARGURA_MAX, prepararFoto } from '../momentos/fotos';
import { limparContagem, limparObjetivo } from '../objetivos/validar';
import type { Api } from './api';
import { criarCacheUrls } from './cacheUrls';
import { ErroApp, codigoDaBd, codigoDe, eErroDeRede } from './erros';
import { erroAoConfirmarCodigo, erroAoEnviarCodigo } from './errosAuth';
import {
  capsulaDe,
  colunasDeEspaco,
  contagemDe,
  diaDiarioDe,
  espacoDe,
  linhaDeContagem,
  linhaDeMomento,
  linhaDeObjetivo,
  momentoDe,
  objetivoDe,
  perfilDe,
  perguntaDe,
  respostaDe,
  resumoNosDe,
  tratamentoParaBd,
  type LinhaCapsula,
  type LinhaContagem,
  type LinhaDia,
  type LinhaEspaco,
  type LinhaMomento,
  type LinhaObjetivo,
  type LinhaPerfil,
  type LinhaPergunta,
  type LinhaResposta,
  type LinhaResumoNos,
} from './mapeadores';

WebBrowser.maybeCompleteAuthSession();

const VALIDADE_URL_S = 3600;
/** O mesmo limite de `questions` no servidor para uma pergunta nossa. */
const MAX_PERGUNTA_NOSSA = 200;

const cacheUrls = criarCacheUrls();

// Último token de avisos registado neste aparelho (para o apagar ao terminar a sessão). Fica também
// guardado no aparelho: sem isso, depois de fechar e abrir a app já não se sabia que token apagar.
let ultimoToken: string | null = null;
const CHAVE_TOKEN_AVISOS = 'avisos.token';

async function lembrarToken(token: string | null): Promise<void> {
  ultimoToken = token;
  try {
    if (token) await AsyncStorage.setItem(CHAVE_TOKEN_AVISOS, token);
    else await AsyncStorage.removeItem(CHAVE_TOKEN_AVISOS);
  } catch {
    // sem armazenamento fica só em memória
  }
}

async function tokenLembrado(): Promise<string | null> {
  if (ultimoToken) return ultimoToken;
  try {
    return await AsyncStorage.getItem(CHAVE_TOKEN_AVISOS);
  } catch {
    return null;
  }
}

/** Converte o erro do PostgREST/Auth/Storage (código em `message`) num `ErroApp`. */
function falhar(error: unknown): never {
  if (error instanceof ErroApp) throw error;
  // Mantém a mensagem original dos erros de rede para `traduzirErro` os reconhecer.
  throw new ErroApp(eErroDeRede(error) ? 'rede' : codigoDe(error));
}

/** Desembrulha `{data, error}` do supabase-js. */
function ok<T>(r: { data: T; error: unknown }): T {
  if (r.error) falhar(r.error);
  return r.data;
}

async function userId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) falhar(error);
  if (!data.session) throw new ErroApp('sem_sessao');
  return data.session.user.id;
}

/** O espaço ativo de quem tem sessão, ou `null` se ainda não está em nenhum. */
async function espacoAtivoOuNenhum(): Promise<string | null> {
  const uid = await userId();
  const r = await supabase.from('members').select('space_id').eq('user_id', uid).eq('status', 'active').maybeSingle();
  const d = ok(r);
  return d ? (d.space_id as string) : null;
}

async function espacoAtivoId(): Promise<string> {
  const id = await espacoAtivoOuNenhum();
  if (!id) throw new ErroApp('sem_espaco');
  return id;
}

async function chamarFuncao(nome: string, corpo?: Record<string, unknown>): Promise<void> {
  // Sempre em Frankfurt: sem `region`, a função corre na região mais perto do telemóvel.
  const base = { method: 'POST' as const, region: FunctionRegion.EuCentral1 };
  const { error } = await supabase.functions.invoke(nome, corpo ? { ...base, body: corpo } : base);
  if (!error) return;
  // Erros HTTP das funções trazem `{error: codigo}` no corpo.
  const resp = (error as FunctionsHttpError).context;
  if (resp && typeof resp.json === 'function') {
    try {
      const resposta = (await resp.json()) as { error?: string };
      if (resposta?.error) throw new ErroApp(codigoDaBd(resposta.error));
    } catch (e) {
      if (e instanceof ErroApp) throw e;
    }
  }
  falhar(error);
}

async function entrarComOAuth(provider: 'google' | 'apple'): Promise<void> {
  const redirectTo = Linking.createURL('/');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) falhar(error);
  if (!data.url) throw new ErroApp('oauth_falhou');
  const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (res.type !== 'success') return; // cancelado pelo utilizador
  const parametros = Linking.parse(res.url).queryParams ?? {};
  const code = parametros.code;
  if (typeof code !== 'string') throw new ErroApp('oauth_falhou');
  const r = await supabase.auth.exchangeCodeForSession(code);
  if (r.error) falhar(r.error);
}

/** Conta com a Apple ligada, num iPhone: só aí é que apagar a conta abre a folha da Apple. */
async function contaAppleNoIphone(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  const { data } = await supabase.auth.getSession();
  const meta = data.session?.user.app_metadata as { provider?: unknown; providers?: unknown } | undefined;
  const fornecedores = [meta?.provider, ...(Array.isArray(meta?.providers) ? meta.providers : [])];
  return fornecedores.includes('apple');
}

/**
 * Para apagar a conta de quem entrou com a Apple: pede à Apple um código de autorização novo (a folha
 * "Sign in with Apple" aparece outra vez), que o servidor usa para revogar a ligação da app à conta
 * Apple. Só no iPhone. Melhor esforço: se a pessoa fechar a folha ou algo falhar, devolve null e a
 * conta é apagada na mesma.
 */
async function codigoAppleParaRevogar(): Promise<string | null> {
  try {
    if (!(await contaAppleNoIphone())) return null;
    const credencial = await AppleAuthentication.signInAsync();
    return credencial.authorizationCode ?? null;
  } catch {
    return null;
  }
}

/** Prepara a foto (até `max` px, JPEG 0,8) antes de enviar. Sem a largura, lê-a da própria imagem. */
async function redimensionar(uri: string, largura?: number, max = LARGURA_MAX): Promise<string> {
  const l = largura ?? (await ImageManipulator.manipulate(uri).renderAsync()).width;
  return prepararFoto(uri, l, max);
}

/** Envia uma foto já preparada para o bucket `photos`, em `{espaco}/{eu}/{prefixo}{uuid}.jpg`. */
async function enviarParaFotos(uri: string, prefixo: string): Promise<string> {
  const [uid, espacoId] = await Promise.all([userId(), espacoAtivoId()]);
  const bytes = await new File(uri).arrayBuffer();
  const caminho = `${espacoId}/${uid}/${prefixo}${Crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('photos').upload(caminho, bytes, {
    contentType: 'image/jpeg',
    upsert: false,
  });
  if (error) falhar(error);
  return caminho;
}

async function perfilDoUtilizador(uid: string): Promise<ReturnType<typeof perfilDe> | null> {
  const r = await supabase.from('profiles').select('*').eq('user_id', uid).maybeSingle();
  const d = ok(r);
  return d ? perfilDe(d as LinhaPerfil) : null;
}

export const apiSupabase: Api = {
  // --- sessão ---
  async sessao() {
    const { data, error } = await supabase.auth.getSession();
    if (error) falhar(error);
    return data.session ? { userId: data.session.user.id } : null;
  },
  aoMudarSessao(cb) {
    const { data } = supabase.auth.onAuthStateChange((_evento, sessao) => {
      cb(sessao ? { userId: sessao.user.id } : null);
    });
    return () => data.subscription.unsubscribe();
  },
  async enviarCodigoEmail(email) {
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    if (error) falhar(erroAoEnviarCodigo(error) ?? error);
  },
  async confirmarCodigoEmail(email, codigo) {
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: codigo.trim(), type: 'email' });
    if (error) falhar(erroAoConfirmarCodigo(error) ?? error);
  },
  async entrarComApple() {
    if (Platform.OS !== 'ios') return entrarComOAuth('apple');
    const nonce = Crypto.randomUUID();
    const nonceHash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
    let credencial: AppleAuthentication.AppleAuthenticationCredential;
    try {
      credencial = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
        nonce: nonceHash,
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
      throw e;
    }
    if (!credencial.identityToken) throw new ErroApp('oauth_falhou');
    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credencial.identityToken,
      nonce,
    });
    if (error) falhar(error);
  },
  entrarComGoogle: () => entrarComOAuth('google'),
  async terminarSessao() {
    // Melhor esforço: este aparelho deixa de receber os avisos desta conta. Se falhar (sem rede), o
    // token fica lembrado para a próxima tentativa, e passa para a conta seguinte que aqui entrar
    // (`register_device`).
    const token = await tokenLembrado();
    if (token) {
      try {
        const { error: e } = await supabase.from('devices').delete().eq('token', token);
        if (!e) await lembrarToken(null);
      } catch {
        // não bloqueia a saída
      }
    }
    const { error } = await supabase.auth.signOut();
    if (error) falhar(error);
    cacheUrls.limpar();
  },

  // --- perfil ---
  async meuPerfil() {
    return perfilDoUtilizador(await userId());
  },
  async guardarPerfil(nome, tratamento, fuso) {
    const r = await supabase.rpc('save_profile', { p_name: nome, p_pronoun: tratamentoParaBd(tratamento), p_timezone: fuso });
    return perfilDe(ok(r) as LinhaPerfil);
  },
  async atualizarLembrete(ativo, hora) {
    const uid = await userId();
    const r = await supabase
      .from('profiles')
      .update({ reminder_enabled: ativo, reminder_time: hora })
      .eq('user_id', uid)
      .select('*')
      .single();
    return perfilDe(ok(r) as LinhaPerfil);
  },

  // --- espaço ---
  async meuEspaco() {
    const uid = await userId();
    const m = ok(
      await supabase.from('members').select('space_id').eq('user_id', uid).eq('status', 'active').maybeSingle(),
    );
    if (!m) return null;
    const espacoId = m.space_id as string;
    const [e, outro, eu] = await Promise.all([
      supabase.from('spaces').select('*').eq('id', espacoId).single(),
      supabase.from('members').select('user_id').eq('space_id', espacoId).eq('status', 'active').neq('user_id', uid).maybeSingle(),
      perfilDoUtilizador(uid),
    ]);
    const espaco = espacoDe(ok(e) as LinhaEspaco);
    const parId = ok(outro)?.user_id as string | undefined;
    const par = parId ? await perfilDoUtilizador(parId) : null;
    if (!eu) throw new ErroApp('sem_perfil');
    return { espaco, par, eu };
  },
  async espacosAnteriores() {
    const uid = await userId();
    const ms = ok(await supabase.from('members').select('space_id').eq('user_id', uid).eq('status', 'archived'));
    const ids = (ms ?? []).map((x) => x.space_id as string);
    if (ids.length === 0) return [];
    const es = ok(await supabase.from('spaces').select('*').in('id', ids).order('created_at', { ascending: false }));
    return (es as LinhaEspaco[]).map(espacoDe);
  },
  async criarEspaco() {
    return espacoDe(ok(await supabase.rpc('create_space')) as LinhaEspaco);
  },
  async entrarEspaco(codigo) {
    // Devolve `{space}` ou `{error}` (sem levantar, para o servidor poder contar as tentativas falhadas).
    const r = ok(await supabase.rpc('join_with_code', { p_code: codigo })) as { space?: LinhaEspaco; error?: string } | null;
    if (!r?.space) throw new ErroApp(r?.error ? codigoDaBd(r.error) : 'desconhecido');
    return espacoDe(r.space);
  },
  async definirInicioRelacao(dia) {
    const id = await espacoAtivoId();
    ok(await supabase.from('spaces').update({ relationship_start: dia }).eq('id', id).select('id').single());
  },
  async atualizarEspaco(campos) {
    const id = await espacoAtivoId();
    const r = await supabase.from('spaces').update(colunasDeEspaco(campos)).eq('id', id).select('*').single();
    return espacoDe(ok(r) as LinhaEspaco);
  },

  // --- diário ---
  async diasDiario({ espacoId, antes, procura }) {
    const r = await supabase.rpc('diary_days', {
      p_space: espacoId,
      p_before: antes,
      p_limit: 40,
      p_search: procura,
    });
    return ((ok(r) ?? []) as LinhaDia[]).map(diaDiarioDe);
  },
  async escreverDiario(dia, texto) {
    ok(await supabase.rpc('write_diary', { p_day: dia, p_text: texto }));
  },
  async diasJuntos(espacoId) {
    const r = await supabase.rpc('diary_stats', { p_space: espacoId });
    const linhas = (ok(r) ?? []) as { days_together: number }[];
    return linhas[0]?.days_together ?? 0;
  },

  // --- momentos ---
  async momentos(espacoId) {
    const id = espacoId ?? (await espacoAtivoId());
    const r = await supabase
      .from('moments')
      .select('*')
      .eq('space_id', id)
      .order('day', { ascending: false })
      .order('created_at', { ascending: false });
    return ((ok(r) ?? []) as LinhaMomento[]).map(momentoDe);
  },
  async guardarMomento({ id, ...campos }) {
    const linha = linhaDeMomento(campos);
    if (id) {
      const r = await supabase.from('moments').update(linha).eq('id', id).select('*').single();
      return momentoDe(ok(r) as LinhaMomento);
    }
    const [uid, espacoId] = await Promise.all([userId(), espacoAtivoId()]);
    const r = await supabase
      .from('moments')
      .insert({ ...linha, space_id: espacoId, author_id: uid })
      .select('*')
      .single();
    return momentoDe(ok(r) as LinhaMomento);
  },
  async apagarMomento(id) {
    const apagados = ok(await supabase.from('moments').delete().eq('id', id).select('id'));
    if (!apagados || apagados.length === 0) throw new ErroApp('nao_autorizado');
  },
  async enviarFoto(uriLocal, largura) {
    return enviarParaFotos(await redimensionar(uriLocal, largura), '');
  },
  async enviarIconeEspaco(uriLocal, largura) {
    return enviarParaFotos(await redimensionar(uriLocal, largura, LARGURA_ICONE), 'icone-');
  },
  async apagarFotos(caminhos) {
    if (caminhos.length === 0) return;
    const { data, error } = await supabase.storage.from('photos').remove(caminhos);
    if (error) falhar(error);
    if ((data ?? []).length !== caminhos.length) throw new ErroApp('nao_autorizado');
    cacheUrls.limpar(); // simples: recomeça a cache
  },
  async urlsFotos(caminhos) {
    const res: Record<string, string> = {};
    const emFalta: string[] = [];
    for (const c of new Set(caminhos)) {
      const u = cacheUrls.obter(c);
      if (u) res[c] = u;
      else emFalta.push(c);
    }
    if (emFalta.length > 0) {
      const { data, error } = await supabase.storage.from('photos').createSignedUrls(emFalta, VALIDADE_URL_S);
      if (error) falhar(error);
      for (const item of data ?? []) {
        if (item.path && item.signedUrl) {
          cacheUrls.guardar(item.path, item.signedUrl);
          res[item.path] = item.signedUrl;
        }
      }
    }
    return res;
  },

  // --- perguntas às cegas ---
  async perguntas() {
    // A RLS deixa passar o catálogo ativo e publicado e as perguntas de todos os meus espaços, também
    // os arquivados: aqui ficam só o catálogo (sem espaço) e as do espaço ativo.
    const espacoId = await espacoAtivoOuNenhum();
    const visiveis = supabase.from('questions').select('*');
    const r = await (espacoId ? visiveis.or(`space_id.is.null,space_id.eq.${espacoId}`) : visiveis.is('space_id', null))
      .order('deck')
      .order('position')
      .order('created_at');
    return ((ok(r) ?? []) as LinhaPergunta[]).map(perguntaDe);
  },
  async respostasPerguntas(espacoId) {
    const r = await supabase.rpc('question_answers_list', { p_space: espacoId });
    return ((ok(r) ?? []) as LinhaResposta[]).map(respostaDe);
  },
  async responderPergunta(perguntaId, texto) {
    ok(await supabase.rpc('answer_question', { p_question: perguntaId, p_text: texto }));
  },
  async criarPergunta(texto) {
    // O servidor também apara e verifica; aqui é para o erro dizer o que fazer.
    const limpo = texto.trim();
    if (limpo.length === 0) throw new ErroApp('texto_vazio');
    if (limpo.length > MAX_PERGUNTA_NOSSA) throw new ErroApp('texto_longo');
    const [uid, espacoId] = await Promise.all([userId(), espacoAtivoId()]);
    const r = await supabase
      .from('questions')
      .insert({ deck: 'custom', body: limpo, space_id: espacoId, author_id: uid })
      .select('*')
      .single();
    return perguntaDe(ok(r) as LinhaPergunta);
  },
  async apagarPergunta(id) {
    // A RLS só deixa apagar a quem a criou e enquanto ninguém respondeu: sem linhas, ficou.
    const apagadas = ok(await supabase.from('questions').delete().eq('id', id).select('id'));
    if (!apagadas || apagadas.length === 0) throw new ErroApp('pergunta_com_respostas');
  },
  async resumoNos() {
    const linhas = (ok(await supabase.rpc('nos_summary')) ?? []) as LinhaResumoNos[];
    return resumoNosDe(linhas[0]);
  },

  // --- objetivos e contagens ---
  async objetivos(espacoId) {
    const id = espacoId ?? (await espacoAtivoId());
    const r = await supabase.from('goals').select('*').eq('space_id', id).order('created_at', { ascending: false });
    return ((ok(r) ?? []) as LinhaObjetivo[]).map(objetivoDe);
  },
  async guardarObjetivo({ id, ...campos }) {
    // A base de dados guarda o texto como chega: é aqui que o título e a nota ficam aparados.
    const linha = linhaDeObjetivo(limparObjetivo(campos));
    if (id) {
      const r = await supabase.from('goals').update(linha).eq('id', id).select('*').single();
      return objetivoDe(ok(r) as LinhaObjetivo);
    }
    const [uid, espacoId] = await Promise.all([userId(), espacoAtivoId()]);
    const r = await supabase
      .from('goals')
      .insert({ ...linha, space_id: espacoId, author_id: uid })
      .select('*')
      .single();
    return objetivoDe(ok(r) as LinhaObjetivo);
  },
  async marcarObjetivo(id, cumprido) {
    // Só `done_at`: `done_by` é o servidor que escreve (e limpa), para ninguém cumprir em nome do outro.
    const r = await supabase
      .from('goals')
      .update({ done_at: cumprido ? new Date().toISOString() : null })
      .eq('id', id)
      .select('*')
      .single();
    return objetivoDe(ok(r) as LinhaObjetivo);
  },
  async apagarObjetivo(id) {
    // A RLS só deixa apagar a quem criou: sem linhas, ficou.
    const apagados = ok(await supabase.from('goals').delete().eq('id', id).select('id'));
    if (!apagados || apagados.length === 0) throw new ErroApp('nao_autorizado');
  },
  async contagens(espacoId) {
    const id = espacoId ?? (await espacoAtivoId());
    const r = await supabase.from('countdowns').select('*').eq('space_id', id).order('day').order('created_at');
    return ((ok(r) ?? []) as LinhaContagem[]).map(contagemDe);
  },
  async guardarContagem({ id, ...campos }) {
    const linha = linhaDeContagem(limparContagem(campos));
    if (id) {
      const r = await supabase.from('countdowns').update(linha).eq('id', id).select('*').single();
      return contagemDe(ok(r) as LinhaContagem);
    }
    const [uid, espacoId] = await Promise.all([userId(), espacoAtivoId()]);
    const r = await supabase
      .from('countdowns')
      .insert({ ...linha, space_id: espacoId, author_id: uid })
      .select('*')
      .single();
    return contagemDe(ok(r) as LinhaContagem);
  },
  async apagarContagem(id) {
    const apagadas = ok(await supabase.from('countdowns').delete().eq('id', id).select('id'));
    if (!apagadas || apagadas.length === 0) throw new ErroApp('nao_autorizado');
  },

  // --- cápsulas do tempo ---
  // Tudo pelas funções: a tabela não se lê nem se escreve diretamente, e é o servidor que esconde a
  // carta até ao dia (e que a apara e verifica os limites). Nada disto se guarda no aparelho.
  async capsulas(espacoId) {
    const r = await supabase.rpc('capsules_list', { p_space: espacoId });
    return ((ok(r) ?? []) as LinhaCapsula[]).map(capsulaDe);
  },
  async escreverCapsula(c) {
    return ok(await supabase.rpc('write_capsule', { p_title: c.titulo, p_body: c.texto, p_open_on: c.abreEm })) as string;
  },
  async editarCapsula(id, c) {
    ok(await supabase.rpc('update_capsule', { p_id: id, p_title: c.titulo, p_body: c.texto, p_open_on: c.abreEm }));
  },
  async apagarCapsula(id) {
    ok(await supabase.rpc('delete_capsule', { p_id: id }));
  },
  async abrirCapsula(id) {
    const linhas = (ok(await supabase.rpc('open_capsule', { p_id: id })) ?? []) as LinhaCapsula[];
    if (linhas.length === 0) throw new ErroApp('nao_encontrado');
    return capsulaDe(linhas[0]);
  },

  // --- conta ---
  async registarDispositivo(token, plataforma) {
    // Pela função (e não por upsert): se o token era de outra conta neste aparelho, passa para esta.
    const { error } = await supabase.rpc('register_device', { p_token: token, p_platform: plataforma });
    if (error) falhar(error);
    await lembrarToken(token);
  },
  async exportarMeusDados() {
    return ok(await supabase.rpc('export_my_data'));
  },
  async sairDoEspaco() {
    await chamarFuncao('leave-space');
  },
  async apagarConta() {
    const codigoApple = await codigoAppleParaRevogar();
    await chamarFuncao('delete-account', codigoApple ? { apple_code: codigoApple } : undefined);
    await lembrarToken(null); // os aparelhos da conta foram apagados com ela
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    cacheUrls.limpar();
  },
  async apagarPedeApple() {
    // Só serve para mostrar um aviso: se não der para saber, não se mostra.
    return contaAppleNoIphone().catch(() => false);
  },
};
