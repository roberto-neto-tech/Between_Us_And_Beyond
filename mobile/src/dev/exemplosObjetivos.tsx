// Estados de exemplo dos objetivos e das contagens para /dev/ecra (dados fictícios, sem backend):
// nome=objetivos&estado= lista | lista-vazia | filtro | cumprido-folha | editor-novo | editor-par
// nome=contagens&estado= lista | hoje | vazia | editor (hoje: uma contagem e o aniversário no próprio dia)
import { traduzirErro, type Contagem, type Objetivo } from '../api';
import { Contagens } from '../ecras/Contagens';
import { EditorContagem } from '../ecras/EditorContagem';
import { EditorObjetivo } from '../ecras/EditorObjetivo';
import { Objetivos } from '../ecras/Objetivos';
import { hojeLocal } from '../lib/datas';
import { formDeContagem, formDeObjetivo, formObjetivoVazio } from '../objetivos/validar';

const nada = () => {};
const EU = 'u-roberto';
const PAR = 'u-marina';
const NOMES: Record<string, string> = { [EU]: 'Roberto', [PAR]: 'Marina' };

/** AAAA-MM-DD daqui a `n` dias (negativo = já passou). */
function daquiA(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** O dia e o mês de daqui a `n` dias, `anos` anos antes. */
const anosAntes = (n: number, anos: number) => `${Number(daquiA(n).slice(0, 4)) - anos}${daquiA(n).slice(4)}`;

const o = (id: string, titulo: string, categoria: Objetivo['categoria'], x: Partial<Objetivo> = {}): Objetivo => ({
  id,
  autorId: EU,
  titulo,
  categoria,
  nota: null,
  dataAlvo: null,
  cumpridoEm: null,
  cumpridoPor: null,
  criadoEm: '2026-12-10T09:00:00.000Z',
  ...x,
});

const OBJETIVOS: Objetivo[] = [
  o('o1', 'Ir a Roma', 'viagem', { nota: 'Em maio, quando os dias são grandes. Ver o Panteão logo de manhã, antes das filas.', dataAlvo: daquiA(150) }),
  o('o2', 'Jantar no restaurante onde nos conhecemos, na mesma mesa ao pé da janela', 'encontros', { autorId: PAR }),
  o('o3', 'Fazer os dois o Caminho Português de Santiago', 'marcos', { autorId: PAR, dataAlvo: daquiA(400) }),
  o('o4', 'Montar a estante do corredor', 'casa'),
  o('o5', 'Aprender a fazer pão', 'outros', { autorId: PAR }),
  o('o6', 'Pintar a sala', 'casa', { cumpridoEm: `${daquiA(-15)}T18:00:00.000Z`, cumpridoPor: PAR }),
  o('o7', 'Ver o nascer do sol na Serra da Estrela', 'viagem', { autorId: PAR, cumpridoEm: `${daquiA(-48)}T08:00:00.000Z`, cumpridoPor: EU, nota: 'Levámos chocolate quente.' }),
  o('o8', 'Um piquenique sem telemóveis', 'encontros', { cumpridoEm: `${daquiA(-90)}T13:00:00.000Z`, cumpridoPor: null }),
];

const CONTAGENS: Contagem[] = [
  { id: 'c1', autorId: EU, titulo: 'Roma', dia: daquiA(23), emoji: '✈️', anual: false },
  { id: 'c2', autorId: PAR, titulo: 'Anos da Marina', dia: anosAntes(1, 34), emoji: '🎂', anual: true },
  { id: 'c3', autorId: PAR, titulo: 'Concerto dos Capitão Fausto no Coliseu', dia: daquiA(64), emoji: null, anual: false },
  { id: 'c4', autorId: EU, titulo: 'Fim de semana no Gerês', dia: daquiA(-12), emoji: '🏕️', anual: false },
  { id: 'c5', autorId: PAR, titulo: 'Casamento da Inês', dia: daquiA(-70), emoji: null, anual: false },
];

export function ObjetivosExemplo({ estado }: { estado: string }) {
  if (estado.startsWith('editor')) {
    const par = estado === 'editor-par';
    return (
      <EditorObjetivo
        editar={par}
        inicial={par ? formDeObjetivo(OBJETIVOS[2]) : formObjetivoVazio()}
        // O do par edita-se, mas não se apaga.
        podeApagar={false}
        aoGuardar={async () => {}}
        aoApagar={async () => {}}
        erroDe={traduzirErro}
        aoFechar={nada}
      />
    );
  }
  return (
    <Objetivos
      objetivos={estado === 'lista-vazia' ? [] : OBJETIVOS}
      hoje={hojeLocal()}
      nomeDe={(id) => (id ? (NOMES[id] ?? null) : null)}
      fechado={false}
      aCarregar={false}
      erro={null}
      aoRecarregar={nada}
      aoNovo={nada}
      aoEditar={nada}
      aoMarcar={async () => {}}
      aoGuardarMomento={nada}
      erroDe={traduzirErro}
      aoVoltar={nada}
      filtroInicial={estado === 'filtro' ? 'casa' : undefined}
      folhaInicial={estado === 'cumprido-folha' ? OBJETIVOS[0] : undefined}
    />
  );
}

export function ContagensExemplo({ estado }: { estado: string }) {
  if (estado === 'editor') {
    return (
      <EditorContagem
        editar
        inicial={formDeContagem(CONTAGENS[1])}
        podeApagar
        aoGuardar={async () => {}}
        aoApagar={async () => {}}
        erroDe={traduzirErro}
        aoFechar={nada}
      />
    );
  }
  const vazia = estado === 'vazia';
  const hoje = estado === 'hoje';
  return (
    <Contagens
      contagens={vazia ? [] : hoje ? [{ ...CONTAGENS[0], dia: daquiA(0) }, ...CONTAGENS.slice(1)] : CONTAGENS}
      inicioRelacao={vazia ? null : anosAntes(hoje ? 0 : 41, 3)}
      hoje={hojeLocal()}
      euId={EU}
      fechado={false}
      aCarregar={false}
      erro={null}
      aoRecarregar={nada}
      aoNova={nada}
      aoEditar={nada}
      aoApagar={async () => {}}
      erroDe={traduzirErro}
      aoVoltar={nada}
    />
  );
}
