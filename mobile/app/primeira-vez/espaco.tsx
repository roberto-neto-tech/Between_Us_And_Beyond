import { useState } from 'react';
import { Share } from 'react-native';
import { api, traduzirErro } from '../../src/api';
import { PrimeiraVezEspaco, type FaseEspaco } from '../../src/ecras/PrimeiraVezEspaco';
import { useEspaco } from '../../src/estado/espaco';
import { codigoEspacoCompleto, normalizarCodigoEspaco } from '../../src/estado/validar';
import { t } from '../../src/textos';

// Liga o ecrã à api. Depois de entrar (ou de "Continuar sem esperar"), `recarregar` traz o espaço
// e o _layout leva para o diário.
export default function EspacoRota() {
  const { recarregar } = useEspaco();
  const [fase, setFase] = useState<FaseEspaco>('escolher');
  const [codigo, setCodigo] = useState('');
  const [criado, setCriado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aCarregar, setACarregar] = useState(false);

  const mudarFase = (f: FaseEspaco) => {
    setErro(null);
    setFase(f);
  };

  async function correr(f: () => Promise<void>) {
    setErro(null);
    setACarregar(true);
    try {
      await f();
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setACarregar(false);
    }
  }

  return (
    <PrimeiraVezEspaco
      fase={fase}
      codigoCriado={criado}
      codigo={codigo}
      aoMudarCodigo={(s) => {
        setCodigo(normalizarCodigoEspaco(s));
        setErro(null);
      }}
      erro={erro}
      aCarregar={aCarregar}
      aoCriar={() =>
        correr(async () => {
          const e = await api.criarEspaco();
          setCriado(e.codigo);
          setFase('criado');
        })
      }
      aoTenhoCodigo={() => mudarFase('codigo')}
      aoVoltar={() => mudarFase('escolher')}
      aoEntrar={() => {
        if (!codigoEspacoCompleto(codigo)) return setErro(t('erro_codigo_espaco_incompleto'));
        void correr(async () => {
          await api.entrarEspaco(codigo);
          await recarregar();
        });
      }}
      aoEnviar={() => {
        if (criado) void Share.share({ message: t('espaco_partilha', { codigo: criado }) }).catch(() => {});
      }}
      aoContinuar={() => correr(recarregar)}
    />
  );
}
