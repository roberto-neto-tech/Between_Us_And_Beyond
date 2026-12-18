import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { api, traduzirErro } from '../src/api';
import { Entrar, type AcaoEntrar, type FaseEntrar } from '../src/ecras/Entrar';
import { codigoEmailCompleto, emailValido, normalizarCodigoEmail } from '../src/estado/validar';
import { t } from '../src/textos';

// Liga o ecrã à api. Quando a sessão abre, o _layout leva para o passo seguinte.
export default function EntrarRota() {
  const [fase, setFase] = useState<FaseEntrar>('email');
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [erroCampo, setErroCampo] = useState<string | null>(null);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [aCarregar, setACarregar] = useState<AcaoEntrar | null>(null);
  const [mostrarApple, setMostrarApple] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    AppleAuthentication.isAvailableAsync()
      .then(setMostrarApple)
      .catch(() => setMostrarApple(false));
  }, []);

  async function correr(acao: AcaoEntrar, f: () => Promise<void>) {
    const doCampo = acao !== 'apple' && acao !== 'google';
    setErroCampo(null);
    setAviso(null);
    setErroGeral(null);
    setACarregar(acao);
    try {
      await f();
    } catch (e) {
      (doCampo ? setErroCampo : setErroGeral)(traduzirErro(e));
    } finally {
      setACarregar(null);
    }
  }

  const emailLimpo = email.trim().toLowerCase();

  return (
    <Entrar
      fase={fase}
      email={email}
      aoMudarEmail={(s) => {
        setEmail(s);
        setErroCampo(null);
      }}
      codigo={codigo}
      aoMudarCodigo={(s) => {
        setCodigo(normalizarCodigoEmail(s));
        setErroCampo(null);
        setAviso(null);
      }}
      erroCampo={erroCampo}
      erroGeral={erroGeral}
      avisoCodigo={aviso}
      aCarregar={aCarregar}
      mostrarApple={mostrarApple}
      aoApple={() => correr('apple', () => api.entrarComApple())}
      aoGoogle={() => correr('google', () => api.entrarComGoogle())}
      aoEnviarCodigo={() => {
        if (!emailValido(emailLimpo)) return setErroCampo(t('erro_email_invalido'));
        void correr('email', async () => {
          await api.enviarCodigoEmail(emailLimpo);
          setCodigo('');
          setFase('codigo');
        });
      }}
      aoEntrar={() => {
        if (!codigoEmailCompleto(codigo)) return setErroCampo(t('erro_codigo_email_incompleto'));
        void correr('codigo', () => api.confirmarCodigoEmail(emailLimpo, codigo));
      }}
      aoReenviar={() =>
        correr('reenviar', async () => {
          await api.enviarCodigoEmail(emailLimpo);
          setCodigo('');
          setAviso(t('entrar_reenviado'));
        })
      }
      aoOutroEmail={() => {
        setErroCampo(null);
        setAviso(null);
        setCodigo('');
        setFase('email');
      }}
    />
  );
}
