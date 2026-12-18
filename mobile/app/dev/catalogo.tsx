// Catálogo dos componentes base (só em desenvolvimento ou num export com EXPO_PUBLIC_CATALOGO=1).
// ?tema=linho|lilas|salvia&modo=claro|escuro força o tema sem o guardar; ?defeito=todos mostra um
// defeito de propósito para cada regra de `npm run visual`, para provar que as apanha
// (scripts/visual.test.mjs confirma a lista exata).
// Os textos daqui são só exemplos para ver os componentes: não aparecem a ninguém.
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DEV_ATIVO } from '../../src/lib/dev';
import { TEMAS, TemaForcado, useTema } from '../../src/tema';
import { separadores } from '../../src/ecras/separadores';
import {
  Avatar,
  BarraTabs,
  BarraVoltar,
  Botao,
  BotaoIcone,
  Cabecalho,
  Campo,
  CampoData,
  CampoHora,
  Cartao,
  CartaoTema,
  Chip,
  Codigo,
  Ecra,
  Escolhas,
  FolhaPainel,
  Foto,
  Icone,
  IconeCaixa,
  Interruptor,
  Linha,
  Marca,
  Miniatura,
  MiniaturaAdicionar,
  NOMES_ICONES,
  Opcoes,
  PaletaCores,
  Sugestoes,
  TextoEscondido,
  Titulo,
} from '../../src/ui';
import { veu } from '../../src/ui/cores';

const ATIVO = DEV_ATIVO;
const nada = () => {};
// Com gradiente no Lilás: ícones com e sem tinta no centro (a regra "tapado" não pode depender disso).
const DESTAQUE = ['mais', 'definicoes', 'cadeado'];

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  const { c, d } = useTema();
  return (
    <View style={{ gap: d.esp.s }}>
      <Text style={{ ...d.tipo.rotulo, color: c.suave }}>{titulo}</Text>
      {children}
    </View>
  );
}

// Um defeito por regra (nunca usar nada disto nos ecrãs). As caixas são feitas à mão de propósito.
function Defeitos() {
  const { c, d } = useTema();
  const caixa = { width: d.alt.botaoIcone, height: d.alt.botaoIcone, borderRadius: d.raio.botao, backgroundColor: c.destaqueSuave };
  const longo = 'Este texto é comprido demais para caber aqui';
  return (
    <>
      {/* margem: conteúdo direto do ecrã a 20 da borda em vez de 16 */}
      <View testID="defeito-margem" style={{ marginHorizontal: 4, height: d.esp.s, backgroundColor: c.linha }} />
      <Secao titulo="Defeitos de propósito">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: d.esp.l, alignItems: 'flex-start' }}>
          {/* centro: ícone centrado com padding */}
          <View testID="ic-defeito" style={{ ...caixa, alignItems: 'center', paddingTop: 3 }}>
            <Icone nome="mais" cor={c.destaqueTexto} />
          </View>
          {/* tapado: um fundo posicionado por cima do ícone */}
          <View testID="ic-tapado" style={{ ...caixa, alignItems: 'center', justifyContent: 'center' }}>
            <Icone nome="mais" cor={c.destaqueTexto} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: c.destaqueSuave }]} />
          </View>
          {/* inicial: letra empurrada com padding */}
          <View testID="av-defeito" style={{ ...caixa, borderRadius: 20, alignItems: 'center', paddingTop: 16 }}>
            <Text style={{ ...d.tipo.corpoP, color: c.texto }}>R</Text>
          </View>
          {/* letra-icone */}
          <Text style={{ ...d.tipo.secao, color: c.texto }}>+</Text>
          {/* toque: com papel de botão e sem papel */}
          <Pressable accessibilityRole="button" accessibilityLabel="pequeno" onPress={nada} style={{ width: 30, height: 30, backgroundColor: c.linha }} />
          <Pressable onPress={nada} style={{ width: 30, height: 30, backgroundColor: c.linhaForte }} />
        </View>
        {/* cortado-reticencias */}
        <View style={{ width: 120 }}>
          <Text numberOfLines={1} style={{ ...d.tipo.corpoP, color: c.texto }}>
            {longo}
          </Text>
        </View>
        {/* cortado-recorte: o antepassado com overflow hidden corta as linhas de baixo */}
        <View style={{ width: 120, height: 20, overflow: 'hidden' }}>
          <Text style={{ ...d.tipo.corpoP, color: c.texto }}>{longo}</Text>
        </View>
        {/* sobreposicao */}
        <View style={{ height: 24 }}>
          <Text style={{ ...d.tipo.corpoP, color: c.texto, position: 'absolute', left: 0 }}>Primeiro</Text>
          <Text style={{ ...d.tipo.corpoP, color: c.texto, position: 'absolute', left: 24 }}>Segundo</Text>
        </View>
        {/* contraste */}
        <Text style={{ ...d.tipo.corpoP, color: c.linha }}>Quase invisível</Text>
        {/* contraste-gradiente: legível no início do gradiente, invisível no fim */}
        <View style={{ height: d.alt.botao, justifyContent: 'center', paddingHorizontal: d.esp.l }}>
          <LinearGradient testID="gradiente" colors={[c.fundo, c.texto]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          <Text style={{ ...d.tipo.corpoP, color: c.texto }}>Sobre o gradiente</Text>
        </View>
      </Secao>
    </>
  );
}

