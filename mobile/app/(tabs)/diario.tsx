// Diário a dois: liga o useDiario ao ecrã (src/ecras/Diario.tsx) e à folha de escrever.
import { useCallback, useState } from 'react';
import { Share } from 'react-native';
import { FolhaEscrever } from '../../src/diario/FolhaEscrever';
import { useDiario } from '../../src/diario/useDiario';
import { Diario } from '../../src/ecras/Diario';
import { useEspaco } from '../../src/estado/espaco';
import { useOfertaAvisos } from '../../src/estado/ofertaAvisos';
import { t } from '../../src/textos';
import { nomeDoEspaco } from '../../src/lib/espaco';
import { IconeDoEspaco } from '../../src/nos/IconeEspaco';

const SEM_NOME = { nome: '' };

export default function DiarioRota() {
  const { espaco, eu, par } = useEspaco();
  const diario = useDiario(espaco?.id);
  const { oferecer, folha: folhaAvisos } = useOfertaAvisos();
  const [aEscrever, setAEscrever] = useState<string | null>(null);
  const [aPuxar, setAPuxar] = useState(false);
  const { escrever, recarregar, procurar, carregarMais } = diario;

  const aoEscrever = useCallback((dia: string) => setAEscrever(dia), []);
  const aoGuardar = useCallback(
    async (dia: string, texto: string) => {
      await escrever(dia, texto);
      // A folha dos avisos só aparece uma vez por conta (useOfertaAvisos decide).
      void oferecer();
    },
    [escrever, oferecer],
  );
  const aoRecarregar = useCallback(async () => {
    setAPuxar(true);
    await recarregar();
    setAPuxar(false);
  }, [recarregar]);
  const codigo = espaco?.codigo ?? null;
  const aoEnviarCodigo = useCallback(() => {
    if (codigo) void Share.share({ message: t('espaco_partilha', { codigo }) }).catch(() => {});
  }, [codigo]);

  const { hoje } = diario;
  const atual = aEscrever ? (diario.dias.find((d) => d.dia === aEscrever)?.meuTexto ?? null) : null;
  return (
    <Diario
      nome={nomeDoEspaco(espaco)}
      icone={<IconeDoEspaco tamanho={32} />}
      eu={eu ?? SEM_NOME}
      par={par}
      fechado={espaco?.fechado ?? false}
      codigo={codigo}
      dias={diario.dias}
      hoje={hoje}
      diasJuntos={diario.diasJuntos}
      procura={diario.procura}
      primeiraCarga={diario.primeiraCarga}
      aCarregarMais={diario.aCarregarMais}
      aRecarregar={aPuxar}
      erro={diario.erro}
      aoProcurar={procurar}
      aoEscrever={aoEscrever}
      aoChegarAoFim={carregarMais}
      aoRecarregar={aoRecarregar}
      aoEnviarCodigo={aoEnviarCodigo}
    >
      <FolhaEscrever dia={aEscrever} hoje={hoje} par={par} textoAtual={atual} aoGuardar={aoGuardar} aoFechar={() => setAEscrever(null)} />
      {folhaAvisos}
    </Diario>
  );
}
