import { Text, View } from 'react-native';
import type { Tratamento } from '../api';
import { perguntaDiario } from '../lib/genero';
import { NOME_MAX, nomeLimpo } from '../estado/validar';
import { t } from '../textos';
import { useTema } from '../tema';
import { Botao, Campo, Ecra, Opcoes } from '../ui';
import { ErroGeral, Heroi } from './comum';

export type PropsPerfil = {
  nome: string;
  aoMudarNome: (s: string) => void;
  tratamento: Tratamento | null;
  aoEscolherTratamento: (t: Tratamento) => void;
  erroNome?: string | null;
  erroTratamento?: string | null;
  erroGeral?: string | null;
  aCarregar?: boolean;
  aoContinuar: () => void;
};

const OPCOES = [
  { valor: 'ele', texto: t('perfil_ele') },
  { valor: 'ela', texto: t('perfil_ela') },
  { valor: 'neutro', texto: t('perfil_neutro') },
] as const;

/** Primeira vez: nome (1–40) e tratamento (Ele / Ela / Neutro). */
export function PrimeiraVezPerfil(p: PropsPerfil) {
  const { c, d } = useTema();
  const { esp, tipo } = d;
  const nome = nomeLimpo(p.nome);
  return (
    <Ecra centrar espaco={esp.xxl}>
      <Heroi titulo={t('perfil_titulo')} subtitulo={t('perfil_subtitulo')} />
      <View style={{ gap: esp.xl }}>
        <Campo
          rotulo={t('perfil_nome')}
          valor={p.nome}
          aoMudar={p.aoMudarNome}
          erro={p.erroNome}
          placeholder={t('perfil_nome_exemplo')}
          maxLength={NOME_MAX}
          autoCapitalize="words"
          textContentType="givenName"
          autoComplete="given-name"
          returnKeyType="done"
          testID="campo-nome"
        />
        <View style={{ gap: esp.s }}>
          <Opcoes
            rotulo={t('perfil_tratamento')}
            opcoes={OPCOES}
            valor={p.tratamento}
            aoEscolher={p.aoEscolherTratamento}
            erro={p.erroTratamento}
            testID="tratamento"
          />
          {nome && p.tratamento && !p.erroTratamento ? (
            <Text style={{ ...tipo.ajuda, color: c.suave }}>{t('perfil_exemplo', { frase: perguntaDiario(nome, p.tratamento) })}</Text>
          ) : null}
        </View>
        <View style={{ gap: esp.m }}>
          <Botao titulo={t('perfil_continuar')} aoPremir={p.aoContinuar} aCarregar={p.aCarregar} />
          <ErroGeral texto={p.erroGeral} />
        </View>
      </View>
    </Ecra>
  );
}