const TRATAMENTOS = [
  { valor: 'ele', texto: 'Ele' },
  { valor: 'ela', texto: 'Ela' },
  { valor: 'neutro', texto: 'Neutro' },
] as const;

function Campos() {
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('482913');
  const [trat, setTrat] = useState<'ele' | 'ela' | 'neutro' | null>('ela');
  const { d } = useTema();
  return (
    <View style={{ gap: d.esp.l }}>
      <Campo rotulo="Email" valor={email} aoMudar={setEmail} placeholder="nome@exemplo.pt" />
      <Campo rotulo="Como te chamas?" valor="" aoMudar={nada} erro="Escreve o teu nome." />
      <Campo rotulo="Código" variante="codigo" valor={codigo} aoMudar={setCodigo} />
      <Opcoes rotulo="Como preferes ser tratado/a?" opcoes={TRATAMENTOS} valor={trat} aoEscolher={setTrat} />
      <Codigo codigo="K7MQ2P" />
    </View>
  );
}

const FOTO_EXEMPLO = require('../../assets/dev/praia.jpg');
const CATEGORIAS = ['Restaurante', 'Passeio', 'Viagem', 'Data especial', 'Casa'];

function CamposMomento() {
  const [data, setData] = useState('28/11/2026');
  const [categoria, setCategoria] = useState<string | null>('Passeio');
  const [texto, setTexto] = useState('');
  const { d } = useTema();
  return (
    <View style={{ gap: d.esp.l }}>
      <CampoData rotulo="Data" valor={data} aoMudar={setData} />
      <Sugestoes rotulo="Sugestões de categoria" opcoes={CATEGORIAS} valor={categoria} aoEscolher={setCategoria} />
      <Campo rotulo="O que querem lembrar" variante="longo" placeholder="Conta como foi…" valor={texto} aoMudar={setTexto} />
    </View>
  );
}

function Fotos() {
  const { d } = useTema();
  return (
    <View style={{ gap: d.esp.l }}>
      <Foto fonte={FOTO_EXEMPLO} proporcao={d.proporcao.galeria} rotulo="Foto com imagem" />
      <Foto fonte={null} proporcao={d.proporcao.capa} rotulo="Foto ainda sem imagem" />
      <View style={{ flexDirection: 'row', gap: d.esp.s }}>
        <View style={{ flex: 1 }}>
          <Miniatura fonte={FOTO_EXEMPLO} rotulo="Foto 1 de 2" aoRemover={nada} rotuloRemover="Remover a foto 1" />
        </View>
        <View style={{ flex: 1 }}>
          <Miniatura fonte={null} rotulo="Foto 2 de 2" aoRemover={nada} rotuloRemover="Remover a foto 2" />
        </View>
        <View style={{ flex: 1 }}>
          <MiniaturaAdicionar titulo="Adicionar" rotulo="Adicionar fotos" aoPremir={nada} />
        </View>
      </View>
    </View>
  );
}

function Separadores() {
  const { d } = useTema();
  const [ativo, setAtivo] = useState('diario');
  return (
    <View style={{ borderRadius: d.raio.cartao, overflow: 'hidden' }}>
      <BarraTabs itens={separadores()} ativo={ativo} aoEscolher={setAtivo} />
    </View>
  );
}

