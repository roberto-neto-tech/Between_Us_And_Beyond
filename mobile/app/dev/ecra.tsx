// Ecrãs com dados de exemplo, sem backend (só em desenvolvimento ou num export com EXPO_PUBLIC_CATALOGO=1).
// /dev/ecra?nome=entrar|perfil|espaco&estado=…&tema=…&modo=… — usado por `npm run visual`.
// Estados: entrar inicial|codigo|codigo-erro|reenviado|erro|erro-google · perfil inicial|preenchido|erro · espaco escolher|criado|codigo-erro · inicio erro
// · separadores diario|momentos|nos (ecrãs provisórios com a barra) · avisos folha (folha dos avisos aberta por cima do diário)
// · diario hoje-cegas|hoje-revelado|nenhum|apagado|antigo|sem-par|vazio|procura|procura-vazia
//   |escrever-vazio|escrever-rascunho|escrever-limite|escrever-erro (Diário a dois, com a barra).
// · momentos lista|lista-vazia|detalhe-meu|detalhe-par|apagar|editor-vazio|editor-preenchido|editor-limite
//   |editor-erro|editor-falha-envio|editor-sair (Momentos, com a barra; fotos de assets/dev, sem rede).
// Os dados daqui são fictícios e só servem para ver os ecrãs.
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View, type ImageSourcePropType } from 'react-native';
import { ErroApp, traduzirErro, type DiaDiario, type Momento as TipoMomento, type Tratamento } from '../../src/api';
import { FolhaEscrever, MAX_TEXTO } from '../../src/diario/FolhaEscrever';
import { Diario } from '../../src/ecras/Diario';
import { EditorMomento } from '../../src/ecras/EditorMomento';
import { Momento } from '../../src/ecras/Momento';
import { Momentos } from '../../src/ecras/Momentos';
import { Entrar, type FaseEntrar } from '../../src/ecras/Entrar';
import { ErroConta } from '../../src/ecras/ErroConta';
import { FolhaAvisos } from '../../src/ecras/FolhaAvisos';
import { Provisorio } from '../../src/ecras/Provisorio';
import { separadores } from '../../src/ecras/separadores';
import { PrimeiraVezEspaco, type FaseEspaco } from '../../src/ecras/PrimeiraVezEspaco';
import { PrimeiraVezPerfil } from '../../src/ecras/PrimeiraVezPerfil';
import { normalizarCodigoEmail, normalizarCodigoEspaco } from '../../src/estado/validar';
import { hojeLocal } from '../../src/lib/datas';
import { DEV_ATIVO } from '../../src/lib/dev';
import type { FotoEditor } from '../../src/momentos/tipos';
import { erroAoGuardar, ErroEnvioFotos } from '../../src/momentos/useMomentos';
import { formDe, formVazio } from '../../src/momentos/validar';
import { t } from '../../src/textos';
import { TemaForcado, useTema } from '../../src/tema';
import { BarraTabs, ComBarraTabs } from '../../src/ui';

const nada = () => {};

function EntrarExemplo({ estado }: { estado: string }) {
  const fase: FaseEntrar = ['codigo', 'codigo-erro', 'reenviado'].includes(estado) ? 'codigo' : 'email';
  const [email, setEmail] = useState(estado === 'inicial' ? '' : estado === 'erro' ? 'marina@exemplo' : 'marina@exemplo.pt');
  const [codigo, setCodigo] = useState(estado === 'codigo-erro' ? '482913' : '');
  return (
    <Entrar
      fase={fase}
      email={email}
      aoMudarEmail={setEmail}
      codigo={codigo}
      aoMudarCodigo={(s) => setCodigo(normalizarCodigoEmail(s))}
      erroCampo={estado === 'erro' ? t('erro_email_invalido') : estado === 'codigo-erro' ? t('erro_codigo_errado') : null}
      avisoCodigo={estado === 'reenviado' ? t('entrar_reenviado') : null}
      erroGeral={estado === 'erro-google' ? traduzirErro(new ErroApp('oauth_falhou')) : null}
      mostrarApple={false}
      aoApple={nada}
      aoGoogle={nada}
      aoEnviarCodigo={nada}
      aoEntrar={nada}
      aoReenviar={nada}
      aoOutroEmail={nada}
    />
  );
}

function PerfilExemplo({ estado }: { estado: string }) {
  const [nome, setNome] = useState(estado === 'preenchido' ? 'Marina' : '');
  const [trat, setTrat] = useState<Tratamento | null>(estado === 'preenchido' ? 'ela' : null);
  const erro = estado === 'erro';
  return (
    <PrimeiraVezPerfil
      nome={nome}
      aoMudarNome={setNome}
      tratamento={trat}
      aoEscolherTratamento={setTrat}
      erroNome={erro ? t('erro_nome_vazio') : null}
      erroTratamento={erro ? t('erro_tratamento_vazio') : null}
      aoContinuar={nada}
    />
  );
}

