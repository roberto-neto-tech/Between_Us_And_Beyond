// Ecrãs com dados de exemplo, sem backend (só em desenvolvimento ou num export com EXPO_PUBLIC_CATALOGO=1).
// /dev/ecra?nome=entrar|perfil|espaco&estado=…&tema=…&modo=… — usado por `npm run visual`.
// Estados: entrar inicial|codigo|codigo-erro|reenviado|erro|erro-google · perfil inicial|preenchido|erro · espaco escolher|criado|codigo-erro · inicio erro
// · separadores diario|momentos|nos (ecrãs provisórios com a barra) · avisos folha (folha dos avisos aberta por cima do diário)
// · diario hoje-cegas|hoje-revelado|nenhum|apagado|antigo|sem-par|vazio|procura|procura-vazia
//   |escrever-vazio|escrever-rascunho|escrever-limite|escrever-erro (Diário a dois, com a barra).
// · momentos lista|lista-vazia|detalhe-meu|detalhe-par|apagar|editor-vazio|editor-preenchido|editor-limite
//   |editor-erro|editor-falha-envio|editor-sair (Momentos, com a barra; fotos de assets/dev, sem rede).
// · nos par|sem-par|sem-data|data|para-os-dois|para-os-dois-hoje|para-os-dois-completo|contagem-hoje · nome sugestoes|outro-longo|emoji|foto · definicoes inicial|hora
//   · aparencia prontos|cinco|apagar · tema vazio|preenchido|hex-invalido|escurecido · sobre inicial
//   · anterior diario|momentos (Nós e as páginas de dentro, com a barra).
// · sair inicial|palavra|copia|copia-erro|erro · apagar inicial|palavra|apple (sair do espaço e apagar a conta).
// · perguntas lista|lista-vazia|baralho|nossas|nossas-criar|pergunta-cegas|pergunta-escrever|pergunta-revelada|respondidas
//   (perguntas às cegas, dentro de Nós; dados em src/dev/exemplosPerguntas.tsx).
// · objetivos lista|lista-vazia|filtro|cumprido-folha|editor-novo|editor-par · contagens lista|vazia|editor
//   (dentro de Nós; dados em src/dev/exemplosObjetivos.tsx).
// · capsulas lista|vazia|sem-par|fechada|por-abrir|aberta|minha|escrever|escrever-erro
//   (cápsulas do tempo, dentro de Nós; dados em src/dev/exemplosCapsulas.tsx).
// Os dados daqui são fictícios e só servem para ver os ecrãs.
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View, type ImageSourcePropType } from 'react-native';
import { ErroApp, traduzirErro, type DiaDiario, type Momento as TipoMomento, type Tratamento } from '../../src/api';
import { CapsulasExemplo } from '../../src/dev/exemplosCapsulas';
import { ContagensExemplo, ObjetivosExemplo } from '../../src/dev/exemplosObjetivos';
import { PerguntasExemplo } from '../../src/dev/exemplosPerguntas';
import { FolhaEscrever, MAX_TEXTO } from '../../src/diario/FolhaEscrever';
import { Anterior } from '../../src/ecras/Anterior';
import { Aparencia } from '../../src/ecras/Aparencia';
import { Definicoes } from '../../src/ecras/Definicoes';
import { Diario } from '../../src/ecras/Diario';
import { EditorTema } from '../../src/ecras/EditorTema';
import { NomeEspaco } from '../../src/ecras/NomeEspaco';
import { Nos } from '../../src/ecras/Nos';
import { Sair } from '../../src/ecras/Sair';
import { Sobre } from '../../src/ecras/Sobre';
import { IconeEspaco } from '../../src/nos/IconeEspaco';
import { RASCUNHO_NOVO } from '../../src/temas/paleta';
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
import { TemaForcado, useTema, type TemaPers } from '../../src/tema';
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
        errosIniciais={estado === 'editor-erro' ? { titulo: t('momentos_erro_titulo_vazio'), data: t('erro_data_inexistente') } : undefined}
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

// --- Nós (dados fictícios) ---

