import type { FunctionsHttpError } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator } from 'expo-image-manipulator';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { supabase } from '../lib/supabase';
import { LARGURA_ICONE, LARGURA_MAX, prepararFoto } from '../momentos/fotos';
import type { Api } from './api';
import { criarCacheUrls } from './cacheUrls';
import { ErroApp, codigoDe, eErroDeRede } from './erros';
import { erroAoConfirmarCodigo, erroAoEnviarCodigo } from './errosAuth';
import {
  colunasDeEspaco,
  diaDiarioDe,
  espacoDe,
  linhaDeMomento,
  momentoDe,
  perfilDe,
  type LinhaDia,
  type LinhaEspaco,
  type LinhaMomento,
  type LinhaPerfil,
} from './mapeadores';

WebBrowser.maybeCompleteAuthSession();

const VALIDADE_URL_S = 3600;

const cacheUrls = criarCacheUrls();

// Último token de avisos registado neste aparelho (para o apagar ao terminar a sessão).
let ultimoToken: string | null = null;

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

async function espacoAtivoId(): Promise<string> {
  const uid = await userId();
  const r = await supabase.from('membros').select('espaco_id').eq('user_id', uid).eq('estado', 'ativo').maybeSingle();
  const d = ok(r);
  if (!d) throw new ErroApp('sem_espaco');
  return d.espaco_id as string;
}