function EspacoExemplo({ estado }: { estado: string }) {
  const fase: FaseEspaco = estado === 'criado' ? 'criado' : estado === 'codigo-erro' ? 'codigo' : 'escolher';
  const [codigo, setCodigo] = useState(estado === 'codigo-erro' ? 'ABC234' : '');
  return (
    <PrimeiraVezEspaco
      fase={fase}
      codigoCriado="K7MQ2P"
      codigo={codigo}
      aoMudarCodigo={(s) => setCodigo(normalizarCodigoEspaco(s))}
      erro={estado === 'codigo-erro' ? traduzirErro(new ErroApp('espaco_cheio')) : null}
      aoCriar={nada}
      aoTenhoCodigo={nada}
      aoEntrar={nada}
      aoVoltar={nada}
      aoEnviar={nada}
      aoContinuar={nada}
    />
  );
}

const TITULOS = { diario: t('diario_titulo'), momentos: t('momentos_titulo'), nos: t('nos_titulo') } as const;

/** Como no layout dos separadores: ecrã por cima, barra em baixo (a barra ocupa a área segura). */
function SeparadoresExemplo({ estado, folha = false }: { estado: string; folha?: boolean }) {
  const { c } = useTema();
  const [ativo, setAtivo] = useState<keyof typeof TITULOS>(estado in TITULOS ? (estado as keyof typeof TITULOS) : 'diario');
  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <ComBarraTabs.Provider value>
        <Provisorio nome={t('nomeApp')} titulo={TITULOS[ativo]} />
      </ComBarraTabs.Provider>
      <BarraTabs itens={separadores()} ativo={ativo} aoEscolher={(k) => setAtivo(k as keyof typeof TITULOS)} testID="barra-tabs" />
      {folha ? <FolhaAvisos visivel aoSim={nada} aoAgoraNao={nada} /> : null}
    </View>
  );
}

// --- Diário (dados fictícios) ---

/** AAAA-MM-DD de há `n` dias. */
function haDias(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const dia = (n: number, x: Partial<DiaDiario>): DiaDiario => ({ dia: haDias(n), meuTexto: null, parEscreveu: false, parTexto: null, parApagado: false, ...x });
const LONGO =
  'Ficaste acordada até tarde só para me ouvir contar o dia inteiro, mesmo cheia de sono, e ainda te lembraste de perguntar pela entrevista da minha irmã. Gosto tanto de como guardas os pormenores dos outros.';
const HISTORIA: DiaDiario[] = [
  dia(1, { meuTexto: 'O abraço à porta antes do trabalho.', parEscreveu: true, parTexto: LONGO }),
  dia(2, { meuTexto: 'Cantaste no carro sem saber a letra.' }),
  dia(4, { meuTexto: 'Fizeste-me chá sem eu pedir.', parEscreveu: true, parTexto: 'Riste-te do meu café queimado e fizeste outro.' }),
  dia(9, { parEscreveu: true }),
  dia(12, { meuTexto: 'A paciência com a avó ao telefone.', parEscreveu: true, parTexto: 'Seguraste-me a mão no cinema.' }),
  dia(26, { meuTexto: 'O passeio à beira-rio ao fim da tarde.', parEscreveu: true, parTexto: 'Lembraste-te do nome da minha professora primária.' }),
  dia(41, { meuTexto: 'Dançaste na cozinha enquanto a massa cozia.', parEscreveu: true, parTexto: 'Trouxeste flores sem razão nenhuma.' }),
];
const HOJE: Record<string, DiaDiario> = {
  'hoje-cegas': dia(0, { parEscreveu: true }),
  'hoje-revelado': dia(0, { meuTexto: 'Riste-te do meu café queimado e fizeste outro sem dizer nada.', parEscreveu: true, parTexto: 'O teu riso ao pequeno-almoço.' }),
  nenhum: dia(0, {}),
  apagado: dia(0, { meuTexto: 'Ligaste só para saber se tinha chegado bem.', parApagado: true }),
  vazio: dia(0, {}),
  'sem-par': dia(0, { meuTexto: 'Começo hoje: o teu bom-dia com voz de sono.' }),
};
const ROBERTO = { nome: 'Roberto' };
const MARINA = { nome: 'Marina', tratamento: 'ela' as Tratamento };
const PARA_LIMITE = 'Gosto de como seguras a chávena com as duas mãos quando está frio. '.repeat(40).slice(0, MAX_TEXTO);

function DiarioExemplo({ estado }: { estado: string }) {
  const { c } = useTema();
  const escrever = estado.startsWith('escrever-');
  const procura = estado === 'procura' ? 'riso' : estado === 'procura-vazia' ? 'praia' : '';
  const hoje = HOJE[escrever ? 'hoje-cegas' : estado] ?? HOJE['hoje-cegas'];
  const dias =
    estado === 'procura'
      ? [HISTORIA[0], dia(15, { meuTexto: 'O teu riso no meio do filme triste.', parEscreveu: true, parTexto: 'Fizeste-me rir quando estava a chorar.' })]
      : estado === 'procura-vazia'
        ? []
        : estado === 'vazio' || estado === 'sem-par'
          ? [hoje]
          : estado === 'antigo'
            ? [hoje, dia(9, { parEscreveu: true }), dia(11, { meuTexto: 'Esperaste por mim à chuva.' }), HISTORIA[5]]
            : [hoje, ...HISTORIA];
  const inicial =
    estado === 'escrever-vazio'
      ? { texto: '' }
      : estado === 'escrever-rascunho'
        ? { texto: 'O teu riso quando a gata saltou para o sofá e derrubou' }
        : estado === 'escrever-limite'
          ? { texto: PARA_LIMITE }
          : estado === 'escrever-erro'
            ? { texto: 'O teu abraço quando cheguei cansado.', erro: t('semLigacaoRascunho') }
            : undefined;
  const semPar = estado === 'sem-par';
  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <ComBarraTabs.Provider value>
        <Diario
          nome="Nosso Caminho"
          eu={ROBERTO}
          par={semPar ? null : MARINA}
          fechado={false}
          codigo="K7MQ2P"
          dias={dias}
          hoje={hojeLocal()}
          diasJuntos={semPar || estado === 'vazio' ? 0 : 128}
          procura={procura}
          procuraInicial={procura}
          primeiraCarga={false}
          aCarregarMais={false}
          aRecarregar={false}
          erro={null}
          aoProcurar={nada}
          aoEscrever={nada}
          aoChegarAoFim={nada}
          aoRecarregar={nada}
          aoEnviarCodigo={nada}
        >
          <FolhaEscrever
            dia={escrever ? hojeLocal() : null}
            hoje={hojeLocal()}
            par={MARINA}
            textoAtual={null}
            aoGuardar={async () => {}}
            aoFechar={nada}
            inicial={inicial}
          />
        </Diario>
      </ComBarraTabs.Provider>
      <BarraTabs itens={separadores()} ativo="diario" aoEscolher={nada} testID="barra-tabs" />
    </View>
  );
}