// A folha sem o Modal (num modal tapava o catálogo), sobre o véu.
function FolhaExemplo() {
  const { c, d, escuro } = useTema();
  return (
    <View style={{ borderRadius: d.raio.cartao, overflow: 'hidden', backgroundColor: c.fundo }}>
      <View style={{ backgroundColor: veu(c, escuro), paddingTop: d.esp.xxxl }}>
        <FolhaPainel icone="sino" titulo="Queres saber quando o teu par escrever?" texto="Um texto curto a explicar o pedido.">
          <Botao titulo="Sim, avisa-me" aoPremir={nada} />
          <Botao titulo="Agora não" variante="neutro" aoPremir={nada} />
        </FolhaPainel>
      </View>
    </View>
  );
}

const PALETA = [
  { valor: '#E8634F', hex: '#E8634F', nome: 'Coral' },
  { valor: '#F2A93B', hex: '#F2A93B', nome: 'Âmbar' },
  { valor: '#2F6B55', hex: '#2F6B55', nome: 'Sálvia' },
  { valor: '#3B6FD9', hex: '#3B6FD9', nome: 'Azul' },
  { valor: '#7C4DEB', hex: '#7C4DEB', nome: 'Lilás' },
  { valor: '#EC4899', hex: '#EC4899', nome: 'Rosa' },
];
const TEXTOS_MINI = { dia: 'Hoje', frase: 'O teu riso.', botao: 'Guardar' };
const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