const ESPACO_NOS = { nome: 'Nosso Caminho', iconeEmoji: '⛵', iconeCor: 'azul', iconeFoto: null };
const PERSONALIZADOS: TemaPers[] = [
  { id: 'p1', nome: 'Mar do Norte', base: 'fria', destaque: '#13707A', eu: '#3B6FD9', par: '#EC4899' },
  { id: 'p2', nome: 'Pôr do sol', base: 'quente', destaque: '#F2A93B', eu: '#C0392B', par: '#8E3B6B' },
  { id: 'p3', nome: 'Grafite', base: 'neutra', destaque: '#4F5FE0', eu: '#1F9D74', par: '#E8634F' },
  { id: 'p4', nome: 'Framboesa', base: 'quente', destaque: '#D9507A', eu: '#7C4DEB', par: '#F2A93B' },
  { id: 'p5', nome: 'Jardim', base: 'neutra', destaque: '#2F6B55', eu: '#C9A227', par: '#E8634F' },
];

function NosExemplo({ ecra, estado }: { ecra: string; estado: string }) {
  const { c, temas, temaId } = useTema();
  const nomeTema = temas.find((x) => x.id === temaId)?.nome ?? '';
  let corpo;
  if (ecra === 'nos') {
    const semPar = estado === 'sem-par';
    // contagem-hoje: tudo o que o completo tem, com a próxima contagem no próprio dia.
    const contagemHoje = estado === 'contagem-hoje';
    const paraOsDois = estado.startsWith('para-os-dois') || contagemHoje;
    const completo = estado === 'para-os-dois-completo' || contagemHoje;
    corpo = (
      <Nos
        nome={semPar ? t('nomeApp') : 'Nosso Caminho'}
        icone={<IconeEspaco espaco={semPar ? { iconeEmoji: null, iconeCor: null, iconeFoto: null } : ESPACO_NOS} tamanho={72} />}
        eu={ROBERTO}
        par={semPar ? null : MARINA}
        codigo="K7MQ2P"
        inicioRelacao={estado === 'par' || estado === 'data' || paraOsDois ? haDias(390) : null}
        hoje={hojeLocal()}
        lembrete="21:00"
        tema={nomeTema}
        temAnterior={estado === 'par'}
        aoNomeIcone={nada}
        aoEnviarCodigo={nada}
        aoDefinicoes={nada}
        aoTema={nada}
        aoAnterior={nada}
        aoSobre={nada}
        aoGuardarInicio={async () => {}}
        erroDe={traduzirErro}
        folhaInicial={estado === 'data'}
        resumo={
          paraOsDois ? { perguntasPorResponder: estado === 'para-os-dois' ? 0 : 2, objetivosCumpridos: completo ? 3 : 0, objetivosTotal: completo ? 8 : 0, capsulasParaAbrir: completo ? 1 : 0 } : undefined
        }
        perguntaHoje={estado === 'para-os-dois-hoje' || completo ? { id: 'h0', texto: 'Qual foi o momento do dia em que mais te lembraste de mim?' } : undefined}
        aoPerguntas={paraOsDois ? nada : undefined}
        aoPerguntaHoje={nada}
        proximaContagem={completo ? { titulo: 'Roma', emoji: '✈️', dias: contagemHoje ? 0 : 23 } : undefined}
        aoContagens={completo ? nada : undefined}
        aoObjetivos={completo ? nada : undefined}
        aoCapsulas={completo ? nada : undefined}
      />
    );
  } else if (ecra === 'nome') {
    const foto = estado === 'foto';
    corpo = (
      <NomeEspaco
        inicial={
          estado === 'sugestoes'
            ? { nome: 'Nosso Caminho', iconeEmoji: null, iconeCor: null, iconeFoto: null }
            : { nome: 'A Casa Amarela', iconeEmoji: estado === 'emoji' ? '🍷' : '⛵', iconeCor: estado === 'emoji' ? 'lilas' : 'azul', iconeFoto: foto ? 'dev/praia' : null }
        }
        fonteFotoAtual={foto ? FOTOS_DEV.praia : null}
        outroInicial={estado === 'outro-longo' ? 'A nossa casinha à beira-mar em Peniche' : undefined}
        aoEscolherFoto={async () => null}
        aoGuardar={async () => {}}
        erroDe={traduzirErro}
        aoVoltar={nada}
      />
    );
  } else if (ecra === 'definicoes') {
    corpo = (
      <Definicoes
        nome="Roberto"
        tratamento="ele"
        lembreteAtivo
        lembreteHora="21:00"
        tema={nomeTema}
        aoGuardarPerfil={async () => {}}
        aoMudarLembrete={async () => {}}
        aoAparencia={nada}
        aoParametros={nada}
        aoTerminarSessao={async () => {}}
        aoSairEspaco={nada}
        aoApagarConta={nada}
        aoVoltar={nada}
        erroDe={traduzirErro}
        folhaInicial={estado === 'hora' ? 'hora' : undefined}
      />
    );
  } else if (ecra === 'aparencia') {
    corpo = (
      <TemaForcado extra={estado === 'prontos' ? undefined : PERSONALIZADOS}>
        <Aparencia aoCriar={nada} aoEditar={nada} aoVoltar={nada} apagarInicial={estado === 'apagar' ? 'p2' : undefined} />
      </TemaForcado>
    );
  } else if (ecra === 'tema') {
    const inicial =
      estado === 'vazio'
        ? RASCUNHO_NOVO
        : estado === 'hex-invalido'
          ? { nome: 'Mar do Norte', base: 'fria' as const, destaque: '#13707A', eu: '#3B6', par: '#EC4899' }
          : estado === 'escurecido'
            ? { nome: 'Framboesa', base: 'quente' as const, destaque: '#D9507A', eu: '#7C4DEB', par: '#F2A93B' }
            : { nome: 'Mar do Norte', base: 'fria' as const, destaque: '#13707A', eu: '#3B6FD9', par: '#EC4899' };
    corpo = <EditorTema editar={estado !== 'vazio'} inicial={inicial} aoGuardar={async () => {}} erroDe={traduzirErro} aoFechar={nada} />;
  } else if (ecra === 'sair' || ecra === 'apagar') {
    const sair = ecra === 'sair';
    corpo = (
      <Sair
        key={`${ecra}-${estado}`}
        modo={sair ? 'sair' : 'apagar'}
        par="A Marina"
        avisoApple={estado === 'apple'}
        aoCopia={async () => {}}
        aoConfirmar={async () => {}}
        aoVoltar={nada}
        erroDe={traduzirErro}
        inicial={{
          palavra: estado === 'inicial' ? '' : estado === 'palavra' && sair ? 'sair' : t(sair ? 'sair_palavra' : 'apagar_palavra'),
          copia: estado === 'copia' ? 'a-preparar' : estado === 'copia-erro' ? 'erro' : undefined,
          erroFinal: estado === 'erro' ? traduzirErro(new ErroApp('rede')) : undefined,
        }}
      />
    );
  } else if (ecra === 'sobre') {
    corpo = <Sobre versao="1.0.0" aoPrivacidade={null} aoVoltar={nada} />;
  } else if (ecra === 'perguntas') {
    corpo = <PerguntasExemplo estado={estado} />;
  } else if (ecra === 'objetivos') {
    corpo = <ObjetivosExemplo estado={estado} />;
  } else if (ecra === 'contagens') {
    corpo = <ContagensExemplo estado={estado} />;
  } else if (ecra === 'capsulas') {
    corpo = <CapsulasExemplo estado={estado} />;
  } else {
    const dias = [
      dia(400, { meuTexto: 'O abraço à chegada do comboio.', parEscreveu: true, parTexto: 'Guardaste-me o último pastel de nata.' }),
      dia(405, { meuTexto: 'A paciência com o meu mau humor.', parEscreveu: true, parTexto: 'Lembraste-te da consulta da minha mãe.' }),
      dia(431, { meuTexto: 'O teu riso no cinema.' }),
    ];
    corpo = (
      <Anterior
        nome="Lado a Lado"
        vista={estado === 'momentos' ? 'momentos' : 'diario'}
        aoVista={nada}
        dias={dias}
        momentos={[MOMENTOS[1], MOMENTOS[2]]}
        hoje={hojeLocal()}
        eu={ROBERTO}
        fonteDe={fonteDev}
        aCarregar={false}
        erro={null}
        aoVoltar={nada}
      />
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <ComBarraTabs.Provider value>{corpo}</ComBarraTabs.Provider>
      <BarraTabs itens={separadores()} ativo="nos" aoEscolher={nada} testID="barra-tabs" />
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
    ) : ['nos', 'nome', 'definicoes', 'aparencia', 'tema', 'sobre', 'anterior', 'sair', 'apagar', 'perguntas', 'objetivos', 'contagens', 'capsulas'].includes(p.nome ?? '') ? (
      <NosExemplo ecra={p.nome ?? ''} estado={estado} />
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
