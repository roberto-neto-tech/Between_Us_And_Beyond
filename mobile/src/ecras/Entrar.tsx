import * as AppleAuthentication from 'expo-apple-authentication';
import { View } from 'react-native';
import { t } from '../textos';
import { useTema } from '../tema';
import { Botao, Campo, Ecra } from '../ui';
import { Acoes, Divisor, ErroGeral, Heroi } from './comum';

export type FaseEntrar = 'email' | 'codigo';
export type AcaoEntrar = 'apple' | 'google' | 'email' | 'codigo';

export type PropsEntrar = {
  fase: FaseEntrar;
  email: string;
  aoMudarEmail: (s: string) => void;
  codigo: string;
  aoMudarCodigo: (s: string) => void;
  /** Erro do campo visível (email ou código). */
  erroCampo?: string | null;
  /** Erro da Apple/Google (por baixo desses botões). */
  erroGeral?: string | null;
  aCarregar?: AcaoEntrar | null;
  /** Só no iOS, e só se `AppleAuthentication.isAvailableAsync()` disser que sim. */
  mostrarApple: boolean;
  aoApple: () => void;
  aoGoogle: () => void;
  aoEnviarCodigo: () => void;
  aoEntrar: () => void;
  aoOutroEmail: () => void;
};

/** Ecrã de entrar: Apple (iOS), Google e email com código de 6 dígitos. */
export function Entrar(p: PropsEntrar) {
  const { d, escuro } = useTema();
  const { esp, alt, raio } = d;
  const ocupado = !!p.aCarregar;

  if (p.fase === 'codigo') {
    return (
      <Ecra centrar espaco={esp.xxl}>
        <Heroi titulo={t('entrar_codigo_titulo')} subtitulo={t('entrar_codigo_enviado', { email: p.email.trim() })} />
        <View style={{ gap: esp.l }}>
          <Campo
            variante="codigo"
            rotulo={t('entrar_codigo')}
            valor={p.codigo}
            aoMudar={p.aoMudarCodigo}
            aoSubmeter={p.aoEntrar}
            erro={p.erroCampo}
            placeholder="000000"
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={6}
            returnKeyType="done"
            autoFocus
            testID="campo-codigo"
          />
          <Acoes>
            <Botao titulo={t('entrar_entrar')} aoPremir={p.aoEntrar} aCarregar={p.aCarregar === 'codigo'} desativado={ocupado} />
            <Botao titulo={t('entrar_outro_email')} variante="neutro" aoPremir={p.aoOutroEmail} desativado={ocupado} />
          </Acoes>
        </View>
      </Ecra>
    );
  }

  return (
    <Ecra centrar espaco={esp.xxl}>
      <Heroi titulo={t('nomeApp')} subtitulo={t('entrar_subtitulo')} />
      <View style={{ gap: esp.xl }}>
        <Acoes>
          {p.mostrarApple ? (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={
                escuro ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
              }
              testID="botao-apple"
              cornerRadius={raio.botao}
              style={{ height: alt.botao, width: '100%' }}
              onPress={() => {
                if (!ocupado) p.aoApple();
              }}
            />
          ) : null}
          <Botao
            titulo={t('entrar_google')}
            variante="neutro"
            logo="google"
            aoPremir={p.aoGoogle}
            aCarregar={p.aCarregar === 'google'}
            desativado={ocupado}
          />
          <ErroGeral texto={p.erroGeral} />
        </Acoes>
        <Divisor texto={t('entrar_ou')} />
        <View style={{ gap: esp.l }}>
          <Campo
            rotulo={t('entrar_email')}
            valor={p.email}
            aoMudar={p.aoMudarEmail}
            aoSubmeter={p.aoEnviarCodigo}
            erro={p.erroCampo}
            placeholder={t('entrar_email_exemplo')}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="send"
            testID="campo-email"
          />
          <Botao titulo={t('entrar_enviar_codigo')} aoPremir={p.aoEnviarCodigo} aCarregar={p.aCarregar === 'email'} desativado={ocupado} />
        </View>
      </View>
    </Ecra>
  );
}