function Escolher() {
  const { c, d, escuro } = useTema();
  const [lembrete, setLembrete] = useState(true);
  const [cor, setCor] = useState('#2F6B55');
  const [letra, setLetra] = useState('C');
  const [hora, setHora] = useState('21:00');
  const [tema, setTema] = useState('linho');
  return (
    <View style={{ gap: d.esp.l }}>
      <Cartao semPadding estilo={{ paddingHorizontal: d.esp.l }}>
        <Interruptor titulo="Lembrete diário" ajuda="Só se ainda não escreveste nesse dia." valor={lembrete} aoMudar={setLembrete} />
        <Interruptor titulo="Desligado" valor={false} aoMudar={nada} separador />
      </Cartao>
      <PaletaCores rotulo="Cor de destaque" cores={PALETA} colunas={6} valor={cor} aoEscolher={setCor} />
      <Escolhas
        rotulo="Letras"
        colunas={5}
        valor={letra}
        aoEscolher={setLetra}
        itens={LETRAS.map((l) => ({ chave: l, rotulo: `Letra ${l}`, conteudo: <Text style={{ ...d.tipo.secao, color: c.texto }}>{l}</Text> }))}
      />
      <CampoHora rotulo="Hora" valor={hora} aoMudar={setHora} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: d.esp.m }}>
        <IconeCaixa nome="calendario" testID="ic-caixa-m" />
        <IconeCaixa nome="momentos" tamanho="g" testID="ic-caixa-g" />
      </View>
      <View style={{ flexDirection: 'row', gap: d.esp.m }}>
        {TEMAS.slice(0, 2).map((t, i) => (
          <View key={t.id} style={{ flex: 1 }}>
            <CartaoTema
              tema={t}
              modo={escuro ? 'escuro' : 'claro'}
              textos={TEXTOS_MINI}
              ativo={tema === t.id}
              aoEscolher={() => setTema(t.id)}
              acoes={i === 1 ? [{ titulo: 'Editar', rotulo: 'Editar tema', aoPremir: nada }, { titulo: 'Apagar', rotulo: 'Apagar tema', aoPremir: nada, perigo: true }] : undefined}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

function Conteudo({ defeito }: { defeito: boolean }) {
  const { c, d, temas, temaId, escuro } = useTema();
  const { esp, tipo } = d;
  const nomeTema = temas.find((t) => t.id === temaId)?.nome ?? temaId;
  return (
    <Ecra>
      <Cabecalho nome="Between Us and Beyond" acao={{ icone: 'mais', rotulo: 'Escrever', aoPremir: nada }} />
      <Titulo titulo="Catálogo" subtitulo={`${nomeTema} · ${escuro ? 'escuro' : 'claro'}`} />

      <Secao titulo="Botões">
        <Botao titulo="Guardar" aoPremir={nada} />
        <Botao titulo="Revelar como surpresa" variante="secundario" icone="cadeado" aoPremir={nada} />
        <Botao titulo="Continuar com o Google" variante="neutro" logo="google" aoPremir={nada} />
        <Botao titulo="Apagar momento" variante="perigo" icone="lixo" aoPremir={nada} />
        <Botao titulo="A guardar" aCarregar aoPremir={nada} />
        <Botao titulo="Indisponível" desativado aoPremir={nada} />
      </Secao>

      <Secao titulo="Campos">
        <Campos />
      </Secao>

      <Secao titulo="Barra de voltar">
        <BarraVoltar rotuloVoltar="Voltar" aoVoltar={nada} titulo="Momentos" acoes={[{ icone: 'editar', rotulo: 'Editar', aoPremir: nada }]} />
        <BarraVoltar rotuloVoltar="Fechar sem guardar" aoVoltar={nada} icone="fechar" />
      </Secao>

      <Secao titulo="Campos dos momentos">
        <CamposMomento />
      </Secao>

      <Secao titulo="Fotos">
        <Fotos />
      </Secao>

      <Secao titulo="Marca">
        <Marca />
      </Secao>

      <Secao titulo="Botões de ícone">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: esp.s }}>
          {NOMES_ICONES.map((n, i) => (
            <BotaoIcone key={n} icone={n} rotulo={n} variante={DESTAQUE.includes(n) ? 'destaque' : 'suave'} aoPremir={nada} />
          ))}
        </View>
      </Secao>

      {defeito ? <Defeitos /> : null}

      <Secao titulo="Cartão">
        <Cartao>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: esp.l }}>
            <Text style={{ ...tipo.corpoP, color: c.texto }}>Hoje · 7 dez</Text>
            <Chip texto="Às cegas" />
          </View>
          <View style={{ flexDirection: 'row', gap: esp.s }}>
            <Avatar nome="Roberto" quem="eu" />
            <View style={{ flex: 1, gap: esp.xs }}>
              <Text style={{ ...tipo.meta, color: c.suave, lineHeight: 24 }}>Tu</Text>
              <Text style={{ ...tipo.mao, color: c.texto }}>Riste-te do meu café queimado e fizeste outro sem dizer nada.</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: esp.s, marginTop: esp.l, paddingTop: esp.l, borderTopWidth: 1, borderTopColor: c.linha }}>
            <Avatar nome="Marina" quem="par" />
            <View style={{ flex: 1 }}>
              <Text style={{ ...tipo.meta, color: c.suave, lineHeight: 24 }}>Marina</Text>
              <TextoEscondido linha={tipo.mao.lineHeight} texto="Já escreveu. Escreve a tua para ver." convite />
            </View>
          </View>
        </Cartao>
      </Secao>

      <Secao titulo="Chips">
        <View style={{ flexDirection: 'row', gap: esp.s }}>
          <Chip texto="Às cegas" />
          <Chip texto="Revelado" icone="visto" />
          <Chip texto="Rascunho" variante="neutro" />
        </View>
      </Secao>

      <Secao titulo="Avatares">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.s }}>
          <Avatar nome="Roberto" quem="eu" tamanho={24} />
          <Avatar nome="Marina" quem="par" tamanho={24} />
          <Avatar nome="Roberto" quem="eu" tamanho={32} />
          <Avatar nome="Marina" quem="par" tamanho={32} />
          <Avatar nome="Roberto" quem="eu" tamanho={72} />
          <Avatar nome="Marina" quem="par" tamanho={72} />
        </View>
      </Secao>

      <Secao titulo="Escolher">
        <Escolher />
      </Secao>

      <Secao titulo="Linhas">
        <Cartao semPadding estilo={{ paddingHorizontal: esp.l }}>
          <Linha titulo="Nome e ícone" aoPremir={nada} />
          <Linha titulo="Lembrete diário" valor="21:00" aoPremir={nada} separador />
          <Linha titulo="Tema" valor={nomeTema} aoPremir={nada} separador />
          <Linha titulo="Versão" valor="1.0.0" separador />
        </Cartao>
      </Secao>

      <Secao titulo="Barra de separadores">
        <Separadores />
      </Secao>

      <Secao titulo="Folha">
        <FolhaExemplo />
      </Secao>
    </Ecra>
  );
}

export default function Catalogo() {
  const p = useLocalSearchParams<{ tema?: string; modo?: string; defeito?: string }>();
  if (!ATIVO) return <Redirect href="/" />;
  const modo = p.modo === 'escuro' || p.modo === 'claro' ? p.modo : undefined;
  return (
    <TemaForcado temaId={p.tema} modo={modo}>
      <Conteudo defeito={p.defeito === 'todos' || p.defeito === '1'} />
    </TemaForcado>
  );
}
