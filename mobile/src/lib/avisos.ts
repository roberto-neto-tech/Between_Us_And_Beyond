// Avisos no aparelho (push): permissão, registo do token, toques nos avisos e atualização do diário.
// Os avisos vêm da função `send-notifications` com `data: {kind, day}` (partner_wrote | revealed | reminder)
// e, nos das perguntas (partner_answered | answers_revealed), também `question_id`.
// Os das cápsulas (capsule_ready | capsule_opened) só trazem o tipo: o toque abre a lista das cápsulas.
// Nunca trazem texto escrito por alguém: aqui só se lê `kind`, `day` e `question_id`.
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import type { Href } from 'expo-router';
import { AndroidImportance } from 'expo-notifications';
import { AppState, Platform } from 'react-native';
import { api, type Plataforma } from '../api';
import { t } from '../textos';

export type DadosAviso = { tipo: string; dia?: string; perguntaId?: string };
export type ResultadoPermissao = 'ok' | 'recusado' | 'indisponivel';

const AVISOS_DE_PERGUNTAS = ['partner_answered', 'answers_revealed'];
const AVISOS_DE_CAPSULAS = ['capsule_ready', 'capsule_opened'];

/**
 * Os avisos das perguntas levam à pergunta (ou à lista, se não vier o id); os das cápsulas levam
 * sempre à lista das cápsulas, nunca a uma cápsula. Todos os outros levam
 * ao diário (é lá que se vê quem escreveu, o que foi revelado e o dia de hoje).
 */
export function destinoDoAviso(d: DadosAviso | null | undefined): Href {
  if (d && AVISOS_DE_PERGUNTAS.includes(d.tipo)) {
    return (d.perguntaId ? `/nos/perguntas/${encodeURIComponent(d.perguntaId)}` : '/nos/perguntas') as Href;
  }
  if (d && AVISOS_DE_CAPSULAS.includes(d.tipo)) return '/nos/capsulas' as Href;
  return '/(tabs)/diario';
}

/** Lê o tipo (`kind`), o dia (`day`) e a pergunta (`question_id`) do `data` de um aviso, ignorando tudo o resto. */
export function dadosDoAviso(data: unknown): DadosAviso {
  const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const dados: DadosAviso = { tipo: typeof d.kind === 'string' ? d.kind : '' };
  if (typeof d.day === 'string') dados.dia = d.day;
  if (typeof d.question_id === 'string') dados.perguntaId = d.question_id;
  return dados;
}

/** Canal de avisos no Android. O mesmo nome vai em `channelId` nas mensagens de `send-notifications` e em app.json (`defaultChannel`). */
export const CANAL_AVISOS = 'default';

function projectId(): string | undefined {
  const id = (Constants.expoConfig?.extra as { eas?: { projectId?: unknown } } | undefined)?.eas?.projectId;
  return typeof id === 'string' && id ? id : undefined;
}

/** Só há avisos num aparelho a sério (não na web nem no simulador) e com o projeto EAS configurado. */
export function avisosDisponiveis(): boolean {
  return Platform.OS !== 'web' && Device.isDevice && !!projectId();
}

/** A permissão já foi dada neste aparelho? (`false` se não houver avisos aqui.) */
export async function permissaoDada(): Promise<boolean> {
  if (!avisosDisponiveis()) return false;
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/**
 * Pede a permissão (se ainda não foi dada), obtém o token e regista este aparelho. Nunca lança.
 * `continuar` é perguntado antes de cada passo que fala com o servidor: se a sessão terminou
 * entretanto, devolve 'indisponivel' sem registar o token.
 */
export async function pedirPermissaoERegistar({ continuar = () => true }: { continuar?: () => boolean } = {}): Promise<ResultadoPermissao> {
  const id = projectId();
  if (!id || !avisosDisponiveis()) return 'indisponivel';
  try {
    // No Android 13+ o pedido de permissão só aparece depois de existir um canal.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CANAL_AVISOS, {
        name: t('avisos_canal'),
        importance: AndroidImportance.DEFAULT,
      });
    }
    let dada = (await Notifications.getPermissionsAsync()).granted;
    if (!dada) dada = (await Notifications.requestPermissionsAsync()).granted;
    if (!dada) return 'recusado';
    if (!continuar()) return 'indisponivel';
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
    if (!continuar()) return 'indisponivel';
    await api.registarDispositivo(token, Platform.OS as Plataforma);
    return 'ok';
  } catch {
    return 'indisponivel';
  }
}

// O aviso que abriu a app (com ela fechada) só é tratado uma vez, mesmo que se volte a ouvir.
const tratados = new Set<string>();

/** Chama `cb` quando a pessoa toca num aviso (também o que abriu a app). Devolve a função para parar. */
export function aoTocarAviso(cb: (dados: DadosAviso) => void): () => void {
  if (Platform.OS === 'web') return () => {};
  const tratar = (r: Notifications.NotificationResponse | null) => {
    if (!r) return;
    const id = r.notification.request.identifier;
    if (tratados.has(id)) return;
    tratados.add(id);
    cb(dadosDoAviso(r.notification.request.content.data));
  };
  const sub = Notifications.addNotificationResponseReceivedListener(tratar);
  try {
    tratar(Notifications.getLastNotificationResponse());
  } catch {
    // Sem aviso inicial (ou módulo indisponível): nada a fazer.
  }
  return () => sub.remove();
}

// ---- Atualizar o diário ----
// Um aviso recebido com a app aberta e o regresso ao primeiro plano pedem ao diário (e ao espaço)
// para recarregar. Vêm muitas vezes juntos (tocar num aviso abre a app): juntam-se num só pedido.
const ESPERA_MS = 400;
const ouvintes = new Set<() => void>();
let temporizador: ReturnType<typeof setTimeout> | null = null;

/** Ouve os pedidos de atualização do diário. Devolve a função para parar. */
export function aoAtualizarDiario(cb: () => void): () => void {
  ouvintes.add(cb);
  return () => {
    ouvintes.delete(cb);
  };
}

/** Pede uma atualização; pedidos seguidos (dentro de 400 ms) contam como um. */
export function pedirAtualizacaoDiario(): void {
  if (temporizador) clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    temporizador = null;
    for (const cb of [...ouvintes]) cb();
  }, ESPERA_MS);
}

/**
 * Liga os avisos enquanto a app está nos separadores: mostra os avisos que chegam com a app aberta,
 * pede atualização do diário quando chegam ou quando a app volta ao primeiro plano, e trata os toques.
 */
export function ligarAvisos({ aoTocar }: { aoTocar: (dados: DadosAviso) => void }): () => void {
  const parar: (() => void)[] = [];
  const estado = AppState.addEventListener('change', (s) => {
    if (s === 'active') pedirAtualizacaoDiario();
  });
  parar.push(() => estado.remove());
  if (Platform.OS !== 'web') {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
    // Ao sair dos separadores (ou terminar sessão), os avisos voltam ao comportamento por defeito.
    parar.push(() => Notifications.setNotificationHandler(null));
    const recebido = Notifications.addNotificationReceivedListener(() => pedirAtualizacaoDiario());
    parar.push(() => recebido.remove());
    parar.push(aoTocarAviso(aoTocar));
  }
  return () => parar.forEach((f) => f());
}
