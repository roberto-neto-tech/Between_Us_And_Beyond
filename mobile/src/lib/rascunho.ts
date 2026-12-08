// Rascunhos do diário, por conta e por dia, só neste aparelho (AsyncStorage).
// Sobrevivem a falhas de rede e a fechar a folha; apagam-se depois de gravar com sucesso.
import AsyncStorage from '@react-native-async-storage/async-storage';

let dono: string | null = null;

/** Conta a que os rascunhos pertencem (a sessão aberta). Sem conta, não se guarda nada. */
export function definirDonoRascunho(userId: string | null): void {
  dono = userId;
}

export const chaveRascunho = (userId: string, dia: string) => `rascunho:${userId}:${dia}`;

export async function guardarRascunho(dia: string, texto: string): Promise<void> {
  if (!dono) return;
  try {
    if (texto.trim()) await AsyncStorage.setItem(chaveRascunho(dono, dia), texto);
    else await AsyncStorage.removeItem(chaveRascunho(dono, dia));
  } catch {
    // Sem armazenamento: o texto continua no campo.
  }
}

export async function lerRascunho(dia: string): Promise<string | null> {
  if (!dono) return null;
  try {
    return await AsyncStorage.getItem(chaveRascunho(dono, dia));
  } catch {
    return null;
  }
}

export async function apagarRascunho(dia: string): Promise<void> {
  if (!dono) return;
  try {
    await AsyncStorage.removeItem(chaveRascunho(dono, dia));
  } catch {
    // Fica um rascunho antigo: no pior caso aparece da próxima vez que se abrir este dia.
  }
}
