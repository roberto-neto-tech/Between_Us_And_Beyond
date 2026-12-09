import type { Api } from './api';
import { ErroApp } from './erros';

// Provisório: a demonstração a sério chega na Task 16.
const indisponivel = (): never => {
  throw new ErroApp('demo_indisponivel');
};

export const apiDemo: Api = {
  sessao: async () => indisponivel(),
  aoMudarSessao: () => indisponivel(),
  enviarCodigoEmail: async () => indisponivel(),
  confirmarCodigoEmail: async () => indisponivel(),
  entrarComApple: async () => indisponivel(),
  entrarComGoogle: async () => indisponivel(),
  terminarSessao: async () => indisponivel(),
  meuPerfil: async () => indisponivel(),
  guardarPerfil: async () => indisponivel(),
  atualizarLembrete: async () => indisponivel(),
  meuEspaco: async () => indisponivel(),
  espacosAnteriores: async () => indisponivel(),
  criarEspaco: async () => indisponivel(),
  entrarEspaco: async () => indisponivel(),
  definirInicioRelacao: async () => indisponivel(),
  atualizarEspaco: async () => indisponivel(),
  diasDiario: async () => indisponivel(),
  escreverDiario: async () => indisponivel(),
  diasJuntos: async () => indisponivel(),
  momentos: async () => indisponivel(),
  guardarMomento: async () => indisponivel(),
  apagarMomento: async () => indisponivel(),
  enviarFoto: async () => indisponivel(),
  enviarIconeEspaco: async () => indisponivel(),
  apagarFotos: async () => indisponivel(),
  urlsFotos: async () => indisponivel(),
  registarDispositivo: async () => indisponivel(),
  exportarMeusDados: async () => indisponivel(),
  sairDoEspaco: async () => indisponivel(),
  apagarConta: async () => indisponivel(),
};