async function chamarFuncao(nome: string): Promise<void> {
  const { error } = await supabase.functions.invoke(nome, { method: 'POST' });
  if (!error) return;
  // Erros HTTP das funções trazem `{erro: codigo}` no corpo.
  const resp = (error as FunctionsHttpError).context;
  if (resp && typeof resp.json === 'function') {
    try {
      const corpo = (await resp.json()) as { erro?: string };
      if (corpo?.erro) throw new ErroApp(corpo.erro);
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

/** Prepara a foto (até `max` px, JPEG 0,8) antes de enviar. Sem a largura, lê-a da própria imagem. */
async function redimensionar(uri: string, largura?: number, max = LARGURA_MAX): Promise<string> {
  const l = largura ?? (await ImageManipulator.manipulate(uri).renderAsync()).width;
  return prepararFoto(uri, l, max);
}

/** Envia uma foto já preparada para o bucket `fotos`, em `{espaco}/{eu}/{prefixo}{uuid}.jpg`. */
async function enviarParaFotos(uri: string, prefixo: string): Promise<string> {
  const [uid, espacoId] = await Promise.all([userId(), espacoAtivoId()]);
  const bytes = await new File(uri).arrayBuffer();
  const caminho = `${espacoId}/${uid}/${prefixo}${Crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('fotos').upload(caminho, bytes, {
    contentType: 'image/jpeg',
    upsert: false,
  });
  if (error) falhar(error);
  return caminho;
}

async function perfilDoUtilizador(uid: string): Promise<ReturnType<typeof perfilDe> | null> {
  const r = await supabase.from('perfis').select('*').eq('user_id', uid).maybeSingle();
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
    // Melhor esforço: o token é chave primária, por isso tem de sair antes de outra conta o registar.
    if (ultimoToken) {
      try {
        await supabase.from('dispositivos').delete().eq('token', ultimoToken);
      } catch {
        // não bloqueia a saída
      }
      ultimoToken = null;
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
    const r = await supabase.rpc('guardar_perfil', { p_nome: nome, p_tratamento: tratamento, p_fuso: fuso });
    return perfilDe(ok(r) as LinhaPerfil);
  },
  async atualizarLembrete(ativo, hora) {
    const uid = await userId();
    const r = await supabase
      .from('perfis')
      .update({ lembrete_ativo: ativo, lembrete_hora: hora })
      .eq('user_id', uid)
      .select('*')
      .single();
    return perfilDe(ok(r) as LinhaPerfil);
  },

  // --- espaço ---
  async meuEspaco() {
    const uid = await userId();
    const m = ok(
      await supabase.from('membros').select('espaco_id').eq('user_id', uid).eq('estado', 'ativo').maybeSingle(),
    );
    if (!m) return null;
    const espacoId = m.espaco_id as string;
    const [e, outro, eu] = await Promise.all([
      supabase.from('espacos').select('*').eq('id', espacoId).single(),
      supabase.from('membros').select('user_id').eq('espaco_id', espacoId).eq('estado', 'ativo').neq('user_id', uid).maybeSingle(),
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
    const ms = ok(await supabase.from('membros').select('espaco_id').eq('user_id', uid).eq('estado', 'arquivado'));
    const ids = (ms ?? []).map((x) => x.espaco_id as string);
    if (ids.length === 0) return [];
    const es = ok(await supabase.from('espacos').select('*').in('id', ids).order('criado_em', { ascending: false }));
    return (es as LinhaEspaco[]).map(espacoDe);
  },
  async criarEspaco() {
    return espacoDe(ok(await supabase.rpc('criar_espaco')) as LinhaEspaco);
  },
  async entrarEspaco(codigo) {
    return espacoDe(ok(await supabase.rpc('entrar_espaco', { p_codigo: codigo })) as LinhaEspaco);
  },
  async definirInicioRelacao(dia) {
    const id = await espacoAtivoId();
    ok(await supabase.from('espacos').update({ inicio_relacao: dia }).eq('id', id).select('id').single());
  },
  async atualizarEspaco(campos) {
    const id = await espacoAtivoId();
    const r = await supabase.from('espacos').update(colunasDeEspaco(campos)).eq('id', id).select('*').single();
    return espacoDe(ok(r) as LinhaEspaco);
  },

  // --- diário ---
  async diasDiario({ espacoId, antes, procura }) {
    const r = await supabase.rpc('dias_diario', {
      p_espaco: espacoId,
      p_antes: antes,
      p_limite: 40,
      p_procura: procura,
    });
    return ((ok(r) ?? []) as LinhaDia[]).map(diaDiarioDe);
  },
  async escreverDiario(dia, texto) {
    ok(await supabase.rpc('escrever_diario', { p_dia: dia, p_texto: texto }));
  },
  async diasJuntos(espacoId) {
    const r = await supabase.rpc('estatisticas_diario', { p_espaco: espacoId });
    const linhas = (ok(r) ?? []) as { dias_juntos: number }[];
    return linhas[0]?.dias_juntos ?? 0;
  },

  // --- momentos ---
  async momentos(espacoId) {
    const id = espacoId ?? (await espacoAtivoId());
    const r = await supabase
      .from('momentos')
      .select('*')
      .eq('espaco_id', id)
      .order('dia', { ascending: false })
      .order('criado_em', { ascending: false });
    return ((ok(r) ?? []) as LinhaMomento[]).map(momentoDe);
  },
  async guardarMomento({ id, ...campos }) {
    const linha = linhaDeMomento(campos);
    if (id) {
      const r = await supabase.from('momentos').update(linha).eq('id', id).select('*').single();
      return momentoDe(ok(r) as LinhaMomento);
    }
    const [uid, espacoId] = await Promise.all([userId(), espacoAtivoId()]);
    const r = await supabase
      .from('momentos')
      .insert({ ...linha, espaco_id: espacoId, autor_id: uid })
      .select('*')
      .single();
    return momentoDe(ok(r) as LinhaMomento);
  },
  async apagarMomento(id) {
    const apagados = ok(await supabase.from('momentos').delete().eq('id', id).select('id'));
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
    const { data, error } = await supabase.storage.from('fotos').remove(caminhos);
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
      const { data, error } = await supabase.storage.from('fotos').createSignedUrls(emFalta, VALIDADE_URL_S);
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

  // --- conta ---
  async registarDispositivo(token, plataforma) {
    const uid = await userId();
    const { error } = await supabase
      .from('dispositivos')
      .upsert({ token, user_id: uid, plataforma, atualizado_em: new Date().toISOString() }, { onConflict: 'token' });
    if (error) falhar(error);
    ultimoToken = token;
  },
  async exportarMeusDados() {
    return ok(await supabase.rpc('exportar_meus_dados'));
  },
  async sairDoEspaco() {
    await chamarFuncao('sair-do-espaco');
  },
  async apagarConta() {
    await chamarFuncao('apagar-conta');
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    cacheUrls.limpar();
  },
};
