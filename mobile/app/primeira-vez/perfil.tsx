import { useState } from 'react';
import { api, traduzirErro, type Tratamento } from '../../src/api';
import { PrimeiraVezPerfil } from '../../src/ecras/PrimeiraVezPerfil';
import { useEspaco } from '../../src/estado/espaco';
import { nomeLimpo } from '../../src/estado/validar';
import { fusoAparelho } from '../../src/lib/datas';
import { t } from '../../src/textos';

// Guarda o perfil e recarrega: o _layout leva para o passo do espaço.
export default function PerfilRota() {
  const { recarregar } = useEspaco();
  const [nome, setNome] = useState('');
  const [tratamento, setTratamento] = useState<Tratamento | null>(null);
  const [erroNome, setErroNome] = useState<string | null>(null);
  const [erroTratamento, setErroTratamento] = useState<string | null>(null);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [aCarregar, setACarregar] = useState(false);

  async function continuar() {
    const n = nomeLimpo(nome);
    setErroNome(n ? null : t('erro_nome_vazio'));
    setErroTratamento(tratamento ? null : t('erro_tratamento_vazio'));
    setErroGeral(null);
    if (!n || !tratamento) return;
    setACarregar(true);
    try {
      await api.guardarPerfil(n, tratamento, fusoAparelho());
      await recarregar();
    } catch (e) {
      setErroGeral(traduzirErro(e));
    } finally {
      setACarregar(false);
    }
  }

  return (
    <PrimeiraVezPerfil
      nome={nome}
      aoMudarNome={(s) => {
        setNome(s);
        setErroNome(null);
      }}
      tratamento={tratamento}
      aoEscolherTratamento={(v) => {
        setTratamento(v);
        setErroTratamento(null);
      }}
      erroNome={erroNome}
      erroTratamento={erroTratamento}
      erroGeral={erroGeral}
      aCarregar={aCarregar}
      aoContinuar={continuar}
    />
  );
}
