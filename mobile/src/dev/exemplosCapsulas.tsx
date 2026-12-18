// Estados de exemplo das cápsulas do tempo para /dev/ecra (dados fictícios, sem backend):
// nome=capsulas&estado= lista | vazia | sem-par | fechada | por-abrir | aberta | minha | escrever | escrever-erro
import { traduzirErro, type Capsula as TipoCapsula } from '../api';
import { Capsula } from '../ecras/Capsula';
import { Capsulas } from '../ecras/Capsulas';
import { EditorCapsula, formCapsulaVazia } from '../ecras/EditorCapsula';
import { hojeLocal, paraCampoData } from '../lib/datas';
import { t } from '../textos';

const nada = () => {};
const EU = 'u-roberto';
const PAR = 'u-marina';
const NOMES: Record<string, string> = { [EU]: 'Roberto', [PAR]: 'Marina' };
const nomeDe = (id: string | null) => (id ? (NOMES[id] ?? null) : null);

/** AAAA-MM-DD daqui a `n` dias (negativo = já passou). */
function daquiA(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const k = (id: string, titulo: string, x: Partial<TipoCapsula> = {}): TipoCapsula => ({
  id,
  autorId: PAR,
  destinatarioId: EU,
  titulo,
  texto: null,
  abreEm: daquiA(58),
  abertaEm: null,
  criadaEm: `${daquiA(-20)}T09:00:00.000Z`,
  pronta: false,
  editavel: false,
  ...x,
});

const CARTA =
  'Roberto, escrevo isto na varanda, contigo a dormir lá dentro. Quando abrires, lembra-te de que hoje fui muito feliz ao teu lado.\n\nGuarda-me um abraço para quando chegar a casa. E não te esqueças de regar o manjericão.';

const CAPSULAS: TipoCapsula[] = [
  // Pronta por abrir: a carta já vem do servidor, mas o ecrã só a mostra depois de "Abrir".
  k('k1', 'Para abrires num dia qualquer', { abreEm: daquiA(-1), pronta: true, texto: CARTA }),
  k('k2', 'Para o Dia dos Namorados'),
  k('k3', 'Para quando fizermos dois anos de casa nova, com tudo arrumado', { abreEm: daquiA(240) }),
  k('k4', 'Do verão passado', { abreEm: daquiA(-27), pronta: true, abertaEm: `${daquiA(-26)}T12:00:00.000Z`, texto: CARTA }),
  k('k5', 'Para os teus anos', { autorId: EU, destinatarioId: PAR, abreEm: daquiA(120), texto: 'Parabéns, meu amor. Este ano a festa é surpresa, por isso faz de conta que não leste isto.', editavel: true }),
  k('k6', 'Para a semana difícil', { autorId: EU, destinatarioId: PAR, abreEm: daquiA(-2), texto: 'Vai correr bem. E se não correr, estou cá.' }),
  k('k7', 'Do nosso primeiro mês', { autorId: EU, destinatarioId: PAR, abreEm: daquiA(-60), abertaEm: `${daquiA(-59)}T12:00:00.000Z`, texto: 'Já passou um mês e ainda me rio sozinho no comboio.' }),
];

export function CapsulasExemplo({ estado }: { estado: string }) {
  if (estado.startsWith('escrever')) {
    const erro = estado === 'escrever-erro';
    return (
      <EditorCapsula
        editar={false}
        // Com erro: hoje ainda não serve (é de amanhã em diante).
        inicial={erro ? { titulo: 'Para os teus anos', texto: 'Parabéns, meu amor.', data: paraCampoData(hojeLocal()) } : formCapsulaVazia()}
        hoje={hojeLocal()}
        dataGuardada={null}
        par={{ nome: 'Marina' }}
        podeApagar={false}
        aoGuardar={async () => {}}
        aoApagar={async () => {}}
        erroDe={traduzirErro}
        aoFechar={nada}
        errosIniciais={erro ? { data: t('erro_data_fora_do_limite') } : undefined}
      />
    );
  }
  const uma = { fechada: 'k2', 'por-abrir': 'k1', aberta: 'k4', minha: 'k5' }[estado];
  if (uma) {
    return (
      <Capsula
        capsula={CAPSULAS.find((x) => x.id === uma) ?? null}
        euId={EU}
        nomeDe={nomeDe}
        hoje={hojeLocal()}
        fechado={false}
        aCarregar={false}
        erro={null}
        aoRecarregar={nada}
        aoAbrir={async () => ({ ...CAPSULAS[0], abertaEm: new Date().toISOString() })}
        aoEditar={nada}
        aoApagar={async () => {}}
        erroDe={traduzirErro}
        aoVoltar={nada}
      />
    );
  }
  const semPar = estado === 'sem-par';
  return (
    <Capsulas
      capsulas={estado === 'lista' ? CAPSULAS : []}
      euId={EU}
      nomeDe={nomeDe}
      par={semPar ? null : { nome: 'Marina' }}
      codigo="K7MQ2P"
      hoje={hojeLocal()}
      fechado={false}
      aCarregar={false}
      erro={null}
      aoRecarregar={nada}
      aoEscrever={nada}
      aoVer={nada}
      aoEnviarCodigo={nada}
      aoVoltar={nada}
    />
  );
}