// --- Momentos (dados fictícios; fotos pequenas de assets/dev, sem rede) ---

const FOTOS_DEV: Record<string, ImageSourcePropType> = {
  praia: require('../../assets/dev/praia.jpg'),
  jantar: require('../../assets/dev/jantar.jpg'),
  castelo: require('../../assets/dev/castelo.jpg'),
  jardim: require('../../assets/dev/jardim.jpg'),
};
const NOMES_FOTOS = Object.keys(FOTOS_DEV);
/** "dev/praia" → a imagem; um caminho sem imagem (ex.: "dev/a-carregar") fica no gradiente. */
const fonteDev = (caminho: string): ImageSourcePropType | null => FOTOS_DEV[caminho.replace('dev/', '')] ?? null;
const EU_ID = 'roberto';
const momentoDev = (x: Partial<TipoMomento>): TipoMomento => ({
  id: 'm',
  autorId: EU_ID,
  titulo: '',
  dia: haDias(0),
  categoria: null,
  local: null,
  texto: null,
  fotos: [],
  extra: {},
  ...x,
});
const MOMENTOS: TipoMomento[] = [
  momentoDev({
    id: 'm1',
    titulo: 'Jantar no Alameda 10',
    dia: haDias(10),
    categoria: 'Restaurante',
    local: 'Porto',
    texto:
      'Pedimos o arroz de pato e o empregado trouxe uma vela para a mesa sem ninguém pedir. Ficámos até fecharem a cozinha, a falar da viagem que ainda não marcámos.',
    fotos: ['dev/jantar', 'dev/jardim', 'dev/praia', 'dev/castelo'],
  }),
  momentoDev({ id: 'm2', autorId: 'marina', titulo: 'Praia da Luz ao fim da tarde', dia: haDias(23), categoria: 'Passeio', local: 'Lagos', fotos: ['dev/praia'] }),
  momentoDev({ id: 'm3', titulo: 'O primeiro jantar cá em casa', dia: haDias(40), categoria: 'Casa' }),
  momentoDev({
    id: 'm4',
    autorId: 'marina',
    titulo: 'O Castelo',
    dia: '2025-11-02',
    categoria: 'Viagem',
    local: 'Guimarães',
    fotos: ['dev/castelo', 'dev/a-carregar'],
  }),
];
const fotosDev = (n: number): FotoEditor[] =>
  Array.from({ length: n }, (_, i) => ({ chave: `f${i}`, tipo: 'guardada', caminho: `dev/${NOMES_FOTOS[i % NOMES_FOTOS.length]}` }));

