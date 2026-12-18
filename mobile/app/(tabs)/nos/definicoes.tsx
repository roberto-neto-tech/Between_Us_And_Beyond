// Definições: perfil (guardarPerfil), lembrete (atualizarLembrete), aparência e conta.
import { useRouter } from 'expo-router';
import { api, traduzirErro } from '../../../src/api';
import { Definicoes } from '../../../src/ecras/Definicoes';
import { useEspaco } from '../../../src/estado/espaco';
import { fusoAparelho } from '../../../src/lib/datas';
import { useTema } from '../../../src/tema';

export default function DefinicoesRota() {
  const router = useRouter();
  const { eu, recarregar } = useEspaco();
  const { temas, temaId } = useTema();
  const voltar = () => (router.canGoBack() ? router.back() : router.replace('/nos'));
  if (!eu) return null;
  return (
    <Definicoes
      nome={eu.nome}
      tratamento={eu.tratamento}
      lembreteAtivo={eu.lembreteAtivo}
      lembreteHora={eu.lembreteHora}
      tema={temas.find((x) => x.id === temaId)?.nome ?? ''}
      aoGuardarPerfil={async (nome, tratamento) => {
        await api.guardarPerfil(nome, tratamento, eu.fuso || fusoAparelho());
        await recarregar();
      }}
      aoMudarLembrete={async (ativo, hora) => {
        await api.atualizarLembrete(ativo, hora);
        await recarregar();
      }}
      aoAparencia={() => router.push('/nos/aparencia')}
      aoParametros={() => router.push('/nos/parametros')}
      aoTerminarSessao={() => api.terminarSessao()}
      aoSairEspaco={() => router.push({ pathname: '/nos/sair', params: { modo: 'sair' } })}
      aoApagarConta={() => router.push({ pathname: '/nos/sair', params: { modo: 'apagar' } })}
      aoVoltar={voltar}
      erroDe={traduzirErro}
    />
  );
}
