import { View } from 'react-native';
import { t } from '../textos';
import { useTema } from '../tema';
import { Botao, Campo, Codigo, Ecra } from '../ui';
import { Acoes, ErroGeral, Heroi } from './comum';

export type FaseEspaco = 'escolher' | 'codigo' | 'criado';

export type PropsEspaco = {
  fase: FaseEspaco;
  /** Código do espaço criado (fase `criado`). */
  codigoCriado?: string | null;
  /** Código escrito (fase `codigo`). */
  codigo: string;
  aoMudarCodigo: (s: string) => void;
  erro?: string | null;
  aCarregar?: boolean;
  aoCriar: () => void;
  aoTenhoCodigo: () => void;
  aoEntrar: () => void;
  aoVoltar: () => void;
  aoEnviar: () => void;
  aoContinuar: () => void;
};

/** Primeira vez: criar o espaço (e enviar o código ao par) ou entrar com o código do par. */
export function PrimeiraVezEspaco(p: PropsEspaco) {
  const { d } = useTema();
  const { esp } = d;

  if (p.fase === 'criado') {
    return (
      <Ecra centrar espaco={esp.xxl}>
        <Heroi titulo={t('espaco_criado_titulo')} subtitulo={t('espaco_criado_subtitulo')} />
        <Codigo codigo={p.codigoCriado ?? ''} testID="codigo-criado" />
        <Acoes>
          <Botao titulo={t('espaco_enviar')} icone="partilhar" aoPremir={p.aoEnviar} />
          <Botao titulo={t('espaco_continuar')} variante="neutro" aoPremir={p.aoContinuar} aCarregar={p.aCarregar} />
          <ErroGeral texto={p.erro} />
        </Acoes>
      </Ecra>
    );
  }

  if (p.fase === 'codigo') {
    return (
      <Ecra centrar espaco={esp.xxl}>
        <Heroi titulo={t('espaco_codigo_titulo')} subtitulo={t('espaco_codigo_subtitulo')} />
        <View style={{ gap: esp.l }}>
          <Campo
            variante="codigo"
            rotulo={t('espaco_codigo')}
            valor={p.codigo}
            aoMudar={p.aoMudarCodigo}
            aoSubmeter={p.aoEntrar}
            erro={p.erro}
            placeholder={t('espaco_codigo_exemplo')}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="go"
            autoFocus
            testID="campo-codigo-espaco"
          />
          <Acoes>
            <Botao titulo={t('espaco_entrar')} aoPremir={p.aoEntrar} aCarregar={p.aCarregar} />
            <Botao titulo={t('espaco_voltar')} variante="neutro" aoPremir={p.aoVoltar} desativado={p.aCarregar} />
          </Acoes>
        </View>
      </Ecra>
    );
  }

  return (
    <Ecra centrar espaco={esp.xxl}>
      <Heroi titulo={t('espaco_titulo')} subtitulo={t('espaco_subtitulo')} />
      <Acoes>
        <Botao titulo={t('espaco_criar')} aoPremir={p.aoCriar} aCarregar={p.aCarregar} />
        <Botao titulo={t('espaco_tenho_codigo')} variante="neutro" aoPremir={p.aoTenhoCodigo} desativado={p.aCarregar} />
        <ErroGeral texto={p.erro} />
      </Acoes>
    </Ecra>
  );
}