function MomentosExemplo({ estado }: { estado: string }) {
  const { c } = useTema();
  const hoje = hojeLocal();
  let ecra;
  if (estado.startsWith('detalhe') || estado === 'apagar') {
    const m = estado === 'detalhe-par' ? { ...MOMENTOS[3], texto: 'Subimos as escadas todas só para ver a cidade lá de cima. Fazia frio e partilhámos o cachecol.' } : MOMENTOS[0];
    const meu = m.autorId === EU_ID;
    ecra = (
      <Momento
        momento={m}
        aCarregar={false}
        podeMexer={meu}
        autor={meu ? { nome: 'Roberto', quem: 'eu' } : { nome: 'Marina', quem: 'par' }}
        fontes={m.fotos.map(fonteDev)}
        aoVoltar={nada}
        aoEditar={nada}
        aoApagar={async () => {}}
        erroDe={traduzirErro}
        confirmarInicial={estado === 'apagar'}
      />
    );
  } else if (estado.startsWith('editor')) {
    const base = estado === 'editor-vazio' || estado === 'editor-erro' ? formVazio(hoje) : formDe(MOMENTOS[0]);
    const inicial =
      estado === 'editor-erro'
        ? { ...base, titulo: '', data: '31/02/2026' }
        : estado === 'editor-limite'
          ? { ...base, fotos: fotosDev(10) }
          : estado === 'editor-falha-envio'
            ? { ...base, fotos: fotosDev(3) }
            : base;
    ecra = (
      <EditorMomento
        editar={estado === 'editor-preenchido' || estado === 'editor-limite' || estado === 'editor-sair'}
        confirmarSaida={estado === 'editor-sair'}
        aoSair={nada}
        aoContinuar={nada}
        inicial={inicial}
        fonteDe={(f) => (f.tipo === 'guardada' ? fonteDev(f.caminho) : null)}
        aoEscolherFotos={async () => []}
        aoGuardar={async () => {}}
        erroDe={erroAoGuardar}
        aoFechar={nada}
        errosIniciais={estado === 'editor-erro' ? { titulo: t('erro_titulo_vazio'), data: t('erro_data_inexistente') } : undefined}
        erroGeralInicial={
          estado === 'editor-erro' ? t('momentos_falta') : estado === 'editor-falha-envio' ? erroAoGuardar(new ErroEnvioFotos(new ErroApp('rede'))) : undefined
        }
      />
    );
  } else {
    ecra = (
      <Momentos
        nome="Nosso Caminho"
        momentos={estado === 'lista-vazia' ? [] : MOMENTOS}
        hoje={hoje}
        fonteDe={fonteDev}
        fechado={false}
        primeiraCarga={false}
        aRecarregar={false}
        erro={null}
        aoNovo={nada}
        aoAbrir={nada}
        aoRecarregar={nada}
      />
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <ComBarraTabs.Provider value>{ecra}</ComBarraTabs.Provider>
      <BarraTabs itens={separadores()} ativo="momentos" aoEscolher={nada} testID="barra-tabs" />
    </View>
  );
}

export default function EcraExemplo() {
  const p = useLocalSearchParams<{ nome?: string; estado?: string; tema?: string; modo?: string }>();
  if (!DEV_ATIVO) return <Redirect href="/" />;
  const modo = p.modo === 'escuro' || p.modo === 'claro' ? p.modo : undefined;
  const estado = p.estado ?? '';
  const ecra =
    p.nome === 'separadores' ? (
      <SeparadoresExemplo estado={estado} />
    ) : p.nome === 'diario' ? (
      <DiarioExemplo estado={estado} />
    ) : p.nome === 'momentos' ? (
      <MomentosExemplo estado={estado} />
    ) : p.nome === 'avisos' ? (
      <SeparadoresExemplo estado="diario" folha />
    ) : p.nome === 'inicio' ? (
      <ErroConta erro={traduzirErro(new ErroApp('rede'))} aoTentar={nada} aoTerminarSessao={nada} />
    ) : p.nome === 'perfil' ? <PerfilExemplo estado={estado} /> : p.nome === 'espaco' ? <EspacoExemplo estado={estado} /> : <EntrarExemplo estado={estado} />;
  return (
    <TemaForcado temaId={p.tema} modo={modo}>
      {ecra}
    </TemaForcado>
  );
}
